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
      recs.push({ id: "sleep", tone: "warn", title: "Poco sueño detectado", body: `Has registrado ${rec.sleepHours} h de sueño. Mantén hoy una intensidad moderada: baja la carga ~10 % o quita una serie por ejercicio.`, href: "/profile/recovery" });
    }
    if ((rec.soreness ?? 0) >= 4 || (rec.recovery ?? 5) <= 2) {
      recs.push({ id: "soreness", tone: "warn", title: "Recuperación baja", body: "Agujetas fuertes o poca sensación de recuperación. Hoy prioriza movilidad, cardio suave y sueño antes que entrenar pesado.", href: "/profile/recovery" });
    }
  } else {
    recs.push({ id: "checkin", tone: "info", title: "Registra tu recuperación de hoy", body: "Un control de sueño y energía de 20 segundos permite al SISTEMA adaptar tu entrenamiento.", href: "/profile/recovery" });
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
      recs.push({ id: "stale", tone: "info", title: "Grupos musculares poco entrenados", body: `${names}: sin entrenar desde hace más de una semana. Añade 6–10 series semanales para un desarrollo equilibrado.`, href: "/profile/muscles" });
    }
  }

  // Nutrition
  if (profile.proteinTarget) {
    const { totals } = getDayNutrition(userId, today);
    const remaining = profile.proteinTarget - totals.protein;
    if (remaining > 0 && totals.calories > 0) {
      recs.push({ id: "protein", tone: "info", title: `Te faltan ${Math.round(remaining)} g de proteína`, body: "Reparte el resto entre las comidas que te quedan: por ejemplo yogur griego, huevos, pollo o un batido de proteína.", href: "/nutrition" });
    } else if (remaining <= 0) {
      recs.push({ id: "protein-done", tone: "good", title: "Objetivo de proteína alcanzado", body: "Buen trabajo. Reclama la recompensa de la misión si aún no lo has hecho.", href: "/missions" });
    }
  }

  // Training frequency in the last 7 days vs. plan
  const weekAgo = addDays(today, -6);
  const sessions = db.select({ id: schema.workoutSessions.id }).from(schema.workoutSessions)
    .where(and(eq(schema.workoutSessions.userId, userId), eq(schema.workoutSessions.status, "completed"), gte(schema.workoutSessions.day, weekAgo))).all();
  const planned = profile.trainingDays.length;
  if (planned && sessions.length > planned + 1) {
    recs.push({ id: "overtraining", tone: "warn", title: "Entrenas por encima de tu plan", body: `${sessions.length} sesiones en 7 días frente a ${planned} planificadas. Respeta los días de descanso: el crecimiento ocurre durante la recuperación.` });
  }

  // Lowest attribute
  const attrs = getAttributes(userId).sort((a, b) => a.xp - b.xp);
  const low = attrs[0];
  if (low && attrs[attrs.length - 1].xp > 0) {
    const meta = ATTRIBUTE_META[low.key];
    recs.push({ id: "attr", tone: "info", title: `Desarrolla ${meta.short}: ${meta.name}`, body: `Tu atributo más bajo. Fuentes: ${meta.sources.slice(0, 2).join(", ").toLowerCase()}.`, href: "/profile/attributes" });
  }

  // Recent PR celebration
  const lastPr = db.select().from(schema.systemEvents)
    .where(and(eq(schema.systemEvents.userId, userId), eq(schema.systemEvents.type, "pr"))).orderBy(desc(schema.systemEvents.createdAt)).limit(1).get();
  if (lastPr && now - lastPr.createdAt.getTime() < 3 * 86400000) {
    recs.push({ id: "pr", tone: "good", title: lastPr.title, body: "La sobrecarga progresiva está funcionando. Sigue añadiendo pequeños incrementos de peso o repeticiones." });
  }

  return recs.slice(0, 5);
}
