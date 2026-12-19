import "server-only";
import { and, eq, gte, lte, sql, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { addDays, weekKey, weekStart, weekday } from "@/lib/utils/date";
import { applyGrants, type Grant } from "./engine";
import type { AttributeKey } from "./constants";
import type { GameEvent } from "./types";

type Profile = typeof schema.profiles.$inferSelect;
type MissionDef = {
  code: string;
  title: string;
  description: string;
  category: string;
  xpReward: number;
  attribute: AttributeKey | null;
  target: number;
  unit: string;
};

/**
 * Missions are generated from the user's schedule and goals. They are realistic and safe:
 * progress is measured from logged data (never self-reported checkboxes) and targets are moderate.
 * Rest days get recovery missions instead of training missions.
 */
export function dailyMissionDefs(profile: Profile, day: string): MissionDef[] {
  const isTrainingDay = profile.trainingDays.includes(weekday(day));
  const defs: MissionDef[] = [];
  if (isTrainingDay) {
    defs.push({ code: "WORKOUT", title: "Complete your workout", description: "Finish today's scheduled training session.", category: "training", xpReward: 100, attribute: "DISC", target: 1, unit: "workout" });
  } else {
    defs.push({ code: "REST", title: "Recovery day protocol", description: "Today is a rest day. Log your recovery check-in — rest is part of growth.", category: "recovery", xpReward: 60, attribute: "VIT", target: 1, unit: "check-in" });
  }
  if (profile.proteinTarget) {
    defs.push({ code: "PROTEIN", title: "Reach your protein target", description: `Log at least ${profile.proteinTarget} g of protein today.`, category: "nutrition", xpReward: 50, attribute: "DISC", target: profile.proteinTarget, unit: "g" });
  }
  defs.push({ code: "CARDIO", title: isTrainingDay ? "Complete 15 minutes of cardio" : "Complete 20 minutes of light cardio", description: "Walking, cycling, rowing or running all count.", category: "cardio", xpReward: 40, attribute: "END", target: isTrainingDay ? 15 : 20, unit: "min" });
  defs.push({ code: "MOBILITY", title: "Complete your mobility routine", description: "Stretching, yoga or a mobility flow.", category: "mobility", xpReward: 25, attribute: "AGI", target: 10, unit: "min" });
  defs.push({ code: "STEPS", title: "Reach your daily step target", description: `Log at least ${profile.stepTarget.toLocaleString()} steps.`, category: "cardio", xpReward: 30, attribute: "END", target: profile.stepTarget, unit: "steps" });
  if (isTrainingDay) {
    defs.push({ code: "CHECKIN", title: "Log sleep and recovery", description: "A 20-second check-in helps the SYSTEM adapt your training.", category: "recovery", xpReward: 20, attribute: "VIT", target: 1, unit: "check-in" });
  }
  return defs;
}

export function weeklyMissionDefs(profile: Profile): MissionDef[] {
  const planned = Math.max(2, Math.min(6, profile.trainingDays.length || 3));
  return [
    { code: "W_WORKOUTS", title: `Complete ${planned} workouts`, description: "Hit every session on your weekly schedule.", category: "consistency", xpReward: 250, attribute: "DISC", target: planned, unit: "workouts" },
    { code: "W_PROTEIN", title: "Protein target on 5 days", description: "Consistent protein intake supports muscle growth and recovery.", category: "nutrition", xpReward: 200, attribute: "DISC", target: 5, unit: "days" },
    { code: "W_CARDIO", title: "Accumulate 90 minutes of cardio", description: "Spread it across the week.", category: "cardio", xpReward: 150, attribute: "END", target: 90, unit: "min" },
    { code: "W_MOBILITY", title: "Accumulate 60 minutes of mobility", description: "Move well to lift well.", category: "mobility", xpReward: 100, attribute: "AGI", target: 60, unit: "min" },
    { code: "W_RECOVERY", title: "Log recovery on 5 days", description: "Sleep and recovery data unlocks better recommendations.", category: "recovery", xpReward: 100, attribute: "VIT", target: 5, unit: "days" },
  ];
}

export function specialMissionDefs(): MissionDef[] {
  return [
    { code: "S_PR", title: "Strength challenge: set a personal record", description: "Beat a previous best (estimated 1RM or reps) on any exercise this week. Use good form — never max out through pain.", category: "strength", xpReward: 150, attribute: "STR", target: 1, unit: "PR" },
    { code: "S_BALANCE", title: "Train 8 different muscle groups", description: "Balanced development across the week.", category: "strength", xpReward: 150, attribute: "STR", target: 8, unit: "groups" },
  ];
}

export function ensureMissions(profile: Profile, day: string) {
  const wk = weekKey(day);
  const rows = [
    ...dailyMissionDefs(profile, day).map((d) => ({ ...d, period: "daily", periodKey: day })),
    ...weeklyMissionDefs(profile).map((d) => ({ ...d, period: "weekly", periodKey: wk })),
    ...specialMissionDefs().map((d) => ({ ...d, period: "special", periodKey: wk })),
  ];
  for (const r of rows) {
    db.insert(schema.missions).values({ userId: profile.userId, ...r }).onConflictDoNothing().run();
  }
}

const sumOr0 = (v: unknown) => Number(v ?? 0);

function completedWorkouts(userId: string, from: string, to: string) {
  return sumOr0(
    db.select({ c: sql<number>`count(*)` }).from(schema.workoutSessions)
      .where(and(eq(schema.workoutSessions.userId, userId), eq(schema.workoutSessions.status, "completed"), gte(schema.workoutSessions.day, from), lte(schema.workoutSessions.day, to)))
      .get()?.c,
  );
}

function activityMinutes(userId: string, type: string, from: string, to: string) {
  return sumOr0(
    db.select({ m: sql<number>`coalesce(sum(${schema.activityLogs.durationMin}),0)` }).from(schema.activityLogs)
      .where(and(eq(schema.activityLogs.userId, userId), eq(schema.activityLogs.type, type), gte(schema.activityLogs.day, from), lte(schema.activityLogs.day, to)))
      .get()?.m,
  );
}

export function dayProtein(userId: string, day: string) {
  return sumOr0(
    db.select({ p: sql<number>`coalesce(sum(${schema.nutritionEntries.protein}),0)` }).from(schema.nutritionEntries)
      .where(and(eq(schema.nutritionEntries.userId, userId), eq(schema.nutritionEntries.day, day))).get()?.p,
  );
}

function daySteps(userId: string, day: string) {
  return sumOr0(
    db.select({ s: sql<number>`coalesce(sum(${schema.activityLogs.steps}),0)` }).from(schema.activityLogs)
      .where(and(eq(schema.activityLogs.userId, userId), eq(schema.activityLogs.type, "steps"), eq(schema.activityLogs.day, day))).get()?.s,
  );
}

function recoveryLogged(userId: string, from: string, to: string) {
  return sumOr0(
    db.select({ c: sql<number>`count(*)` }).from(schema.recoveryLogs)
      .where(and(eq(schema.recoveryLogs.userId, userId), gte(schema.recoveryLogs.day, from), lte(schema.recoveryLogs.day, to))).get()?.c,
  );
}

/** Progress is always recomputed from logged data. */
export function missionProgress(profile: Profile, m: typeof schema.missions.$inferSelect): number {
  const userId = profile.userId;
  if (m.period === "daily") {
    const d = m.periodKey;
    switch (m.code) {
      case "WORKOUT": return completedWorkouts(userId, d, d);
      case "REST": case "CHECKIN": return recoveryLogged(userId, d, d);
      case "PROTEIN": return Math.round(dayProtein(userId, d));
      case "CARDIO": return Math.round(activityMinutes(userId, "cardio", d, d));
      case "MOBILITY": return Math.round(activityMinutes(userId, "mobility", d, d));
      case "STEPS": return daySteps(userId, d);
    }
    return 0;
  }
  // weekly / special: periodKey is ISO week; derive Monday..Sunday from a day inside it
  const monday = weekStartFromKey(m.periodKey);
  const sunday = addDays(monday, 6);
  switch (m.code) {
    case "W_WORKOUTS": return completedWorkouts(userId, monday, sunday);
    case "W_CARDIO": return Math.round(activityMinutes(userId, "cardio", monday, sunday));
    case "W_MOBILITY": return Math.round(activityMinutes(userId, "mobility", monday, sunday));
    case "W_RECOVERY": return recoveryLogged(userId, monday, sunday);
    case "W_PROTEIN": {
      if (!profile.proteinTarget) return 0;
      let c = 0;
      for (let i = 0; i < 7; i++) if (dayProtein(userId, addDays(monday, i)) >= profile.proteinTarget) c++;
      return c;
    }
    case "S_PR": return prCountInWeek(userId, monday, sunday);
    case "S_BALANCE": return musclesTrainedInRange(userId, monday, sunday);
  }
  return 0;
}

function prCountInWeek(userId: string, monday: string, sunday: string) {
  return sumOr0(
    db.select({ c: sql<number>`count(*)` }).from(schema.systemEvents)
      .where(and(eq(schema.systemEvents.userId, userId), eq(schema.systemEvents.type, "pr"),
        gte(schema.systemEvents.createdAt, new Date(`${monday}T00:00:00Z`)), lte(schema.systemEvents.createdAt, new Date(`${sunday}T23:59:59Z`))))
      .get()?.c,
  );
}

function musclesTrainedInRange(userId: string, from: string, to: string) {
  const sessions = db.select({ id: schema.workoutSessions.id }).from(schema.workoutSessions)
    .where(and(eq(schema.workoutSessions.userId, userId), eq(schema.workoutSessions.status, "completed"), gte(schema.workoutSessions.day, from), lte(schema.workoutSessions.day, to))).all();
  if (!sessions.length) return 0;
  const exIds = db.selectDistinct({ exerciseId: schema.setLogs.exerciseId }).from(schema.setLogs)
    .where(and(inArray(schema.setLogs.sessionId, sessions.map((s) => s.id)), eq(schema.setLogs.completed, true))).all();
  if (!exIds.length) return 0;
  const exs = db.select({ p: schema.exercises.primaryMuscles }).from(schema.exercises)
    .where(inArray(schema.exercises.id, exIds.map((e) => e.exerciseId))).all();
  return new Set(exs.flatMap((e) => e.p)).size;
}

export function weekStartFromKey(key: string): string {
  // key like 2026-W51 → Monday of that ISO week
  const [y, w] = key.split("-W").map(Number);
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const mondayW1 = new Date(jan4);
  mondayW1.setUTCDate(jan4.getUTCDate() - jan4Day + 1);
  mondayW1.setUTCDate(mondayW1.getUTCDate() + (w - 1) * 7);
  return weekStart(mondayW1.toISOString().slice(0, 10));
}

export type MissionView = typeof schema.missions.$inferSelect & { progress: number; complete: boolean };

export function listMissions(profile: Profile, day: string): MissionView[] {
  ensureMissions(profile, day);
  const wk = weekKey(day);
  const rows = db.select().from(schema.missions)
    .where(and(eq(schema.missions.userId, profile.userId), inArray(schema.missions.periodKey, [day, wk]))).all();
  return rows.map((m) => {
    const progress = m.status === "claimed" ? m.target : missionProgress(profile, m);
    return { ...m, progress, complete: progress >= m.target };
  });
}

export function claimMission(profile: Profile, missionId: string, today: string): { ok: true; events: GameEvent[] } | { ok: false; error: string } {
  const m = db.select().from(schema.missions).where(and(eq(schema.missions.id, missionId), eq(schema.missions.userId, profile.userId))).get();
  if (!m) return { ok: false, error: "Mission not found." };
  if (m.status === "claimed") return { ok: false, error: "Reward already claimed." };
  // Daily missions can only be claimed on their own day; weekly within their week.
  if (m.period === "daily" && m.periodKey !== today) return { ok: false, error: "This mission has expired." };
  if (m.period !== "daily" && m.periodKey !== weekKey(today)) return { ok: false, error: "This mission has expired." };
  const progress = missionProgress(profile, m);
  if (progress < m.target) return { ok: false, error: "Mission requirements not met yet." };

  const upd = db.update(schema.missions).set({ status: "claimed", claimedAt: new Date() })
    .where(and(eq(schema.missions.id, m.id), eq(schema.missions.status, "active"))).run();
  if (upd.changes === 0) return { ok: false, error: "Reward already claimed." };

  const grants: Grant[] = [
    { target: "HUNTER", amount: m.xpReward, source: "mission", sourceKey: `mission:${m.id}`, description: `Mission: ${m.title}`, day: today },
  ];
  if (m.attribute) {
    grants.push({ target: m.attribute as AttributeKey, amount: Math.round(m.xpReward / 2), source: "mission", sourceKey: `mission:${m.id}`, description: m.title, day: today });
  }
  if (m.attribute !== "DISC") {
    grants.push({ target: "DISC", amount: 5, source: "mission", sourceKey: `mission:${m.id}:disc`, description: "Mission discipline", day: today });
  }
  const events = applyGrants(profile.userId, grants, today);
  db.insert(schema.systemEvents).values({ userId: profile.userId, type: "mission", title: `Mission complete: ${m.title}`, body: `+${m.xpReward} XP` }).run();
  return { ok: true, events: [{ type: "mission", title: m.title, xp: m.xpReward }, ...events] };
}
