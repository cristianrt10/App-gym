/**
 * Integration tests for the XP engine's anti-farming guarantees, against a throwaway SQLite file.
 */
import { test, before } from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";

process.env.DATABASE_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "hunter-test-")), "test.db");

type Mods = {
  db: typeof import("@/lib/db");
  engine: typeof import("./engine");
  act: typeof import("./activities");
  workout: typeof import("./workout");
};
let m: Mods;
let userId: string;
const DAY = "2026-03-02"; // a Monday

before(async () => {
  m = {
    db: await import("@/lib/db"),
    engine: await import("./engine"),
    act: await import("./activities"),
    workout: await import("./workout"),
  };
  const { db, schema } = m.db;
  userId = db.insert(schema.users).values({ email: "t@test.local", passwordHash: "x" }).returning().get().id;
  db.insert(schema.profiles).values({ userId, hunterName: "Tester", onboarded: true, trainingDays: [1] }).run();
});

const hunterXp = () => {
  const { db, schema } = m.db;
  const { eq } = require("drizzle-orm") as typeof import("drizzle-orm");
  return db.select().from(schema.hunterStats).where(eq(schema.hunterStats.userId, userId)).get()?.totalXp ?? 0;
};

test("the same source key never pays twice", () => {
  const g = [{ target: "HUNTER" as const, amount: 50, source: "test", sourceKey: "once", description: "x", day: DAY }];
  m.engine.applyGrants(userId, g, DAY);
  const after1 = hunterXp();
  m.engine.applyGrants(userId, g, DAY);
  assert.equal(hunterXp(), after1);
});

test("daily caps clamp repeated activity logs", () => {
  const { db, schema } = m.db;
  const profile = db.select().from(schema.profiles).all()[0];
  const before = hunterXp();
  for (let i = 0; i < 6; i++) {
    const log = db.insert(schema.activityLogs).values({ userId, type: "cardio", subtype: "walk", durationMin: 60, day: DAY }).returning().get();
    m.engine.applyGrants(userId, m.act.grantsForActivity(log, profile, 0), DAY);
  }
  // 6 hours of "cardio" still earns at most the 60 XP daily cap (plus any streak/achievement bonus).
  const gained = hunterXp() - before;
  assert.ok(gained >= 60 && gained < 200, `gained ${gained}`);
});

test("deleting an activity revokes its XP", () => {
  const { db, schema } = m.db;
  const profile = db.select().from(schema.profiles).all()[0];
  const day = "2026-03-03";
  const log = db.insert(schema.activityLogs).values({ userId, type: "mobility", durationMin: 15, day }).returning().get();
  const before = hunterXp();
  m.engine.applyGrants(userId, m.act.grantsForActivity(log, profile, 0), day);
  assert.ok(hunterXp() > before);
  m.act.revokeActivity(userId, log.id, day);
  assert.ok(hunterXp() <= before + 50, "only non-revocable bonuses (streak/achievement) may remain");
});

test("sets logged impossibly fast earn reduced XP and a warning", () => {
  const { db, schema } = m.db;
  const ex = db.select().from(schema.exercises).all().find((e) => e.slug === "barbell-bench-press")!;
  const startedAt = new Date("2026-03-04T18:00:00Z");
  const s = db.insert(schema.workoutSessions).values({
    userId, name: "Speedrun", startedAt, day: "2026-03-04",
    plan: [{ exerciseId: ex.id, sets: 20, repsMin: 5, repsMax: 5, weightKg: 60, restSec: 60 }],
  }).returning().get();
  for (let i = 0; i < 20; i++) {
    db.insert(schema.setLogs).values({ sessionId: s.id, exerciseId: ex.id, setIndex: i, reps: 5, weightKg: 60, completed: true, completedAt: startedAt }).run();
  }
  const r = m.workout.completeWorkoutSession(userId, s.id, "2026-03-04", [1], 7, undefined, new Date(startedAt.getTime() + 60_000));
  assert.ok(r.warnings.some((w) => /más rápido/.test(w)));
  assert.ok(r.xp < 100, `xp ${r.xp}`);
});

test("a third workout on the same day earns no XP", () => {
  const { db, schema } = m.db;
  const ex = db.select().from(schema.exercises).all().find((e) => e.slug === "back-squat")!;
  const day = "2026-03-05";
  const results = [];
  for (let n = 0; n < 3; n++) {
    const startedAt = new Date(`${day}T${String(6 + n * 2).padStart(2, "0")}:00:00Z`);
    const s = db.insert(schema.workoutSessions).values({ userId, name: `W${n}`, startedAt, day, plan: [{ exerciseId: ex.id, sets: 3, repsMin: 5, repsMax: 5, weightKg: 80, restSec: 120 }] }).returning().get();
    for (let i = 0; i < 3; i++) db.insert(schema.setLogs).values({ sessionId: s.id, exerciseId: ex.id, setIndex: i, reps: 5, weightKg: 80, completed: true, completedAt: new Date(startedAt.getTime() + (i + 1) * 180_000) }).run();
    results.push(m.workout.completeWorkoutSession(userId, s.id, day, [1], 7, undefined, new Date(startedAt.getTime() + 20 * 60_000)));
  }
  assert.ok(results[0].xp > 0 && results[1].xp > 0);
  assert.equal(results[2].xp, 0);
});
