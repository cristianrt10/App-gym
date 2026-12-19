/**
 * Creates the DEMO hunter (demo@hunter.system) with ~6 weeks of simulated history.
 *
 * Demo data is isolated: the account is flagged `isDemo`, the app shows a banner while it is in use,
 * and it can only be entered through the "Explorar el cazador de demo" button (its password is random).
 * All XP is produced by the real engine (same caps, ledger and anti-farming rules as real users),
 * driven day by day with simulated dates. Re-running replaces the demo account.
 */
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { and, eq, gte } from "drizzle-orm";
import { db, schema } from "../src/lib/db";
import { applyGrants } from "../src/lib/game/engine";
import { completeWorkoutSession } from "../src/lib/game/workout";
import { grantsForActivity, grantsForMeal, grantsForRecovery } from "../src/lib/game/activities";
import { claimMission, ensureMissions, listMissions } from "../src/lib/game/missions";
import { createRoutinesFromSplit } from "../src/lib/training";
import { estimateTargets } from "../src/lib/nutrition/targets";
import { addDays, weekday } from "../src/lib/utils/date";

const DEMO_EMAIL = "demo@hunter.system";
const DAYS = 42;
const TRAINING_DAYS = [1, 2, 4, 5, 6]; // Mon Tue Thu Fri Sat

// Deterministic pseudo-random so the demo looks the same every run.
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];

const BASE_WEIGHT: Record<string, number> = {
  "barbell-bench-press": 70, "incline-dumbbell-press": 24, "dumbbell-shoulder-press": 20, "lateral-raise": 8,
  "triceps-pushdown": 25, "pull-up": 0, "barbell-row": 60, "seated-cable-row": 55, "face-pull": 20, "dumbbell-curl": 12,
  "back-squat": 90, "romanian-deadlift": 80, "leg-press": 160, "leg-curl": 40, "standing-calf-raise": 60,
};

const MEALS = {
  breakfast: [["Avena, whey y plátano", 520, 38, 70, 10], ["Huevos, tostada y aguacate", 560, 30, 38, 30], ["Bol de yogur griego", 430, 35, 50, 9]],
  lunch: [["Pollo, arroz y brócoli", 650, 50, 75, 14], ["Bol de burrito de ternera", 720, 45, 80, 22], ["Ensalada de pasta con atún", 610, 42, 70, 16]],
  dinner: [["Salmón, patatas y ensalada", 690, 44, 55, 30], ["Chili de pavo", 620, 48, 52, 20], ["Salteado de tofu con fideos", 640, 32, 85, 18]],
  snack: [["Batido de proteína", 180, 30, 8, 3], ["Manzana con crema de cacahuete", 280, 8, 30, 16], ["Queso cottage con frutos rojos", 220, 24, 18, 5]],
} as const;

function utcTodayKey() { return new Date().toISOString().slice(0, 10); }
function at(day: string, hh: number, mm = 0) { return new Date(`${day}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00Z`); }

function main() {
  db.delete(schema.users).where(eq(schema.users.email, DEMO_EMAIL)).run();
  const today = utcTodayKey();
  const start = addDays(today, -DAYS);

  const user = db.insert(schema.users).values({
    email: DEMO_EMAIL, passwordHash: bcrypt.hashSync(randomBytes(24).toString("hex"), 10), isDemo: true, createdAt: at(start, 8),
  }).returning().get();

  const base = { age: 28, sex: "male", heightCm: 180, weightKg: 82, bodyFatPct: 18, goal: "recomposition", activityLevel: "moderate" } as const;
  const t = estimateTargets(base)!;
  db.insert(schema.profiles).values({
    userId: user.id, hunterName: "Cazador Demo", onboarded: true, ...base, experience: "intermediate",
    trainingDays: TRAINING_DAYS, sessionMinutes: 60, equipment: ["barbell", "dumbbell", "machine", "cable", "pullup_bar", "bench", "cardio_machine"], injuries: null,
    preferences: "Prefiere peso libre.", timezone: "UTC",
    calorieTarget: t.calories, proteinTarget: t.protein, carbTarget: t.carbs, fatTarget: t.fat,
  }).run();
  const profile = db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id)).get()!;

  createRoutinesFromSplit(user.id, "ppl", TRAINING_DAYS);
  const routines = db.select().from(schema.routines).where(eq(schema.routines.userId, user.id)).all();

  // The engine stamps events with the wall clock; move each simulated day's records back to that day.
  const runStart = new Date();
  const backdate = (day: string) => {
    const when = at(day, 20);
    db.update(schema.systemEvents).set({ createdAt: when }).where(and(eq(schema.systemEvents.userId, user.id), gte(schema.systemEvents.createdAt, runStart))).run();
    db.update(schema.userAchievements).set({ unlockedAt: when }).where(and(eq(schema.userAchievements.userId, user.id), gte(schema.userAchievements.unlockedAt, runStart))).run();
    db.update(schema.xpTransactions).set({ createdAt: when }).where(and(eq(schema.xpTransactions.userId, user.id), gte(schema.xpTransactions.createdAt, runStart))).run();
    db.update(schema.missions).set({ claimedAt: when }).where(and(eq(schema.missions.userId, user.id), gte(schema.missions.claimedAt, runStart))).run();
  };

  let workouts = 0;
  for (let i = 0; i <= DAYS; i++) {
    const day = addDays(start, i);
    const isToday = day === today;
    const wd = weekday(day);
    const week = Math.floor(i / 7);
    ensureMissions(profile, day);

    // Morning: recovery check-in (skipped occasionally — real people miss days)
    {
      if (rand() > 0.12 || isToday) {
        const log = db.insert(schema.recoveryLogs).values({
          userId: user.id, day, sleepHours: Math.round((6.4 + rand() * 2.2) * 2) / 2,
          energy: 3 + Math.floor(rand() * 3), soreness: 1 + Math.floor(rand() * 3), recovery: 3 + Math.floor(rand() * 3),
          isRestDay: !TRAINING_DAYS.includes(wd), notes: null, createdAt: at(day, 8),
        }).returning().get();
        applyGrants(user.id, grantsForRecovery(log, profile), day);
      }
    }

    // Meals
    const mealTypes = isToday ? (["breakfast"] as const) : (["breakfast", "lunch", "dinner", ...(rand() > 0.4 ? ["snack"] as const : [])] as const);
    for (const mt of mealTypes) {
      const [name, calories, protein, carbs, fat] = pick([...MEALS[mt]]);
      db.insert(schema.nutritionEntries).values({
        userId: user.id, day, mealType: mt, name, calories, protein, carbs, fat, fiber: Math.round(rand() * 8), source: "manual",
        items: [{ name, grams: null, quantity: "1 serving", calories, protein, carbs, fat, fiber: 0 }], createdAt: at(day, 9),
      }).run();
      applyGrants(user.id, grantsForMeal(day, mt), day);
    }
    if (isToday) { backdate(day); continue; } // leave today's training and missions for the person exploring the demo

    // Steps every day
    const steps = Math.round(5500 + rand() * 6500);
    const stepLog = db.insert(schema.activityLogs).values({ userId: user.id, type: "steps", steps, day, createdAt: at(day, 21) }).returning().get();
    applyGrants(user.id, grantsForActivity(stepLog, profile, steps), day);

    // Training (≈90% adherence)
    const routine = routines.find((r) => r.scheduledDays.includes(wd));
    if (routine && rand() > 0.1) {
      const items = db.select().from(schema.routineExercises).where(eq(schema.routineExercises.routineId, routine.id)).all()
        .sort((a, b) => a.position - b.position);
      const startedAt = at(day, 18);
      const session = db.insert(schema.workoutSessions).values({
        userId: user.id, routineId: routine.id, name: routine.name, startedAt, day,
        plan: items.map((x) => ({ exerciseId: x.exerciseId, sets: x.sets, repsMin: x.repsMin, repsMax: x.repsMax, weightKg: null, restSec: x.restSec })),
      }).returning().get();
      const slugs = new Map(db.select({ id: schema.exercises.id, slug: schema.exercises.slug }).from(schema.exercises).all().map((r) => [r.id, r.slug]));
      let minute = 0;
      for (const x of items) {
        const w0 = BASE_WEIGHT[slugs.get(x.exerciseId) ?? ""] ?? 20;
        const weight = w0 === 0 ? 0 : Math.round((w0 * (1 + 0.025 * week)) / 2.5) * 2.5;
        for (let s = 0; s < x.sets; s++) {
          minute += 3;
          const reps = Math.max(x.repsMin, x.repsMax - s - Math.floor(rand() * 2)) + (w0 === 0 ? Math.min(week, 3) : 0);
          db.insert(schema.setLogs).values({
            sessionId: session.id, exerciseId: x.exerciseId, setIndex: s, reps, weightKg: weight, completed: true,
            completedAt: new Date(startedAt.getTime() + minute * 60_000),
          }).run();
        }
      }
      completeWorkoutSession(user.id, session.id, day, TRAINING_DAYS, 7 + Math.floor(rand() * 2), undefined, new Date(startedAt.getTime() + (minute + 5) * 60_000));
      workouts++;
    }

    // Cardio twice a week, mobility twice a week
    if (wd === 3 || wd === 0) {
      const log = db.insert(schema.activityLogs).values({ userId: user.id, type: "cardio", subtype: pick(["run", "cycle", "walk"]), durationMin: 20 + Math.round(rand() * 15), distanceKm: 4, day, createdAt: at(day, 7) }).returning().get();
      applyGrants(user.id, grantsForActivity(log, profile, 0), day);
    }
    if (wd === 2 || wd === 6) {
      const log = db.insert(schema.activityLogs).values({ userId: user.id, type: "mobility", subtype: "mobility_flow", durationMin: 12, day, createdAt: at(day, 20) }).returning().get();
      applyGrants(user.id, grantsForActivity(log, profile, 0), day);
    }

    // Weekly measurement — a slow, realistic recomposition trend
    if (i % 7 === 0) {
      db.insert(schema.bodyMeasurements).values({
        userId: user.id, day, weightKg: Math.round((82 - week * 0.3 + rand() * 0.4) * 10) / 10,
        bodyFatPct: Math.round((18 - week * 0.35) * 10) / 10, waistCm: Math.round((86 - week * 0.5) * 10) / 10,
        chestCm: 102 + week * 0.2, armCm: 36 + week * 0.15, thighCm: 58, hipsCm: 98,
      }).run();
    }

    // Claim every mission completed today (and weekly ones on Sunday, the last day of the ISO week)
    // Two passes so the daily/weekly clear bonuses can complete after the others are claimed.
    for (let pass = 0; pass < 2; pass++) {
      for (const m of listMissions(profile, day)) {
        if (!m.complete || m.status === "claimed") continue;
        if (m.period === "daily" || wd === 0) claimMission(profile, m.id, day);
      }
    }
    backdate(day);
  }

  const stats = db.select().from(schema.hunterStats).where(eq(schema.hunterStats.userId, user.id)).get()!;
  const ach = db.select().from(schema.userAchievements).where(eq(schema.userAchievements.userId, user.id)).all().length;
  console.log(`✓ Demo hunter created: ${workouts} workouts · level ${stats.level} · rank ${stats.rank} · ${stats.totalXp} XP · streak ${stats.streak} · ${ach} achievements`);
}

main();
