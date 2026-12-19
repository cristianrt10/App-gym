import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { applyGrants, type Grant } from "./engine";
import type { GameEvent } from "./types";
import { ACTIVITY_SUBTYPE_LABEL } from "./constants";

const sub = (s: string | null) => (s ? ACTIVITY_SUBTYPE_LABEL[s] ?? s : null);

type Profile = typeof schema.profiles.$inferSelect;

/** Cardio & mobility XP. Per-day caps stop "log 10 hours of walking" farming. */
export function grantsForActivity(log: typeof schema.activityLogs.$inferSelect, profile: Profile, daySteps: number): Grant[] {
  const g: Grant[] = [];
  const key = `activity:${log.id}`;
  if (log.type === "cardio" && log.durationMin >= 5) {
    g.push({ target: "END", amount: log.durationMin, source: "cardio", sourceKey: key, description: `Cardio: ${sub(log.subtype) ?? "sesión"}`, day: log.day, dailyCap: 90 });
    if (log.durationMin >= 10) {
      g.push({ target: "HUNTER", amount: log.durationMin, source: "cardio", sourceKey: key, description: `Cardio: ${Math.round(log.durationMin)} min ${sub(log.subtype)?.toLowerCase() ?? ""}`.trim(), day: log.day, dailyCap: 60 });
    }
  }
  if (log.type === "mobility" && log.durationMin >= 5) {
    g.push({ target: "AGI", amount: log.durationMin * 1.5, source: "mobility", sourceKey: key, description: `Movilidad: ${sub(log.subtype) ?? "sesión"}`, day: log.day, dailyCap: 60 });
    g.push({ target: "HUNTER", amount: log.durationMin, source: "mobility", sourceKey: key, description: `Movilidad: ${Math.round(log.durationMin)} min`, day: log.day, dailyCap: 30 });
  }
  if (log.type === "steps" && daySteps >= profile.stepTarget) {
    g.push({ target: "END", amount: 20, source: "steps", sourceKey: `steps:${log.day}`, description: "Objetivo de pasos alcanzado", day: log.day });
  }
  return g;
}

/** Deleting a log writes compensating negative entries so XP can't be farmed by delete/re-add. */
export function revokeActivity(userId: string, logId: string, today: string): GameEvent[] {
  const rows = db.select().from(schema.xpTransactions)
    .where(and(eq(schema.xpTransactions.userId, userId), eq(schema.xpTransactions.sourceKey, `activity:${logId}`))).all();
  const grants: Grant[] = rows.map((r) => ({
    target: r.target as Grant["target"],
    amount: -r.amount,
    source: r.source,
    sourceKey: `activity:${logId}:revoked`,
    description: `Eliminado: ${r.description}`,
    day: r.day,
  }));
  return grants.length ? applyGrants(userId, grants, today) : [];
}

export function grantsForRecovery(log: typeof schema.recoveryLogs.$inferSelect, profile: Profile): Grant[] {
  const g: Grant[] = [
    { target: "VIT", amount: 15, source: "recovery", sourceKey: `recovery:${log.day}`, description: "Control de recuperación", day: log.day },
    { target: "HUNTER", amount: 15, source: "recovery", sourceKey: `recovery:${log.day}`, description: "Control de recuperación", day: log.day },
  ];
  if (log.sleepHours != null) {
    const t = profile.sleepTargetHours;
    if (log.sleepHours >= t - 1 && log.sleepHours <= t + 2) {
      g.push({ target: "VIT", amount: 20, source: "recovery", sourceKey: `sleep:${log.day}`, description: "Sueño dentro del rango objetivo", day: log.day });
      g.push({ target: "HUNTER", amount: 20, source: "recovery", sourceKey: `sleep:${log.day}`, description: "Sueño de calidad", day: log.day });
    }
  }
  if (log.isRestDay) {
    g.push({ target: "VIT", amount: 15, source: "recovery", sourceKey: `restday:${log.day}`, description: "Día de descanso planificado", day: log.day });
  }
  return g;
}

export function grantsForMeal(day: string, mealType: string): Grant[] {
  return [{ target: "DISC", amount: 3, source: "nutrition", sourceKey: `meal:${day}:${mealType}`, description: `Logged ${mealType}`, day, dailyCap: 12 }];
}
