import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { statLevel } from "./levels";

export type HunterAggregate = {
  totalXp: number;
  workouts: number;
  prs: number;
  streak: number;
  longestStreak: number;
  rank: string;
  totalVolume: number;
  cardioMinutes: number;
  mobilityMinutes: number;
  missionsClaimed: number;
  recoveryDays: number;
  proteinDays: number;
  mealsLogged: number;
  measurements: number;
  photos: number;
  attrLevels: Record<string, number>;
  minAttributeLevel: number;
  musclesTrained: number;
  /** Days on which every daily mission was claimed (DAILY_CLEAR bonus). */
  perfectDays: number;
  /** Weeks on which every weekly mission was claimed (W_CLEAR bonus). */
  perfectWeeks: number;
  specialsClaimed: number;
  restDays: number;
  /** Nights logged within the sleep target range (rewarded once per day). */
  sleepNights: number;
  minMuscleLevel: number;
};

const n = (v: unknown) => Number(v ?? 0);

export function collectStats(userId: string): HunterAggregate {
  const hs = db.select().from(schema.hunterStats).where(eq(schema.hunterStats.userId, userId)).get();
  const w = db
    .select({ c: sql<number>`count(*)`, v: sql<number>`coalesce(sum(${schema.workoutSessions.totalVolume}),0)` })
    .from(schema.workoutSessions)
    .where(and(eq(schema.workoutSessions.userId, userId), eq(schema.workoutSessions.status, "completed")))
    .get();
  const prs = db.select({ c: sql<number>`count(*)` }).from(schema.systemEvents)
    .where(and(eq(schema.systemEvents.userId, userId), eq(schema.systemEvents.type, "pr"))).get();
  const act = db
    .select({ type: schema.activityLogs.type, m: sql<number>`coalesce(sum(${schema.activityLogs.durationMin}),0)` })
    .from(schema.activityLogs)
    .where(eq(schema.activityLogs.userId, userId))
    .groupBy(schema.activityLogs.type)
    .all();
  const missions = db.select({ c: sql<number>`count(*)` }).from(schema.missions)
    .where(and(eq(schema.missions.userId, userId), eq(schema.missions.status, "claimed"))).get();
  const proteinDays = db.select({ c: sql<number>`count(*)` }).from(schema.missions)
    .where(and(eq(schema.missions.userId, userId), eq(schema.missions.code, "PROTEIN"), eq(schema.missions.status, "claimed"))).get();
  const recovery = db.select({ c: sql<number>`count(*)` }).from(schema.recoveryLogs).where(eq(schema.recoveryLogs.userId, userId)).get();
  const meals = db.select({ c: sql<number>`count(*)` }).from(schema.nutritionEntries).where(eq(schema.nutritionEntries.userId, userId)).get();
  const meas = db.select({ c: sql<number>`count(*)` }).from(schema.bodyMeasurements).where(eq(schema.bodyMeasurements.userId, userId)).get();
  const photos = db.select({ c: sql<number>`count(*)` }).from(schema.progressPhotos).where(eq(schema.progressPhotos.userId, userId)).get();
  const attrs = db.select().from(schema.attributes).where(eq(schema.attributes.userId, userId)).all();
  const muscles = db.select({ c: sql<number>`count(*)` }).from(schema.muscleProgress)
    .where(and(eq(schema.muscleProgress.userId, userId), sql`${schema.muscleProgress.totalSets} > 0`)).get();
  const muscleXp = db.select({ xp: schema.muscleProgress.xp }).from(schema.muscleProgress).where(eq(schema.muscleProgress.userId, userId)).all();
  const missionKinds = db
    .select({
      perfectDays: sql<number>`coalesce(sum(case when ${schema.missions.code} = 'DAILY_CLEAR' then 1 else 0 end),0)`,
      perfectWeeks: sql<number>`coalesce(sum(case when ${schema.missions.code} = 'W_CLEAR' then 1 else 0 end),0)`,
      specials: sql<number>`coalesce(sum(case when ${schema.missions.period} = 'special' then 1 else 0 end),0)`,
    })
    .from(schema.missions)
    .where(and(eq(schema.missions.userId, userId), eq(schema.missions.status, "claimed")))
    .get();
  const restDays = db.select({ c: sql<number>`count(*)` }).from(schema.recoveryLogs)
    .where(and(eq(schema.recoveryLogs.userId, userId), eq(schema.recoveryLogs.isRestDay, true))).get();
  const sleepNights = db.select({ c: sql<number>`count(*)` }).from(schema.xpTransactions)
    .where(and(eq(schema.xpTransactions.userId, userId), eq(schema.xpTransactions.target, "HUNTER"), sql`${schema.xpTransactions.sourceKey} like 'sleep:%'`, sql`${schema.xpTransactions.amount} > 0`)).get();

  const attrLevels: Record<string, number> = {};
  for (const a of attrs) attrLevels[a.key] = statLevel(a.xp).level;
  const levels = Object.values(attrLevels);

  return {
    totalXp: hs?.totalXp ?? 0,
    workouts: n(w?.c),
    prs: n(prs?.c),
    streak: hs?.streak ?? 0,
    longestStreak: hs?.longestStreak ?? 0,
    rank: hs?.rank ?? "E",
    totalVolume: n(w?.v),
    cardioMinutes: n(act.find((a) => a.type === "cardio")?.m),
    mobilityMinutes: n(act.find((a) => a.type === "mobility")?.m),
    missionsClaimed: n(missions?.c),
    recoveryDays: n(recovery?.c),
    proteinDays: n(proteinDays?.c),
    mealsLogged: n(meals?.c),
    measurements: n(meas?.c),
    photos: n(photos?.c),
    attrLevels,
    minAttributeLevel: levels.length ? Math.min(...levels) : 1,
    musclesTrained: n(muscles?.c),
    perfectDays: n(missionKinds?.perfectDays),
    perfectWeeks: n(missionKinds?.perfectWeeks),
    specialsClaimed: n(missionKinds?.specials),
    restDays: n(restDays?.c),
    sleepNights: n(sleepNights?.c),
    minMuscleLevel: muscleXp.length ? Math.min(...muscleXp.map((m) => statLevel(m.xp).level)) : 1,
  };
}
