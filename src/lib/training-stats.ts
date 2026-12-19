import "server-only";
import { and, asc, desc, eq, gte, inArray, lt } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { estimateOneRepMax } from "@/lib/game/levels";

export type ExerciseSessionStat = {
  sessionId: string;
  name: string;
  startedAt: Date;
  sets: { weightKg: number; reps: number; isPr: boolean }[];
  volume: number;
  bestE1rm: number;
  bestReps: number;
  topSet: { weightKg: number; reps: number };
};

/** Completed sessions that included an exercise, newest first, with per-session aggregates. */
export function exerciseHistory(userId: string, exerciseId: string, limit = 30, before?: Date): ExerciseSessionStat[] {
  const rows = db.select({ s: schema.workoutSessions, l: schema.setLogs }).from(schema.setLogs)
    .innerJoin(schema.workoutSessions, eq(schema.setLogs.sessionId, schema.workoutSessions.id))
    .where(and(
      eq(schema.workoutSessions.userId, userId), eq(schema.workoutSessions.status, "completed"),
      eq(schema.setLogs.exerciseId, exerciseId), eq(schema.setLogs.completed, true),
      before ? lt(schema.workoutSessions.startedAt, before) : undefined,
    ))
    .orderBy(desc(schema.workoutSessions.startedAt), asc(schema.setLogs.setIndex)).all();
  const out: ExerciseSessionStat[] = [];
  const byId = new Map<string, ExerciseSessionStat>();
  for (const { s, l } of rows) {
    let st = byId.get(s.id);
    if (!st) {
      if (out.length >= limit) break;
      st = { sessionId: s.id, name: s.name, startedAt: s.startedAt, sets: [], volume: 0, bestE1rm: 0, bestReps: 0, topSet: { weightKg: 0, reps: 0 } };
      byId.set(s.id, st);
      out.push(st);
    }
    st.sets.push({ weightKg: l.weightKg, reps: l.reps, isPr: l.isPr });
    st.volume += l.weightKg * l.reps;
    st.bestReps = Math.max(st.bestReps, l.reps);
    const e = estimateOneRepMax(l.weightKg, l.reps);
    if (e > st.bestE1rm || (e === st.bestE1rm && l.reps > st.topSet.reps)) {
      st.bestE1rm = e;
      st.topSet = { weightKg: l.weightKg, reps: l.reps };
    }
  }
  return out;
}

export type RecordRow = {
  exercise: { id: string; slug: string; name: string; equipment: string; primaryMuscles: string[]; category: string };
  bestE1rm: { value: number; weightKg: number; reps: number; at: Date } | null;
  heaviest: { weightKg: number; reps: number; at: Date } | null;
  mostReps: { weightKg: number; reps: number; at: Date } | null;
  bestSessionVolume: { value: number; at: Date } | null;
  sessions: number;
  lastAt: Date;
};

/** All-time records per exercise, computed from completed sets (so they include sets that weren't flagged as PRs). */
export function allRecords(userId: string): RecordRow[] {
  const rows = db.select({ s: schema.workoutSessions, l: schema.setLogs, e: schema.exercises }).from(schema.setLogs)
    .innerJoin(schema.workoutSessions, eq(schema.setLogs.sessionId, schema.workoutSessions.id))
    .innerJoin(schema.exercises, eq(schema.setLogs.exerciseId, schema.exercises.id))
    .where(and(eq(schema.workoutSessions.userId, userId), eq(schema.workoutSessions.status, "completed"), eq(schema.setLogs.completed, true)))
    .all();
  const map = new Map<string, RecordRow & { _sessions: Map<string, number> }>();
  for (const { s, l, e } of rows) {
    let r = map.get(e.id);
    if (!r) {
      r = { exercise: { id: e.id, slug: e.slug, name: e.name, equipment: e.equipment, primaryMuscles: e.primaryMuscles, category: e.category }, bestE1rm: null, heaviest: null, mostReps: null, bestSessionVolume: null, sessions: 0, lastAt: s.startedAt, _sessions: new Map() };
      map.set(e.id, r);
    }
    if (s.startedAt > r.lastAt) r.lastAt = s.startedAt;
    r._sessions.set(s.id, (r._sessions.get(s.id) ?? 0) + l.weightKg * l.reps);
    const e1 = estimateOneRepMax(l.weightKg, l.reps);
    if (e1 > 0 && (!r.bestE1rm || e1 > r.bestE1rm.value)) r.bestE1rm = { value: e1, weightKg: l.weightKg, reps: l.reps, at: s.startedAt };
    if (l.weightKg > 0 && (!r.heaviest || l.weightKg > r.heaviest.weightKg || (l.weightKg === r.heaviest.weightKg && l.reps > r.heaviest.reps))) r.heaviest = { weightKg: l.weightKg, reps: l.reps, at: s.startedAt };
    if (!r.mostReps || l.reps > r.mostReps.reps) r.mostReps = { weightKg: l.weightKg, reps: l.reps, at: s.startedAt };
  }
  const sessionDates = new Map(rows.map(({ s }) => [s.id, s.startedAt]));
  return [...map.values()].map(({ _sessions, ...r }) => {
    let best: { value: number; at: Date } | null = null;
    for (const [sid, v] of _sessions) if (v > 0 && (!best || v > best.value)) best = { value: v, at: sessionDates.get(sid)! };
    return { ...r, sessions: _sessions.size, bestSessionVolume: best };
  }).sort((a, b) => b.lastAt.getTime() - a.lastAt.getTime());
}

/** Completed sessions since a day key (inclusive), oldest first. */
export function sessionsSince(userId: string, fromDay: string) {
  return db.select().from(schema.workoutSessions)
    .where(and(eq(schema.workoutSessions.userId, userId), eq(schema.workoutSessions.status, "completed"), gte(schema.workoutSessions.day, fromDay)))
    .orderBy(asc(schema.workoutSessions.startedAt)).all();
}

/** Working sets per primary muscle for the given sessions. */
export function setsPerMuscle(sessionIds: string[]): Map<string, number> {
  const out = new Map<string, number>();
  if (!sessionIds.length) return out;
  const rows = db.select({ muscles: schema.exercises.primaryMuscles, category: schema.exercises.category }).from(schema.setLogs)
    .innerJoin(schema.exercises, eq(schema.setLogs.exerciseId, schema.exercises.id))
    .where(and(inArray(schema.setLogs.sessionId, sessionIds), eq(schema.setLogs.completed, true))).all();
  for (const r of rows) if (r.category === "strength") for (const m of r.muscles) out.set(m, (out.get(m) ?? 0) + 1);
  return out;
}
