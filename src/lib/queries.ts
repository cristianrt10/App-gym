import "server-only";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { ensureProgression } from "@/lib/game/engine";
import { hunterLevel, rankDef, statLevel, nextRank, type Rank } from "@/lib/game/levels";
import { ATTRIBUTES, MUSCLES } from "@/lib/game/constants";
import { todayKey } from "@/lib/utils/date";
import { listMissions } from "@/lib/game/missions";

type Profile = typeof schema.profiles.$inferSelect;

export function userToday(profile: Profile) {
  return todayKey(profile.timezone || "UTC");
}

export function getHunter(userId: string) {
  ensureProgression(userId);
  const stats = db.select().from(schema.hunterStats).where(eq(schema.hunterStats.userId, userId)).get()!;
  const level = hunterLevel(stats.totalXp);
  const rank = rankDef(stats.rank);
  return { stats, level, rank, next: nextRank(stats.rank as Rank) };
}

export function getAttributes(userId: string) {
  ensureProgression(userId);
  const rows = db.select().from(schema.attributes).where(eq(schema.attributes.userId, userId)).all();
  return ATTRIBUTES.map((key) => {
    const r = rows.find((x) => x.key === key);
    return { key, xp: r?.xp ?? 0, info: statLevel(r?.xp ?? 0) };
  });
}

export function getMuscles(userId: string) {
  ensureProgression(userId);
  const rows = db.select().from(schema.muscleProgress).where(eq(schema.muscleProgress.userId, userId)).all();
  return MUSCLES.map((m) => {
    const r = rows.find((x) => x.muscle === m);
    return {
      muscle: m,
      xp: r?.xp ?? 0,
      info: statLevel(r?.xp ?? 0),
      totalVolume: r?.totalVolume ?? 0,
      totalSets: r?.totalSets ?? 0,
      sessions: r?.sessions ?? 0,
      bestE1rm: r?.bestE1rm ?? 0,
      lastTrainedAt: r?.lastTrainedAt ?? null,
    };
  });
}

export function readyMissionCount(profile: Profile) {
  const today = userToday(profile);
  return listMissions(profile, today).filter((m) => m.complete && m.status !== "claimed").length;
}

export function getDayNutrition(userId: string, day: string) {
  const entries = db.select().from(schema.nutritionEntries)
    .where(and(eq(schema.nutritionEntries.userId, userId), eq(schema.nutritionEntries.day, day)))
    .orderBy(schema.nutritionEntries.createdAt).all();
  const totals = entries.reduce(
    (a, e) => ({ calories: a.calories + e.calories, protein: a.protein + e.protein, carbs: a.carbs + e.carbs, fat: a.fat + e.fat, fiber: a.fiber + e.fiber }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  );
  return { entries, totals };
}

export function getRecentEvents(userId: string, limit = 12) {
  return db.select().from(schema.systemEvents).where(eq(schema.systemEvents.userId, userId))
    .orderBy(desc(schema.systemEvents.createdAt)).limit(limit).all();
}

export function getActiveSession(userId: string) {
  return db.select().from(schema.workoutSessions)
    .where(and(eq(schema.workoutSessions.userId, userId), eq(schema.workoutSessions.status, "active")))
    .orderBy(desc(schema.workoutSessions.startedAt)).get();
}

export function xpByDay(userId: string, fromDay: string, target = "HUNTER") {
  return db.select({ day: schema.xpTransactions.day, xp: sql<number>`sum(${schema.xpTransactions.amount})` })
    .from(schema.xpTransactions)
    .where(and(eq(schema.xpTransactions.userId, userId), eq(schema.xpTransactions.target, target), gte(schema.xpTransactions.day, fromDay)))
    .groupBy(schema.xpTransactions.day).all();
}

export function getRecovery(userId: string, day: string) {
  return db.select().from(schema.recoveryLogs).where(and(eq(schema.recoveryLogs.userId, userId), eq(schema.recoveryLogs.day, day))).get();
}
