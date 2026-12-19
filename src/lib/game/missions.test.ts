/**
 * Integration tests for the quest system, against a throwaway SQLite file.
 */
import { test, before } from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";

process.env.DATABASE_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "hunter-missions-")), "test.db");

type Mods = { db: typeof import("@/lib/db"); missions: typeof import("./missions"); achievements: typeof import("./achievements") };
let m: Mods;
const MON = "2026-03-02"; // Monday
const TUE = "2026-03-03"; // Tuesday (rest day for the default hunter)

before(async () => {
  m = { db: await import("@/lib/db"), missions: await import("./missions"), achievements: await import("./achievements") };
});

let n = 0;
function makeHunter(over: Partial<typeof import("@/lib/db").schema.profiles.$inferInsert> = {}) {
  const { db, schema } = m.db;
  const userId = db.insert(schema.users).values({ email: `h${n++}@test.local`, passwordHash: "x" }).returning().get().id;
  return db.insert(schema.profiles).values({ userId, hunterName: "Tester", onboarded: true, trainingDays: [1, 3, 5], proteinTarget: 150, calorieTarget: 2200, goal: "fat_loss", experience: "intermediate", ...over }).returning().get();
}

const codes = (defs: { code: string }[]) => defs.map((d) => d.code);

test("training days get a workout mission, rest days a recovery mission", () => {
  const p = makeHunter();
  assert.ok(codes(m.missions.dailyMissionDefs(p, MON)).includes("WORKOUT"));
  const rest = codes(m.missions.dailyMissionDefs(p, TUE));
  assert.ok(rest.includes("REST") && !rest.includes("WORKOUT"));
});

test("targets scale with experience and goal", () => {
  const beginner = makeHunter({ experience: "beginner", goal: "general" });
  const advanced = makeHunter({ experience: "advanced", goal: "general" });
  const cardio = (p: typeof beginner) => m.missions.dailyMissionDefs(p, MON).find((d) => d.code === "CARDIO")!.target;
  assert.ok(cardio(beginner) < cardio(advanced));
  // Calorie mission only for goals where intake matters, and never without a sane target.
  assert.ok(!codes(m.missions.dailyMissionDefs(beginner, MON)).includes("CALORIES"));
  assert.ok(codes(m.missions.dailyMissionDefs(makeHunter({ goal: "fat_loss" }), MON)).includes("CALORIES"));
  assert.ok(!codes(m.missions.dailyMissionDefs(makeHunter({ goal: "fat_loss", calorieTarget: 1000 }), MON)).includes("CALORIES"));
  // No protein target → no protein missions that could never be completed.
  const noProtein = makeHunter({ proteinTarget: null });
  assert.ok(!codes(m.missions.dailyMissionDefs(noProtein, MON)).includes("PROTEIN"));
  assert.ok(!codes(m.missions.weeklyMissionDefs(noProtein)).includes("W_PROTEIN"));
});

test("rank raises rewards and special challenge slots", () => {
  const p = makeHunter();
  const xpE = m.missions.dailyMissionDefs(p, MON, 0).find((d) => d.code === "WORKOUT")!.xpReward;
  const xpA = m.missions.dailyMissionDefs(p, MON, 4).find((d) => d.code === "WORKOUT")!.xpReward;
  assert.equal(xpE, 100);
  assert.equal(xpA, 150);
  assert.equal(m.missions.specialMissionDefs(p, "2026-W10", 0).length, 2);
  assert.equal(m.missions.specialMissionDefs(p, "2026-W10", 2).length, 3);
  const elite = m.missions.specialMissionDefs(p, "2026-W10", 4);
  assert.equal(elite.length, 4);
  assert.ok(elite.some((d) => d.code === "S_PR2" || d.code === "S_RECOVERY_MASTER"), "elite challenge guaranteed at A rank");
});

test("special rotation is deterministic per week and varies across weeks", () => {
  const p = makeHunter();
  const a = codes(m.missions.specialMissionDefs(p, "2026-W10", 2));
  assert.deepEqual(a, codes(m.missions.specialMissionDefs(p, "2026-W10", 2)));
  assert.equal(new Set(a).size, a.length, "no duplicates");
  const seen = new Set<string>();
  for (let wk = 1; wk <= 12; wk++) codes(m.missions.specialMissionDefs(p, `2026-W${String(wk).padStart(2, "0")}`, 2)).forEach((c) => seen.add(c));
  assert.ok(seen.size >= 6, `rotation covers ${seen.size} challenges`);
});

test("calorie mission never rewards eating below the window", () => {
  const { db, schema } = m.db;
  const p = makeHunter({ goal: "fat_loss", calorieTarget: 2000 });
  const win = m.missions.calorieWindow(p)!;
  assert.equal(win.min, 1700);
  const cal = () => m.missions.listMissions(p, MON).find((x) => x.code === "CALORIES")!;
  const meal = (kcal: number, mealType: string) => db.insert(schema.nutritionEntries).values({ userId: p.userId, day: MON, mealType, name: "x", calories: kcal, protein: 0, carbs: 0, fat: 0, source: "manual" }).run();
  meal(600, "breakfast");
  meal(600, "lunch");
  assert.equal(cal().complete, false, "1200 kcal is under the window");
  meal(700, "dinner");
  assert.equal(cal().complete, true, "1900 kcal is inside the window");
  meal(800, "snack");
  assert.equal(cal().complete, false, "2700 kcal is over the window");
});

test("a poor recovery check-in lets active recovery complete the workout mission", () => {
  const { db, schema } = m.db;
  const p = makeHunter();
  db.insert(schema.recoveryLogs).values({ userId: p.userId, day: MON, sleepHours: 7, soreness: 5, energy: 3, recovery: 3 }).run();
  let w = m.missions.listMissions(p, MON).find((x) => x.code === "WORKOUT")!;
  assert.ok(w.alert && !w.complete);
  assert.match(w.title, /Alerta de recuperación/);
  db.insert(schema.activityLogs).values({ userId: p.userId, type: "mobility", durationMin: 20, day: MON }).run();
  w = m.missions.listMissions(p, MON).find((x) => x.code === "WORKOUT")!;
  assert.ok(w.complete);
  // Without an alert, mobility alone does not complete a training-day workout mission.
  const q = makeHunter();
  db.insert(schema.activityLogs).values({ userId: q.userId, type: "mobility", durationMin: 30, day: MON }).run();
  assert.equal(m.missions.listMissions(q, MON).find((x) => x.code === "WORKOUT")!.complete, false);
});

test("daily clear bonus needs every other daily mission claimed; claim-all handles the order", () => {
  const { db, schema } = m.db;
  // Rest-day hunter with no nutrition goals keeps the set small: REST, CARDIO, MOBILITY, STEPS.
  const p = makeHunter({ proteinTarget: null, goal: "general", experience: "beginner" });
  const list = () => m.missions.listMissions(p, TUE).filter((x) => x.period === "daily");
  const clear = () => list().find((x) => x.code === "DAILY_CLEAR")!;
  assert.equal(clear().target, 3 + 1);
  db.insert(schema.recoveryLogs).values({ userId: p.userId, day: TUE, sleepHours: 8, isRestDay: true }).run();
  db.insert(schema.activityLogs).values({ userId: p.userId, type: "cardio", durationMin: 15, day: TUE }).run();
  db.insert(schema.activityLogs).values({ userId: p.userId, type: "mobility", durationMin: 10, day: TUE }).run();
  const rest = list().find((x) => x.code === "REST")!;
  assert.ok(m.missions.claimMission(p, rest.id, TUE).ok);
  const early = m.missions.claimMission(p, clear().id, TUE);
  assert.equal(early.ok, false, "clear bonus cannot be claimed early");
  db.insert(schema.activityLogs).values({ userId: p.userId, type: "steps", steps: 9000, day: TUE }).run();
  const r = m.missions.claimAllMissions(p, TUE);
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.claimed, 4, "cardio, mobility, steps and then the clear bonus");
  assert.ok(list().every((x) => x.status === "claimed"));
  assert.equal(m.missions.missionRecord(p.userId, TUE).perfectDays, 1);
  assert.equal(m.missions.claimAllMissions(p, TUE).ok, false, "nothing left to claim");
  const unlocked = db.select().from(schema.userAchievements).all().filter((a) => a.userId === p.userId).map((a) => a.code);
  assert.ok(unlocked.includes("PERFECT_DAY") && unlocked.includes("FIRST_MISSION"));
});

test("a mission pays once and expires with its period", () => {
  const { db, schema } = m.db;
  const p = makeHunter({ goal: "general" });
  db.insert(schema.activityLogs).values({ userId: p.userId, type: "mobility", durationMin: 12, day: MON }).run();
  const mob = m.missions.listMissions(p, MON).find((x) => x.code === "MOBILITY")!;
  assert.equal(m.missions.claimMission(p, mob.id, TUE).ok, false, "expired the next day");
  assert.ok(m.missions.claimMission(p, mob.id, MON).ok);
  assert.equal(m.missions.claimMission(p, mob.id, MON).ok, false);
});

test("achievement codes are unique and every definition is well formed", () => {
  const all = m.achievements.ACHIEVEMENTS;
  assert.equal(new Set(all.map((a) => a.code)).size, all.length);
  for (const a of all) {
    assert.ok((m.achievements.ACHIEVEMENT_CATEGORIES as readonly string[]).includes(a.category), a.code);
    assert.ok(a.xp > 0 && a.xp <= 2500, a.code);
  }
});
