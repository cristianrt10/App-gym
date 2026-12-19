import "server-only";
import { and, desc, eq, gte } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getAttributes, getDayNutrition, getHunter, getMuscles, getRecovery, userToday } from "@/lib/queries";
import { DAY_NAMES, EQUIPMENT, GOALS, MUSCLE_LABEL, type Equipment, type Goal } from "@/lib/game/constants";
import { addDays } from "@/lib/utils/date";

type Profile = typeof schema.profiles.$inferSelect;

export function profileSummary(p: Profile): string {
  return [
    `Hunter name: ${p.hunterName}`,
    `Age: ${p.age ?? "unknown"} · Sex: ${p.sex ?? "unspecified"} · Height: ${p.heightCm ?? "?"} cm · Weight: ${p.weightKg ?? "?"} kg${p.bodyFatPct ? ` · Body fat: ${p.bodyFatPct}%` : ""}`,
    `Experience: ${p.experience ?? "unknown"} · Goal: ${p.goal ? GOALS[p.goal as Goal] : "unknown"}`,
    `Training days: ${p.trainingDays.map((d) => DAY_NAMES[d]).join(", ") || "none set"} · Session length: ${p.sessionMinutes ?? 60} min`,
    `Equipment: ${p.equipment.map((e) => EQUIPMENT[e as Equipment] ?? e).join(", ") || "unknown"}`,
    `Injuries / limitations: ${p.injuries || "none reported"}`,
    `Preferences: ${p.preferences || "none"}`,
    `Nutrition targets: ${p.calorieTarget ?? "?"} kcal, ${p.proteinTarget ?? "?"} g protein, ${p.carbTarget ?? "?"} g carbs, ${p.fatTarget ?? "?"} g fat`,
  ].join("\n");
}

/** Compact snapshot of the user's real data for SYSTEM AI. */
export function buildUserContext(p: Profile): string {
  const userId = p.userId;
  const today = userToday(p);
  const hunter = getHunter(userId);
  const attrs = getAttributes(userId);
  const muscles = getMuscles(userId);
  const nutrition = getDayNutrition(userId, today);
  const recovery = getRecovery(userId, today) ?? getRecovery(userId, addDays(today, -1));
  const sessions = db.select().from(schema.workoutSessions)
    .where(and(eq(schema.workoutSessions.userId, userId), eq(schema.workoutSessions.status, "completed"), gte(schema.workoutSessions.day, addDays(today, -21))))
    .orderBy(desc(schema.workoutSessions.startedAt)).limit(10).all();
  const prs = db.select({ pr: schema.personalRecords, name: schema.exercises.name }).from(schema.personalRecords)
    .innerJoin(schema.exercises, eq(schema.exercises.id, schema.personalRecords.exerciseId))
    .where(eq(schema.personalRecords.userId, userId)).orderBy(desc(schema.personalRecords.achievedAt)).limit(8).all();

  const lines = [
    `Today: ${today} (${DAY_NAMES[new Date(`${today}T12:00:00Z`).getUTCDay()]})`,
    "## Profile", profileSummary(p),
    "## Progression (gamified)",
    `Level ${hunter.level.level}, rank ${hunter.stats.rank}, ${hunter.stats.totalXp} XP, streak ${hunter.stats.streak} days`,
    `Attributes: ${attrs.map((a) => `${a.key} Lv${a.info.level}`).join(", ")}`,
    `Muscle groups: ${muscles.map((m) => `${MUSCLE_LABEL[m.muscle]} Lv${m.info.level} (${m.totalSets} sets, last ${m.lastTrainedAt ? m.lastTrainedAt.toISOString().slice(0, 10) : "never"})`).join("; ")}`,
    "## Recent workouts (last 3 weeks)",
    sessions.length ? sessions.map((s) => `- ${s.day}: ${s.name}, ${s.completedSets} sets, ${Math.round(s.totalVolume)} kg volume, ${Math.round((s.durationSec ?? 0) / 60)} min, RPE ${s.perceivedEffort ?? "n/a"}`).join("\n") : "None logged.",
    "## Recent best lifts",
    prs.length ? prs.map((r) => `- ${r.name}: ${r.pr.weightKg > 0 ? `${r.pr.weightKg} kg × ${r.pr.reps} (e1RM ${r.pr.e1rm.toFixed(1)})` : `${r.pr.reps} reps`} on ${r.pr.achievedAt.toISOString().slice(0, 10)}`).join("\n") : "None yet.",
    "## Today",
    `Nutrition so far: ${Math.round(nutrition.totals.calories)} kcal, ${Math.round(nutrition.totals.protein)} g protein, ${Math.round(nutrition.totals.carbs)} g carbs, ${Math.round(nutrition.totals.fat)} g fat`,
    recovery ? `Latest recovery check-in (${recovery.day}): sleep ${recovery.sleepHours ?? "?"} h, energy ${recovery.energy ?? "?"}/5, soreness ${recovery.soreness ?? "?"}/5, recovery ${recovery.recovery ?? "?"}/5${recovery.isRestDay ? ", rest day" : ""}` : "No recent recovery check-in.",
  ];
  return lines.join("\n");
}
