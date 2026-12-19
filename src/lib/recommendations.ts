import "server-only";
import { and, desc, eq, gte } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getAttributes, getDayNutrition, getMuscles, getRecovery } from "@/lib/queries";
import { MUSCLE_LABEL, ATTRIBUTE_META } from "@/lib/game/constants";
import { addDays } from "@/lib/utils/date";

export type Recommendation = { id: string; tone: "info" | "warn" | "good"; title: string; body: string; href?: string };

/**
 * Rule-based SYSTEM analysis. These are deterministic calculations from logged data —
 * clearly labelled as such in the UI, separate from SYSTEM AI (Claude) responses.
 */
export function buildRecommendations(profile: typeof schema.profiles.$inferSelect, today: string): Recommendation[] {
  const recs: Recommendation[] = [];
  const userId = profile.userId;
  const now = Date.now();

  // Recovery first: poor recovery overrides "train harder" suggestions.
  const rec = getRecovery(userId, today) ?? getRecovery(userId, addDays(today, -1));
  if (rec) {
    if (rec.sleepHours != null && rec.sleepHours < profile.sleepTargetHours - 1.5) {
      recs.push({ id: "sleep", tone: "warn", title: "Low sleep detected", body: `You logged ${rec.sleepHours} h of sleep. Keep today's intensity moderate — reduce load ~10% or drop one set per exercise.`, href: "/profile/recovery" });
    }
    if ((rec.soreness ?? 0) >= 4 || (rec.recovery ?? 5) <= 2) {
      recs.push({ id: "soreness", tone: "warn", title: "Recovery is low", body: "High soreness or low perceived recovery. Prioritise mobility, light cardio and sleep today rather than heavy training.", href: "/profile/recovery" });
    }
  } else {
    recs.push({ id: "checkin", tone: "info", title: "Log today's recovery", body: "A 20-second sleep and energy check-in lets the SYSTEM adapt your training.", href: "/profile/recovery" });
  }

  // Undertrained muscle groups (only once the user has started training).
  const muscles = getMuscles(userId);
  const trained = muscles.filter((m) => m.sessions > 0);
  if (trained.length > 0) {
    const stale = muscles
      .filter((m) => !m.lastTrainedAt || now - m.lastTrainedAt.getTime() > 8 * 86400000)
      .sort((a, b) => (a.lastTrainedAt?.getTime() ?? 0) - (b.lastTrainedAt?.getTime() ?? 0))
      .slice(0, 3);
    if (stale.length) {
      const names = stale.map((m) => MUSCLE_LABEL[m.muscle]).join(", ");
      recs.push({ id: "stale", tone: "info", title: "Undertrained muscle groups", body: `${names} haven't been trained in over a week. Add 6–10 weekly sets for balanced development.`, href: "/profile/muscles" });
    }
  }

  // Nutrition
  if (profile.proteinTarget) {
    const { totals } = getDayNutrition(userId, today);
    const remaining = profile.proteinTarget - totals.protein;
    if (remaining > 0 && totals.calories > 0) {
      recs.push({ id: "protein", tone: "info", title: `${Math.round(remaining)} g protein to go`, body: "Spread the rest across your remaining meals — e.g. Greek yogurt, eggs, chicken or a protein shake.", href: "/nutrition" });
    } else if (remaining <= 0) {
      recs.push({ id: "protein-done", tone: "good", title: "Protein target reached", body: "Great work. Claim your mission reward if you haven't yet.", href: "/missions" });
    }
  }

  // Training frequency in the last 7 days vs. plan
  const weekAgo = addDays(today, -6);
  const sessions = db.select({ id: schema.workoutSessions.id }).from(schema.workoutSessions)
    .where(and(eq(schema.workoutSessions.userId, userId), eq(schema.workoutSessions.status, "completed"), gte(schema.workoutSessions.day, weekAgo))).all();
  const planned = profile.trainingDays.length;
  if (planned && sessions.length > planned + 1) {
    recs.push({ id: "overtraining", tone: "warn", title: "Training above your plan", body: `${sessions.length} sessions in 7 days vs. ${planned} planned. Make sure rest days stay rest days — growth happens during recovery.` });
  }

  // Lowest attribute
  const attrs = getAttributes(userId).sort((a, b) => a.xp - b.xp);
  const low = attrs[0];
  if (low && attrs[attrs.length - 1].xp > 0) {
    const meta = ATTRIBUTE_META[low.key];
    recs.push({ id: "attr", tone: "info", title: `Develop ${low.key} — ${meta.name}`, body: `Your lowest attribute. Sources: ${meta.sources.slice(0, 2).join(", ").toLowerCase()}.`, href: "/profile/attributes" });
  }

  // Recent PR celebration
  const lastPr = db.select().from(schema.systemEvents)
    .where(and(eq(schema.systemEvents.userId, userId), eq(schema.systemEvents.type, "pr"))).orderBy(desc(schema.systemEvents.createdAt)).limit(1).get();
  if (lastPr && now - lastPr.createdAt.getTime() < 3 * 86400000) {
    recs.push({ id: "pr", tone: "good", title: lastPr.title, body: "Progressive overload is working. Keep adding small increments of weight or reps." });
  }

  return recs.slice(0, 5);
}
