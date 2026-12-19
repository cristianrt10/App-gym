import "server-only";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { applyGrants, type Grant } from "./engine";
import { estimateOneRepMax } from "./levels";
import type { MuscleKey } from "./constants";
import type { GameEvent } from "./types";
import { weekday } from "@/lib/utils/date";

/** Seconds a set realistically needs (work + minimal rest). Faster logging is discounted. */
const MIN_SECONDS_PER_SET = 25;
/** Sets per muscle per session beyond this count give no muscle XP (junk volume). */
const MAX_SETS_PER_MUSCLE = 12;
const MAX_REWARDED_WORKOUTS_PER_DAY = 2;

export type CompleteResult = { events: GameEvent[]; xp: number; prs: number; warnings: string[] };

export function completeWorkoutSession(userId: string, sessionId: string, today: string, trainingDays: number[], perceivedEffort?: number, notes?: string, now: Date = new Date()): CompleteResult {
  const session = db.select().from(schema.workoutSessions)
    .where(and(eq(schema.workoutSessions.id, sessionId), eq(schema.workoutSessions.userId, userId))).get();
  if (!session) throw new Error("Sesión no encontrada.");
  if (session.status !== "active") throw new Error("Este entrenamiento ya ha terminado.");

  const sets = db.select().from(schema.setLogs)
    .where(and(eq(schema.setLogs.sessionId, sessionId), eq(schema.setLogs.completed, true))).all();
  const durationSec = Math.max(0, Math.round((now.getTime() - session.startedAt.getTime()) / 1000));
  const warnings: string[] = [];

  const exIds = [...new Set(sets.map((s) => s.exerciseId))];
  const exRows = exIds.length ? db.select().from(schema.exercises).where(inArray(schema.exercises.id, exIds)).all() : [];
  const exMap = new Map(exRows.map((e) => [e.id, e]));

  // Validate set data (server-side; client values are never trusted).
  const valid = sets.filter((s) => s.reps >= 1 && s.reps <= 300 && s.weightKg >= 0 && s.weightKg <= 600);
  if (valid.length < sets.length) warnings.push("Algunas series tenían valores inverosímiles y se han ignorado.");

  // Plausibility: discount sets logged faster than physically possible.
  const plausibleSets = Math.min(valid.length, Math.floor(durationSec / MIN_SECONDS_PER_SET));
  const ratio = valid.length ? plausibleSets / valid.length : 0;
  if (ratio < 1 && valid.length) warnings.push("Las series se registraron más rápido de lo que pueden realizarse: se ha reducido la XP.");

  // Daily cap on rewarded workouts.
  const rewardedToday = Number(
    db.select({ c: sql<number>`count(*)` }).from(schema.workoutSessions)
      .where(and(eq(schema.workoutSessions.userId, userId), eq(schema.workoutSessions.day, today), eq(schema.workoutSessions.status, "completed"), sql`${schema.workoutSessions.xpAwarded} > 0`))
      .get()?.c ?? 0,
  );
  const rewardEligible = rewardedToday < MAX_REWARDED_WORKOUTS_PER_DAY;
  if (!rewardEligible) warnings.push("Hoy ya has recibido recompensa por dos entrenamientos. La recuperación importa: esta sesión se registra sin XP.");

  // Volume and per-muscle set counting
  let totalVolume = 0;
  const muscleSets = new Map<string, { primary: number; secondary: number; volume: number; bestE1rm: number }>();
  const perExercise = new Map<string, { volume: number; bestE1rm: number; bestReps: number; bodyweight: boolean }>();
  for (const s of valid) {
    const ex = exMap.get(s.exerciseId);
    if (!ex) continue;
    const vol = s.weightKg * s.reps;
    totalVolume += vol;
    const e1rm = estimateOneRepMax(s.weightKg, s.reps);
    const pe = perExercise.get(ex.id) ?? { volume: 0, bestE1rm: 0, bestReps: 0, bodyweight: ex.isBodyweight || s.weightKg === 0 };
    pe.volume += vol;
    pe.bestE1rm = Math.max(pe.bestE1rm, e1rm);
    pe.bestReps = Math.max(pe.bestReps, s.reps);
    perExercise.set(ex.id, pe);
    if (ex.category !== "strength") continue;
    for (const m of ex.primaryMuscles) {
      const ms = muscleSets.get(m) ?? { primary: 0, secondary: 0, volume: 0, bestE1rm: 0 };
      ms.primary++; ms.volume += vol; ms.bestE1rm = Math.max(ms.bestE1rm, e1rm);
      muscleSets.set(m, ms);
    }
    for (const m of ex.secondaryMuscles) {
      const ms = muscleSets.get(m) ?? { primary: 0, secondary: 0, volume: 0, bestE1rm: 0 };
      ms.secondary++;
      muscleSets.set(m, ms);
    }
  }

  // Personal records + progressive overload (compare with previous completed sessions)
  let prCount = 0;
  let overloadCount = 0;
  const prEvents: GameEvent[] = [];
  for (const [exId, pe] of perExercise) {
    const ex = exMap.get(exId)!;
    const score = pe.bodyweight ? pe.bestReps : pe.bestE1rm;
    if (score <= 0) continue;
    const prev = db.select().from(schema.personalRecords)
      .where(and(eq(schema.personalRecords.userId, userId), eq(schema.personalRecords.exerciseId, exId)))
      .orderBy(desc(schema.personalRecords.e1rm)).limit(1).get();
    const bestSet = valid.filter((s) => s.exerciseId === exId)
      .sort((a, b) => (pe.bodyweight ? b.reps - a.reps : estimateOneRepMax(b.weightKg, b.reps) - estimateOneRepMax(a.weightKg, a.reps)))[0];
    if (!prev) {
      // First time: establish a baseline (not counted as a PR, so new exercises can't be farmed).
      db.insert(schema.personalRecords).values({ userId, exerciseId: exId, e1rm: score, weightKg: bestSet.weightKg, reps: bestSet.reps, sessionId, achievedAt: now }).run();
    } else if (score > prev.e1rm + (pe.bodyweight ? 0 : 0.5)) {
      db.insert(schema.personalRecords).values({ userId, exerciseId: exId, e1rm: score, weightKg: bestSet.weightKg, reps: bestSet.reps, sessionId, achievedAt: now }).run();
      db.update(schema.setLogs).set({ isPr: true }).where(eq(schema.setLogs.id, bestSet.id)).run();
      prCount++;
      const detail = pe.bodyweight ? `${bestSet.reps} reps (antes ${prev.e1rm})` : `${bestSet.weightKg} kg × ${bestSet.reps} · 1RM est. ${score.toFixed(1)} kg (antes ${prev.e1rm.toFixed(1)})`;
      prEvents.push({ type: "pr", exercise: ex.name, detail });
      db.insert(schema.systemEvents).values({ userId, type: "pr", title: `Récord personal: ${ex.name}`, body: detail, meta: { exerciseId: exId }, createdAt: now }).run();
    }

    // Progressive overload: more volume than the last completed session that included this exercise.
    const lastSession = db.select({ id: schema.workoutSessions.id }).from(schema.workoutSessions)
      .innerJoin(schema.setLogs, eq(schema.setLogs.sessionId, schema.workoutSessions.id))
      .where(and(eq(schema.workoutSessions.userId, userId), eq(schema.workoutSessions.status, "completed"), ne(schema.workoutSessions.id, sessionId), eq(schema.setLogs.exerciseId, exId)))
      .orderBy(desc(schema.workoutSessions.startedAt)).limit(1).get();
    if (lastSession && ex.category === "strength") {
      const lastVol = Number(
        db.select({ v: sql<number>`coalesce(sum(${schema.setLogs.weightKg} * ${schema.setLogs.reps}),0)` }).from(schema.setLogs)
          .where(and(eq(schema.setLogs.sessionId, lastSession.id), eq(schema.setLogs.exerciseId, exId), eq(schema.setLogs.completed, true))).get()?.v ?? 0,
      );
      const lastReps = Number(
        db.select({ r: sql<number>`coalesce(sum(${schema.setLogs.reps}),0)` }).from(schema.setLogs)
          .where(and(eq(schema.setLogs.sessionId, lastSession.id), eq(schema.setLogs.exerciseId, exId), eq(schema.setLogs.completed, true))).get()?.r ?? 0,
      );
      const thisReps = valid.filter((s) => s.exerciseId === exId).reduce((a, s) => a + s.reps, 0);
      if ((pe.bodyweight && thisReps > lastReps) || (!pe.bodyweight && pe.volume > lastVol)) overloadCount++;
    }
  }

  // Update muscle aggregates (always — the work happened even if XP is capped)
  for (const [muscle, ms] of muscleSets) {
    db.update(schema.muscleProgress)
      .set({
        totalVolume: sql`${schema.muscleProgress.totalVolume} + ${ms.volume}`,
        totalSets: sql`${schema.muscleProgress.totalSets} + ${ms.primary}`,
        sessions: sql`${schema.muscleProgress.sessions} + ${ms.primary > 0 ? 1 : 0}`,
        bestE1rm: sql`max(${schema.muscleProgress.bestE1rm}, ${ms.bestE1rm})`,
        lastTrainedAt: ms.primary > 0 ? now : sql`${schema.muscleProgress.lastTrainedAt}`,
      })
      .where(and(eq(schema.muscleProgress.userId, userId), eq(schema.muscleProgress.muscle, muscle)))
      .run();
  }

  // XP grants
  const grants: Grant[] = [];
  let hunterXp = 0;
  if (rewardEligible && plausibleSets > 0) {
    const strengthSets = Math.round(valid.filter((s) => exMap.get(s.exerciseId)?.category === "strength").length * ratio);
    const meaningful = plausibleSets >= 6 && durationSec >= 15 * 60;
    hunterXp = (meaningful ? 60 : 20) + 4 * Math.min(plausibleSets, 30) + prCount * 25 + overloadCount * 5;
    grants.push({ target: "HUNTER", amount: hunterXp, source: "workout", sourceKey: `workout:${sessionId}`, description: `Entrenamiento completado: ${session.name}`, day: today, dailyCap: 450 });
    grants.push({ target: "STR", amount: Math.min(strengthSets, 30) * 3 + overloadCount * 8 + prCount * 20, source: "workout", sourceKey: `workout:${sessionId}`, description: "Entrenamiento de fuerza", day: today, dailyCap: 200 });
    if (trainingDays.includes(weekday(today)) && meaningful) {
      grants.push({ target: "DISC", amount: 15, source: "workout", sourceKey: `workout:${sessionId}`, description: "Entrenamiento programado completado", day: today, dailyCap: 15 });
    }
    for (const [muscle, ms] of muscleSets) {
      const p = Math.min(ms.primary, MAX_SETS_PER_MUSCLE) * ratio;
      const s = Math.min(ms.secondary, MAX_SETS_PER_MUSCLE) * ratio;
      const amount = Math.round(p * 10 + s * 4);
      if (amount > 0) grants.push({ target: `muscle:${muscle as MuscleKey}`, amount, source: "workout", sourceKey: `workout:${sessionId}`, description: "Entrenamiento muscular", day: today, dailyCap: 160 });
    }
    // PR muscle bonus
    for (const [exId] of perExercise) {
      const ex = exMap.get(exId)!;
      if (!prEvents.some((e) => e.type === "pr" && e.exercise === ex.name)) continue;
      for (const m of ex.primaryMuscles) {
        grants.push({ target: `muscle:${m as MuscleKey}`, amount: 25, source: "pr", sourceKey: `pr:${sessionId}:${exId}:${m}`, description: `Récord en ${ex.name}`, day: today });
      }
    }
  }

  db.update(schema.workoutSessions)
    .set({ status: "completed", completedAt: now, durationSec, totalVolume, completedSets: valid.length, perceivedEffort: perceivedEffort ?? null, notes: notes ?? null, xpAwarded: hunterXp, day: today })
    .where(eq(schema.workoutSessions.id, sessionId)).run();

  const events = applyGrants(userId, grants, today);
  const credited = db.select({ a: sql<number>`coalesce(sum(${schema.xpTransactions.amount}),0)` }).from(schema.xpTransactions)
    .where(and(eq(schema.xpTransactions.userId, userId), eq(schema.xpTransactions.target, "HUNTER"), eq(schema.xpTransactions.sourceKey, `workout:${sessionId}`))).get();
  const xp = Number(credited?.a ?? 0);
  db.update(schema.workoutSessions).set({ xpAwarded: xp }).where(eq(schema.workoutSessions.id, sessionId)).run();
  return { events: [...prEvents, ...events], xp, prs: prCount, warnings };
}
