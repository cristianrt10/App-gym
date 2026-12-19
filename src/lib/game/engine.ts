import "server-only";
import { and, eq, sql, gte } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { ATTRIBUTES, MUSCLES, MUSCLE_LABEL, ATTRIBUTE_META, type AttributeKey, type MuscleKey } from "./constants";
import { computeRank, hunterLevel, rankDef, statLevel, RANKS, type Rank } from "./levels";
import type { GameEvent } from "./types";
import { ACHIEVEMENTS } from "./achievements";
import { collectStats } from "./stats";
import { addDays } from "@/lib/utils/date";

/**
 * The XP engine. Every XP change in the app goes through `applyGrants`, which:
 *  1. writes to the append-only ledger (unique per user + target + sourceKey → no double pay),
 *  2. clamps each grant to its per-day cap for that source (anti-farming),
 *  3. updates cached aggregates, and
 *  4. detects level-ups, attribute-ups, rank-ups, streaks and achievements.
 */

export type Grant = {
  target: "HUNTER" | AttributeKey | `muscle:${MuscleKey}`;
  amount: number;
  source: string;
  sourceKey: string;
  description: string;
  day: string;
  /** Max total XP per day from this source for this target. */
  dailyCap?: number;
};

export function ensureProgression(userId: string) {
  db.insert(schema.hunterStats).values({ userId }).onConflictDoNothing().run();
  for (const key of ATTRIBUTES) db.insert(schema.attributes).values({ userId, key }).onConflictDoNothing().run();
  for (const muscle of MUSCLES) db.insert(schema.muscleProgress).values({ userId, muscle }).onConflictDoNothing().run();
}

function earnedToday(userId: string, target: string, source: string, day: string): number {
  const row = db
    .select({ total: sql<number>`coalesce(sum(${schema.xpTransactions.amount}), 0)` })
    .from(schema.xpTransactions)
    .where(
      and(
        eq(schema.xpTransactions.userId, userId),
        eq(schema.xpTransactions.target, target),
        eq(schema.xpTransactions.source, source),
        eq(schema.xpTransactions.day, day),
      ),
    )
    .get();
  return row?.total ?? 0;
}

function addEvent(userId: string, type: string, title: string, body: string, meta?: Record<string, unknown>) {
  db.insert(schema.systemEvents).values({ userId, type, title, body, meta }).run();
}

/** Insert grants into the ledger. Returns the XP actually credited per target. */
function writeLedger(userId: string, grants: Grant[]): Map<string, number> {
  const credited = new Map<string, number>();
  for (const g of grants) {
    let amount = Math.round(g.amount);
    if (amount === 0) continue;
    if (amount > 0 && g.dailyCap !== undefined) {
      const already = earnedToday(userId, g.target, g.source, g.day);
      amount = Math.max(0, Math.min(amount, g.dailyCap - already));
      if (amount === 0) continue;
    }
    const res = db
      .insert(schema.xpTransactions)
      .values({ userId, target: g.target, amount, source: g.source, sourceKey: g.sourceKey, day: g.day, description: g.description })
      .onConflictDoNothing()
      .run();
    if (res.changes > 0) credited.set(g.target, (credited.get(g.target) ?? 0) + amount);
  }
  return credited;
}

function applyCredits(userId: string, credited: Map<string, number>, events: GameEvent[]) {
  for (const [target, amount] of credited) {
    if (target === "HUNTER") {
      db.update(schema.hunterStats)
        .set({ totalXp: sql`max(0, ${schema.hunterStats.totalXp} + ${amount})` })
        .where(eq(schema.hunterStats.userId, userId))
        .run();
    } else if (target.startsWith("muscle:")) {
      const muscle = target.slice(7);
      const before = db
        .select()
        .from(schema.muscleProgress)
        .where(and(eq(schema.muscleProgress.userId, userId), eq(schema.muscleProgress.muscle, muscle)))
        .get();
      const prevLevel = statLevel(before?.xp ?? 0).level;
      db.update(schema.muscleProgress)
        .set({ xp: sql`max(0, ${schema.muscleProgress.xp} + ${amount})` })
        .where(and(eq(schema.muscleProgress.userId, userId), eq(schema.muscleProgress.muscle, muscle)))
        .run();
      const newLevel = statLevel(Math.max(0, (before?.xp ?? 0) + amount)).level;
      if (newLevel > prevLevel) {
        events.push({ type: "muscle_up", muscle, level: newLevel });
        addEvent(userId, "muscle_up", `${MUSCLE_LABEL[muscle as MuscleKey] ?? muscle} alcanza Nv. ${newLevel}`, "Progresión muscular aumentada.", { muscle, level: newLevel });
      }
    } else {
      const before = db
        .select()
        .from(schema.attributes)
        .where(and(eq(schema.attributes.userId, userId), eq(schema.attributes.key, target)))
        .get();
      const prevLevel = statLevel(before?.xp ?? 0).level;
      db.update(schema.attributes)
        .set({ xp: sql`max(0, ${schema.attributes.xp} + ${amount})` })
        .where(and(eq(schema.attributes.userId, userId), eq(schema.attributes.key, target)))
        .run();
      if (amount > 0) events.push({ type: "attr_xp", key: target, amount });
      const newLevel = statLevel(Math.max(0, (before?.xp ?? 0) + amount)).level;
      if (newLevel > prevLevel) {
        events.push({ type: "attribute_up", key: target, level: newLevel });
        const name = ATTRIBUTE_META[target as AttributeKey]?.name ?? target;
        addEvent(userId, "attribute_up", `${ATTRIBUTE_META[target as AttributeKey]?.short ?? target} sube a Nv. ${newLevel}`, `${name} se ha fortalecido.`, { key: target, level: newLevel });
      }
    }
  }
}

/** Recompute the activity streak from the ledger. Rest days with a recovery check-in count. */
export function computeStreak(userId: string, today: string): number {
  const since = addDays(today, -400);
  const rows = db
    .selectDistinct({ day: schema.xpTransactions.day })
    .from(schema.xpTransactions)
    .where(
      and(
        eq(schema.xpTransactions.userId, userId),
        eq(schema.xpTransactions.target, "HUNTER"),
        gte(schema.xpTransactions.day, since),
        sql`${schema.xpTransactions.source} in ('workout','recovery','cardio','mobility','mission')`,
        sql`${schema.xpTransactions.amount} > 0`,
      ),
    )
    .all();
  const days = new Set(rows.map((r) => r.day));
  let cursor = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 180, 365];

export function applyGrants(userId: string, grants: Grant[], today: string): GameEvent[] {
  const events: GameEvent[] = [];
  return db.transaction(() => {
    ensureProgression(userId);
    const statsBefore = db.select().from(schema.hunterStats).where(eq(schema.hunterStats.userId, userId)).get()!;
    const levelBefore = hunterLevel(statsBefore.totalXp).level;

    const credited = writeLedger(userId, grants);
    applyCredits(userId, credited, events);
    const hunterGain = credited.get("HUNTER") ?? 0;
    if (hunterGain > 0) events.unshift({ type: "xp", amount: hunterGain, label: grants.find((g) => g.target === "HUNTER")?.description ?? "XP obtenida" });

    // Streak + milestone bonuses
    const streak = computeStreak(userId, today);
    const longest = Math.max(statsBefore.longestStreak, streak);
    db.update(schema.hunterStats)
      .set({ streak, longestStreak: longest, lastActiveDate: hunterGain > 0 ? today : statsBefore.lastActiveDate })
      .where(eq(schema.hunterStats.userId, userId))
      .run();
    if (streak > statsBefore.streak && STREAK_MILESTONES.includes(streak)) {
      const startDay = addDays(today, -(streak - 1));
      const bonus = writeLedger(userId, [
        { target: "HUNTER", amount: streak * 10, source: "streak", sourceKey: `streak:${streak}:${startDay}`, description: `Bonus por racha de ${streak} días`, day: today },
        { target: "DISC", amount: streak * 4, source: "streak", sourceKey: `streak:${streak}:${startDay}`, description: `Racha de ${streak} días`, day: today },
      ]);
      applyCredits(userId, bonus, events);
      if (bonus.get("HUNTER")) {
        events.push({ type: "info", title: `RACHA DE ${streak} DÍAS`, body: `Constancia recompensada: +${bonus.get("HUNTER")} XP` });
        addEvent(userId, "streak", `Racha de ${streak} días`, `Bonus +${bonus.get("HUNTER")} XP`, { streak });
      }
    }

    // Achievements (may grant more XP)
    const stats = collectStats(userId);
    const unlocked = new Set(
      db.select({ code: schema.userAchievements.code }).from(schema.userAchievements).where(eq(schema.userAchievements.userId, userId)).all().map((r) => r.code),
    );
    for (const a of ACHIEVEMENTS) {
      if (unlocked.has(a.code)) continue;
      const p = a.progress(stats);
      if (p.current >= p.target) {
        db.insert(schema.userAchievements).values({ userId, code: a.code, unlockedAt: new Date() }).onConflictDoNothing().run();
        const c = writeLedger(userId, [
          { target: "HUNTER", amount: a.xp, source: "achievement", sourceKey: `achievement:${a.code}`, description: `Logro: ${a.title}`, day: today },
        ]);
        applyCredits(userId, c, events);
        events.push({ type: "achievement", code: a.code, title: a.title, xp: a.xp });
        addEvent(userId, "achievement", `Logro desbloqueado: ${a.title}`, a.description, { code: a.code });
      }
    }

    // Level + rank
    const statsAfter = db.select().from(schema.hunterStats).where(eq(schema.hunterStats.userId, userId)).get()!;
    const levelAfter = hunterLevel(statsAfter.totalXp).level;
    if (levelAfter > levelBefore) {
      events.push({ type: "level_up", level: levelAfter });
      addEvent(userId, "level_up", `¡Subida de nivel! Nv. ${levelAfter}`, `Has alcanzado el nivel ${levelAfter}.`, { level: levelAfter });
    }
    const fresh = collectStats(userId);
    const rank = computeRank({
      level: levelAfter,
      workouts: fresh.workouts,
      longestStreak: statsAfter.longestStreak,
      minAttributeLevel: fresh.minAttributeLevel,
    });
    // Ranks never drop once earned.
    const finalRank: Rank = RANKS.indexOf(rank) > RANKS.indexOf(statsAfter.rank as Rank) ? rank : (statsAfter.rank as Rank);
    if (finalRank !== statsAfter.rank) {
      events.push({ type: "rank_up", rank: finalRank });
      addEvent(userId, "rank_up", `Ascenso de rango: ${rankDef(finalRank).title}`, rankDef(finalRank).reward, { rank: finalRank });
    }
    db.update(schema.hunterStats).set({ level: levelAfter, rank: finalRank }).where(eq(schema.hunterStats.userId, userId)).run();

    return events;
  });
}
