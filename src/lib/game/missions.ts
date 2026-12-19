import "server-only";
import { and, eq, gte, lte, sql, inArray, desc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { addDays, weekKey, weekStart, weekday } from "@/lib/utils/date";
import { applyGrants, type Grant } from "./engine";
import type { AttributeKey } from "./constants";
import { RANKS } from "./levels";
import type { GameEvent } from "./types";

type Profile = typeof schema.profiles.$inferSelect;
type MissionRow = typeof schema.missions.$inferSelect;
export type MissionDef = {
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
 * THE QUEST SYSTEM
 *
 * Missions are generated from the hunter's schedule, goal, experience and rank. Rules:
 *  - Progress is always recomputed from logged data (never a self-reported checkbox).
 *  - Targets are moderate and safe. Nothing rewards training through pain, extra sessions,
 *    dehydration or under-eating: the calorie mission has a floor and rest days earn recovery XP.
 *  - A poor recovery check-in turns today's workout mission into "train light OR active recovery".
 *  - Rewards are fixed per period (unique ledger keys), so missions cannot be farmed.
 *  - Higher ranks earn a reward multiplier and unlock more weekly special challenges.
 */

/* ───────────────────────── Personalisation helpers ───────────────────────── */

/** Mission reward multiplier per hunter rank (E → NATIONAL). */
export const RANK_REWARD_MULT = [1, 1.1, 1.2, 1.35, 1.5, 1.65, 1.8, 2] as const;
/** Special challenges offered per week, by rank index. */
export function specialSlots(rankIndex: number): number {
  return rankIndex >= 4 ? 4 : rankIndex >= 2 ? 3 : 2;
}

export function rankIndexOf(rank: string | null | undefined): number {
  const i = RANKS.indexOf((rank ?? "E") as (typeof RANKS)[number]);
  return i < 0 ? 0 : i;
}

function scale(xp: number, rankIndex: number) {
  return Math.round((xp * RANK_REWARD_MULT[rankIndex]) / 5) * 5;
}

type Level = "beginner" | "intermediate" | "advanced";
const lvl = (p: Profile): Level => (p.experience === "beginner" || p.experience === "advanced" ? p.experience : "intermediate");
const byLevel = <T,>(p: Profile, v: Record<Level, T>): T => v[lvl(p)];

/** Safe calorie window for the CALORIES mission, or null when no sensible target exists. */
export function calorieWindow(p: Profile): { min: number; max: number } | null {
  const t = p.calorieTarget;
  if (!t || t < 1200) return null; // never build a mission around a very low target
  const [lo, hi] = p.goal === "fat_loss" ? [0.85, 1.05] : p.goal === "hypertrophy" ? [0.9, 1.1] : [0.88, 1.08];
  return { min: Math.max(1200, Math.round(t * lo)), max: Math.round(t * hi) };
}

const CALORIE_GOALS = new Set(["fat_loss", "recomposition", "hypertrophy"]);

/* ───────────────────────── Daily ───────────────────────── */

export function dailyMissionDefs(profile: Profile, day: string, rankIndex = 0): MissionDef[] {
  const isTrainingDay = profile.trainingDays.includes(weekday(day));
  const goal = profile.goal ?? "general";
  const s = (xp: number) => scale(xp, rankIndex);
  const defs: MissionDef[] = [];
  if (isTrainingDay) {
    defs.push({ code: "WORKOUT", title: "Completa tu entrenamiento", description: "Termina la sesión de entrenamiento programada para hoy.", category: "training", xpReward: s(100), attribute: "DISC", target: 1, unit: "entreno" });
  } else {
    defs.push({ code: "REST", title: "Protocolo de día de descanso", description: "Hoy toca descanso. Registra tu control de recuperación: descansar también es crecer.", category: "recovery", xpReward: s(60), attribute: "VIT", target: 1, unit: "registro" });
  }
  if (profile.proteinTarget) {
    const proteinXp = goal === "hypertrophy" || goal === "strength" || goal === "recomposition" ? 60 : 50;
    defs.push({ code: "PROTEIN", title: "Alcanza tu objetivo de proteína", description: `Registra al menos ${profile.proteinTarget} g de proteína hoy.`, category: "nutrition", xpReward: s(proteinXp), attribute: "DISC", target: profile.proteinTarget, unit: "g" });
  }
  const win = calorieWindow(profile);
  if (win && CALORIE_GOALS.has(goal)) {
    defs.push({
      code: "CALORIES",
      title: goal === "hypertrophy" ? "Alimenta tu crecimiento" : "Mantente en tu rango de calorías",
      description: `Registra al menos 2 comidas y queda entre ${win.min.toLocaleString("es-ES")} y ${win.max.toLocaleString("es-ES")} kcal. Comer por debajo del rango nunca cuenta.`,
      category: "nutrition", xpReward: s(40), attribute: "DISC", target: 1, unit: "día",
    });
  }
  const cardioMin = isTrainingDay ? byLevel(profile, { beginner: 10, intermediate: 15, advanced: 20 }) : byLevel(profile, { beginner: 15, intermediate: 20, advanced: 25 });
  const cardioXp = goal === "athletic" || goal === "fat_loss" ? 50 : 40;
  defs.push({ code: "CARDIO", title: `Haz ${cardioMin} minutos de cardio${isTrainingDay ? "" : " suave"}`, description: "Caminar, bici, remo o correr: todo cuenta.", category: "cardio", xpReward: s(cardioXp), attribute: "END", target: cardioMin, unit: "min" });
  defs.push({ code: "MOBILITY", title: "Completa tu rutina de movilidad", description: "Estiramientos, yoga o una secuencia de movilidad.", category: "mobility", xpReward: s(25), attribute: "AGI", target: 10, unit: "min" });
  defs.push({ code: "STEPS", title: "Alcanza tu objetivo diario de pasos", description: `Registra al menos ${profile.stepTarget.toLocaleString("es-ES")} pasos.`, category: "cardio", xpReward: s(30), attribute: "END", target: profile.stepTarget, unit: "pasos" });
  if (isTrainingDay) {
    defs.push({ code: "CHECKIN", title: "Registra sueño y recuperación", description: "Un control de 20 segundos ayuda al SISTEMA a adaptar tu entrenamiento.", category: "recovery", xpReward: s(20), attribute: "VIT", target: 1, unit: "registro" });
  }
  defs.push({ code: "DAILY_CLEAR", title: "Supera todas las misiones diarias", description: "Reclama todas las demás misiones de hoy para ganar el bonus diario.", category: "bonus", xpReward: s(50), attribute: "DISC", target: defs.length, unit: "reclamadas" });
  return defs;
}

/* ───────────────────────── Weekly ───────────────────────── */

export function weeklyMissionDefs(profile: Profile, rankIndex = 0): MissionDef[] {
  const s = (xp: number) => scale(xp, rankIndex);
  const planned = Math.max(2, Math.min(6, profile.trainingDays.length || 3));
  const cardio = byLevel(profile, { beginner: 60, intermediate: 90, advanced: 120 });
  const defs: MissionDef[] = [
    { code: "W_WORKOUTS", title: `Completa ${planned} entrenamientos`, description: "Cumple todas las sesiones de tu plan semanal; no hace falta más.", category: "consistency", xpReward: s(250), attribute: "DISC", target: planned, unit: "entrenos" },
  ];
  if (profile.proteinTarget) {
    defs.push({ code: "W_PROTEIN", title: "Objetivo de proteína 5 días", description: "Una ingesta de proteína constante favorece el crecimiento muscular y la recuperación.", category: "nutrition", xpReward: s(200), attribute: "DISC", target: 5, unit: "días" });
  }
  defs.push(
    { code: "W_CARDIO", title: `Acumula ${cardio} minutos de cardio`, description: "Repártelos a lo largo de la semana.", category: "cardio", xpReward: s(150), attribute: "END", target: cardio, unit: "min" },
    { code: "W_MOBILITY", title: "Acumula 60 minutos de movilidad", description: "Muévete bien para levantar bien.", category: "mobility", xpReward: s(100), attribute: "AGI", target: 60, unit: "min" },
    { code: "W_RECOVERY", title: "Registra la recuperación 5 días", description: "Los datos de sueño y recuperación desbloquean mejores recomendaciones.", category: "recovery", xpReward: s(100), attribute: "VIT", target: 5, unit: "días" },
  );
  defs.push({ code: "W_CLEAR", title: "Semana perfecta", description: "Reclama todas las demás misiones semanales antes de que se reinicie la semana.", category: "bonus", xpReward: s(150), attribute: "DISC", target: defs.length, unit: "reclamadas" });
  return defs;
}

/* ───────────────────────── Special challenges (weekly rotation) ───────────────────────── */

type SpecialDef = MissionDef & { weight: (goal: string) => number; minRank?: number; when?: (p: Profile) => boolean };

const w = (base: number, boosts: Record<string, number> = {}) => (goal: string) => boosts[goal] ?? base;

export function specialPool(profile: Profile, rankIndex = 0): SpecialDef[] {
  const s = (xp: number) => scale(xp, rankIndex);
  const longCardio = byLevel(profile, { beginner: 30, intermediate: 40, advanced: 45 });
  const pool: SpecialDef[] = [
    { code: "S_PR", title: "Desafío de fuerza: bate un récord personal", description: "Supera una marca anterior (1RM estimado o repeticiones) en cualquier ejercicio esta semana. Con buena técnica: nunca fuerces al máximo con dolor.", category: "strength", xpReward: s(150), attribute: "STR", target: 1, unit: "récord", weight: w(2, { strength: 4, hypertrophy: 3 }) },
    { code: "S_BALANCE", title: `Entrena ${byLevel(profile, { beginner: 6, intermediate: 8, advanced: 9 })} grupos musculares distintos`, description: "Desarrollo equilibrado durante la semana.", category: "strength", xpReward: s(150), attribute: "STR", target: byLevel(profile, { beginner: 6, intermediate: 8, advanced: 9 }), unit: "grupos", weight: w(2, { hypertrophy: 4, recomposition: 3 }) },
    { code: "S_LEGS", title: "Nunca te saltes el día de pierna", description: "Entrena cuádriceps, isquios o glúteos en 2 sesiones distintas esta semana.", category: "strength", xpReward: s(140), attribute: "STR", target: 2, unit: "sesiones", weight: w(2, { athletic: 3, hypertrophy: 3 }), when: (p) => p.trainingDays.length >= 2 },
    { code: "S_LONG_CARDIO", title: `Una sesión de cardio de ${longCardio} minutos`, description: "Una sola sesión continua a un ritmo que te permita mantener una conversación.", category: "cardio", xpReward: s(130), attribute: "END", target: longCardio, unit: "min", weight: w(2, { athletic: 4, fat_loss: 4, general: 3 }) },
    { code: "S_STEPS_DAYS", title: "Cumple tu objetivo de pasos 5 días", description: "El movimiento diario suma más que cualquier sesión aislada.", category: "cardio", xpReward: s(130), attribute: "END", target: 5, unit: "días", weight: w(2, { fat_loss: 4, general: 3 }) },
    { code: "S_MOBILITY_DAYS", title: "Movilidad 4 días distintos", description: "Al menos 10 minutos de estiramientos, yoga o movilidad cada día.", category: "mobility", xpReward: s(120), attribute: "AGI", target: 4, unit: "días", weight: w(2, { athletic: 3, general: 3 }) },
    { code: "S_SLEEP", title: "Duerme lo que te toca 4 noches", description: "Registra el sueño en tu control de recuperación. El músculo se construye mientras descansas.", category: "recovery", xpReward: s(130), attribute: "VIT", target: 4, unit: "noches", weight: w(3) },
    { code: "S_REST", title: "Respeta tu día de descanso", description: "Registra al menos un día de descanso planificado esta semana. Recuperar es parte de progresar.", category: "recovery", xpReward: s(90), attribute: "VIT", target: 1, unit: "día de descanso", weight: w(2, { strength: 3, hypertrophy: 3 }), when: (p) => p.trainingDays.length < 7 },
    { code: "S_MEALS", title: "Registra 3+ comidas 4 días", description: "Un registro preciso es la base de cualquier objetivo nutricional.", category: "nutrition", xpReward: s(120), attribute: "DISC", target: 4, unit: "días", weight: w(2, { fat_loss: 4, recomposition: 4 }) },
    { code: "S_FIBER", title: "Llega a 25 g de fibra 3 días", description: "Verduras, fruta, legumbres y cereales integrales.", category: "nutrition", xpReward: s(110), attribute: "VIT", target: 3, unit: "días", weight: w(1, { fat_loss: 3, general: 2 }) },
    { code: "S_PR2", title: "Desafío de élite: dos récords personales", description: "Bate récords en dos ejercicios esta semana. Progresa con control: nada de arrancar repeticiones con dolor.", category: "strength", xpReward: s(220), attribute: "STR", target: 2, unit: "récords", weight: w(2, { strength: 4 }), minRank: 3 },
    { code: "S_RECOVERY_MASTER", title: "Desafío de élite: recuperación 6 días", description: "Seis controles de recuperación esta semana. Los cazadores de élite gestionan la fatiga, no solo el esfuerzo.", category: "recovery", xpReward: s(200), attribute: "VIT", target: 6, unit: "días", weight: w(2), minRank: 4 },
  ];
  return pool.filter((d) => (d.minRank ?? 0) <= rankIndex && (!d.when || d.when(profile)));
}

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic, goal-weighted weekly rotation: same hunter + same week → same challenges. */
export function specialMissionDefs(profile: Profile, wk: string, rankIndex = 0): MissionDef[] {
  const goal = profile.goal ?? "general";
  const pool = specialPool(profile, rankIndex);
  const rand = rng(hash(`${profile.userId}:${wk}`));
  const picked: MissionDef[] = [];
  const slots = Math.min(specialSlots(rankIndex), pool.length);
  // Elite challenges are guaranteed a slot once unlocked.
  const elite = pool.filter((d) => d.minRank);
  if (elite.length) {
    const e = elite[Math.floor(rand() * elite.length)];
    picked.push(e);
    pool.splice(pool.indexOf(e), 1);
  }
  while (picked.length < slots && pool.length) {
    const total = pool.reduce((a, d) => a + d.weight(goal), 0);
    let r = rand() * total;
    let idx = 0;
    for (; idx < pool.length - 1; idx++) {
      r -= pool[idx].weight(goal);
      if (r <= 0) break;
    }
    picked.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return picked.map(({ code, title, description, category, xpReward, attribute, target, unit }) => ({ code, title, description, category, xpReward, attribute, target, unit }));
}

/* ───────────────────────── Generation ───────────────────────── */

function hunterRankIndex(userId: string) {
  return rankIndexOf(db.select({ rank: schema.hunterStats.rank }).from(schema.hunterStats).where(eq(schema.hunterStats.userId, userId)).get()?.rank);
}

export function ensureMissions(profile: Profile, day: string) {
  const wk = weekKey(day);
  const ri = hunterRankIndex(profile.userId);
  const rows = [
    ...dailyMissionDefs(profile, day, ri).map((d) => ({ ...d, period: "daily", periodKey: day })),
    ...weeklyMissionDefs(profile, ri).map((d) => ({ ...d, period: "weekly", periodKey: wk })),
  ];
  // Specials are drawn once per week; a rank-up mid-week takes effect next week.
  const hasSpecials = db.select({ id: schema.missions.id }).from(schema.missions)
    .where(and(eq(schema.missions.userId, profile.userId), eq(schema.missions.period, "special"), eq(schema.missions.periodKey, wk))).get();
  if (!hasSpecials) rows.push(...specialMissionDefs(profile, wk, ri).map((d) => ({ ...d, period: "special", periodKey: wk })));
  for (const r of rows) {
    db.insert(schema.missions).values({ userId: profile.userId, ...r }).onConflictDoNothing().run();
  }
}

/* ───────────────────────── Progress (from logged data) ───────────────────────── */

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

function dayNutrition(userId: string, day: string) {
  const r = db.select({
    kcal: sql<number>`coalesce(sum(${schema.nutritionEntries.calories}),0)`,
    fiber: sql<number>`coalesce(sum(${schema.nutritionEntries.fiber}),0)`,
    meals: sql<number>`count(distinct ${schema.nutritionEntries.mealType})`,
  }).from(schema.nutritionEntries).where(and(eq(schema.nutritionEntries.userId, userId), eq(schema.nutritionEntries.day, day))).get();
  return { kcal: sumOr0(r?.kcal), fiber: sumOr0(r?.fiber), meals: sumOr0(r?.meals) };
}

function daySteps(userId: string, day: string) {
  return sumOr0(
    db.select({ s: sql<number>`coalesce(sum(${schema.activityLogs.steps}),0)` }).from(schema.activityLogs)
      .where(and(eq(schema.activityLogs.userId, userId), eq(schema.activityLogs.type, "steps"), eq(schema.activityLogs.day, day))).get()?.s,
  );
}

function recoveryLogs(userId: string, from: string, to: string) {
  return db.select().from(schema.recoveryLogs)
    .where(and(eq(schema.recoveryLogs.userId, userId), gte(schema.recoveryLogs.day, from), lte(schema.recoveryLogs.day, to))).all();
}

function countDays(from: string, pred: (day: string) => boolean) {
  let c = 0;
  for (let i = 0; i < 7; i++) if (pred(addDays(from, i))) c++;
  return c;
}

/**
 * Recovery alert: today's check-in (or yesterday's, if today has none yet) reports high soreness,
 * low energy, poor perceived recovery or very short sleep.
 */
export function recoveryAlert(profile: Profile, day: string): string | null {
  const logs = recoveryLogs(profile.userId, addDays(day, -1), day);
  const log = logs.find((l) => l.day === day) ?? logs.find((l) => l.day === addDays(day, -1));
  if (!log) return null;
  if ((log.soreness ?? 0) >= 4) return "agujetas fuertes";
  if (log.recovery != null && log.recovery <= 2) return "poca sensación de recuperación";
  if (log.energy != null && log.energy <= 2) return "poca energía";
  if (log.sleepHours != null && log.sleepHours < profile.sleepTargetHours - 2) return "poco sueño";
  return null;
}

const ACTIVE_RECOVERY_MIN = 20;

function prCount(userId: string, monday: string, sunday: string) {
  return sumOr0(
    db.select({ c: sql<number>`count(*)` }).from(schema.systemEvents)
      .where(and(eq(schema.systemEvents.userId, userId), eq(schema.systemEvents.type, "pr"),
        gte(schema.systemEvents.createdAt, new Date(`${monday}T00:00:00Z`)), lte(schema.systemEvents.createdAt, new Date(`${sunday}T23:59:59Z`))))
      .get()?.c,
  );
}

function sessionsWithMuscles(userId: string, from: string, to: string) {
  const sessions = db.select({ id: schema.workoutSessions.id }).from(schema.workoutSessions)
    .where(and(eq(schema.workoutSessions.userId, userId), eq(schema.workoutSessions.status, "completed"), gte(schema.workoutSessions.day, from), lte(schema.workoutSessions.day, to))).all();
  if (!sessions.length) return [] as Set<string>[];
  const rows = db.selectDistinct({ sessionId: schema.setLogs.sessionId, exerciseId: schema.setLogs.exerciseId }).from(schema.setLogs)
    .where(and(inArray(schema.setLogs.sessionId, sessions.map((s) => s.id)), eq(schema.setLogs.completed, true))).all();
  if (!rows.length) return [];
  const exs = db.select({ id: schema.exercises.id, p: schema.exercises.primaryMuscles }).from(schema.exercises)
    .where(inArray(schema.exercises.id, [...new Set(rows.map((r) => r.exerciseId))])).all();
  const muscles = new Map(exs.map((e) => [e.id, e.p]));
  const bySession = new Map<string, Set<string>>();
  for (const r of rows) {
    const set = bySession.get(r.sessionId) ?? new Set<string>();
    for (const m of muscles.get(r.exerciseId) ?? []) set.add(m);
    bySession.set(r.sessionId, set);
  }
  return [...bySession.values()];
}

const LEG_MUSCLES = ["quads", "hamstrings", "glutes"];

function claimedCount(userId: string, period: string, periodKey: string, codes: string[]) {
  if (!codes.length) return 0;
  return sumOr0(
    db.select({ c: sql<number>`count(*)` }).from(schema.missions)
      .where(and(eq(schema.missions.userId, userId), eq(schema.missions.period, period), eq(schema.missions.periodKey, periodKey), eq(schema.missions.status, "claimed"), inArray(schema.missions.code, codes)))
      .get()?.c,
  );
}

/** Codes a clear bonus depends on: the period's other visible missions. */
function clearDependencies(profile: Profile, m: MissionRow): string[] {
  const rows = db.select().from(schema.missions)
    .where(and(eq(schema.missions.userId, profile.userId), eq(schema.missions.period, m.period), eq(schema.missions.periodKey, m.periodKey))).all();
  return visibleRows(profile, rows).filter((r) => r.code !== m.code).map((r) => r.code);
}

/**
 * Only show missions that match the hunter's *current* plan (e.g. a schedule change mid-day must
 * not leave both WORKOUT and REST active). Claimed missions always stay visible.
 */
function visibleRows(profile: Profile, rows: MissionRow[]): MissionRow[] {
  const daily = new Map<string, Set<string>>();
  const weekly = new Set(weeklyMissionDefs(profile).map((d) => d.code));
  return rows.filter((r) => {
    if (r.status === "claimed" || r.period === "special") return true;
    if (r.period === "weekly") return weekly.has(r.code);
    if (!daily.has(r.periodKey)) daily.set(r.periodKey, new Set(dailyMissionDefs(profile, r.periodKey).map((d) => d.code)));
    return daily.get(r.periodKey)!.has(r.code);
  });
}

export type MissionStatus = { progress: number; target: number; detail?: string; title?: string; description?: string; alert?: string };

/** Progress is always recomputed from logged data. */
export function missionStatus(profile: Profile, m: MissionRow): MissionStatus {
  const userId = profile.userId;
  const base = { target: m.target };
  if (m.code === "DAILY_CLEAR" || m.code === "W_CLEAR") {
    const deps = clearDependencies(profile, m);
    return { progress: claimedCount(userId, m.period, m.periodKey, deps), target: Math.max(1, deps.length) };
  }
  if (m.period === "daily") {
    const d = m.periodKey;
    switch (m.code) {
      case "WORKOUT": {
        const done = completedWorkouts(userId, d, d);
        const alert = recoveryAlert(profile, d);
        if (!alert) return { ...base, progress: done };
        const active = activityMinutes(userId, "mobility", d, d) + activityMinutes(userId, "cardio", d, d);
        return {
          ...base,
          progress: done >= 1 || active >= ACTIVE_RECOVERY_MIN ? 1 : 0,
          alert,
          title: "Alerta de recuperación: entrena suave o haz recuperación activa",
          description: `Tu control indica ${alert}. Cuenta una sesión más ligera, y también ${ACTIVE_RECOVERY_MIN} min de movilidad o cardio suave (${Math.round(active)} registrados). Nunca entrenes con dolor.`,
        };
      }
      case "REST": case "CHECKIN": return { ...base, progress: recoveryLogs(userId, d, d).length };
      case "PROTEIN": return { ...base, progress: Math.round(dayProtein(userId, d)) };
      case "CALORIES": {
        const win = calorieWindow(profile);
        const n = dayNutrition(userId, d);
        if (!win) return { ...base, progress: 0 };
        const ok = n.meals >= 2 && n.kcal >= win.min && n.kcal <= win.max;
        return { ...base, progress: ok ? 1 : 0, detail: `${Math.round(n.kcal).toLocaleString("es-ES")} kcal · rango ${win.min.toLocaleString("es-ES")}–${win.max.toLocaleString("es-ES")}` };
      }
      case "CARDIO": return { ...base, progress: Math.round(activityMinutes(userId, "cardio", d, d)) };
      case "MOBILITY": return { ...base, progress: Math.round(activityMinutes(userId, "mobility", d, d)) };
      case "STEPS": return { ...base, progress: daySteps(userId, d) };
    }
    return { ...base, progress: 0 };
  }
  // weekly / special: periodKey is an ISO week
  const monday = weekStartFromKey(m.periodKey);
  const sunday = addDays(monday, 6);
  switch (m.code) {
    case "W_WORKOUTS": return { ...base, progress: completedWorkouts(userId, monday, sunday) };
    case "W_CARDIO": return { ...base, progress: Math.round(activityMinutes(userId, "cardio", monday, sunday)) };
    case "W_MOBILITY": return { ...base, progress: Math.round(activityMinutes(userId, "mobility", monday, sunday)) };
    case "W_RECOVERY": case "S_RECOVERY_MASTER": return { ...base, progress: recoveryLogs(userId, monday, sunday).length };
    case "W_PROTEIN": {
      const t = profile.proteinTarget;
      return { ...base, progress: t ? countDays(monday, (day) => dayProtein(userId, day) >= t) : 0 };
    }
    case "S_PR": case "S_PR2": return { ...base, progress: prCount(userId, monday, sunday) };
    case "S_BALANCE": return { ...base, progress: new Set(sessionsWithMuscles(userId, monday, sunday).flatMap((s) => [...s])).size };
    case "S_LEGS": return { ...base, progress: sessionsWithMuscles(userId, monday, sunday).filter((s) => LEG_MUSCLES.some((mm) => s.has(mm))).length };
    case "S_LONG_CARDIO": {
      const r = db.select({ m: sql<number>`coalesce(max(${schema.activityLogs.durationMin}),0)` }).from(schema.activityLogs)
        .where(and(eq(schema.activityLogs.userId, userId), eq(schema.activityLogs.type, "cardio"), gte(schema.activityLogs.day, monday), lte(schema.activityLogs.day, sunday))).get();
      return { ...base, progress: Math.round(sumOr0(r?.m)) };
    }
    case "S_STEPS_DAYS": return { ...base, progress: countDays(monday, (day) => daySteps(userId, day) >= profile.stepTarget) };
    case "S_MOBILITY_DAYS": return { ...base, progress: countDays(monday, (day) => activityMinutes(userId, "mobility", day, day) >= 10) };
    case "S_SLEEP": {
      const t = profile.sleepTargetHours;
      return { ...base, progress: recoveryLogs(userId, monday, sunday).filter((l) => l.sleepHours != null && l.sleepHours >= t - 1 && l.sleepHours <= t + 2).length };
    }
    case "S_REST": return { ...base, progress: recoveryLogs(userId, monday, sunday).filter((l) => l.isRestDay).length };
    case "S_MEALS": return { ...base, progress: countDays(monday, (day) => dayNutrition(userId, day).meals >= 3) };
    case "S_FIBER": return { ...base, progress: countDays(monday, (day) => dayNutrition(userId, day).fiber >= 25) };
  }
  return { ...base, progress: 0 };
}

/** Back-compat helper: numeric progress only. */
export function missionProgress(profile: Profile, m: MissionRow): number {
  return missionStatus(profile, m).progress;
}

export function weekStartFromKey(key: string): string {
  // key like 2026-W51 → Monday of that ISO week
  const [y, wn] = key.split("-W").map(Number);
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const mondayW1 = new Date(jan4);
  mondayW1.setUTCDate(jan4.getUTCDate() - jan4Day + 1);
  mondayW1.setUTCDate(mondayW1.getUTCDate() + (wn - 1) * 7);
  return weekStart(mondayW1.toISOString().slice(0, 10));
}

/* ───────────────────────── Listing & claiming ───────────────────────── */

export type MissionView = MissionRow & { progress: number; complete: boolean; detail?: string; alert?: string };

const PERIOD_ORDER: Record<string, number> = { daily: 0, weekly: 1, special: 2 };
const isClear = (code: string) => code === "DAILY_CLEAR" || code === "W_CLEAR";

export function listMissions(profile: Profile, day: string): MissionView[] {
  ensureMissions(profile, day);
  const wk = weekKey(day);
  const ri = hunterRankIndex(profile.userId);
  const current = [...dailyMissionDefs(profile, day, ri), ...weeklyMissionDefs(profile, ri)];
  const order = new Map(current.map((d, i) => [d.code, i]));
  // Show today's wording (e.g. after a language update) for rows generated earlier; rewards stay as stored.
  const text = new Map([...current, ...specialPool(profile, ri)].map((d) => [d.code, d]));
  const rows = visibleRows(profile, db.select().from(schema.missions)
    .where(and(eq(schema.missions.userId, profile.userId), inArray(schema.missions.periodKey, [day, wk]))).all());
  return rows
    .map((m) => {
      const t = text.get(m.code);
      const tm = t ? { ...m, title: t.title, description: t.description, unit: t.unit } : m;
      if (m.status === "claimed") return { ...tm, progress: m.target, complete: true };
      const s = missionStatus(profile, m);
      return { ...tm, title: s.title ?? tm.title, description: s.description ?? tm.description, target: s.target, progress: s.progress, complete: s.progress >= s.target, detail: s.detail, alert: s.alert };
    })
    .sort((a, b) =>
      (PERIOD_ORDER[a.period] - PERIOD_ORDER[b.period]) ||
      (Number(isClear(a.code)) - Number(isClear(b.code))) ||
      ((order.get(a.code) ?? 99) - (order.get(b.code) ?? 99)));
}

export function claimMission(profile: Profile, missionId: string, today: string): { ok: true; events: GameEvent[] } | { ok: false; error: string } {
  const m = db.select().from(schema.missions).where(and(eq(schema.missions.id, missionId), eq(schema.missions.userId, profile.userId))).get();
  if (!m) return { ok: false, error: "Misión no encontrada." };
  if (m.status === "claimed") return { ok: false, error: "Recompensa ya reclamada." };
  // Daily missions can only be claimed on their own day; weekly within their week.
  if (m.period === "daily" && m.periodKey !== today) return { ok: false, error: "Esta misión ha caducado." };
  if (m.period !== "daily" && m.periodKey !== weekKey(today)) return { ok: false, error: "Esta misión ha caducado." };
  const s = missionStatus(profile, m);
  if (s.progress < s.target) return { ok: false, error: "Aún no cumples los requisitos de la misión." };

  const upd = db.update(schema.missions).set({ status: "claimed", claimedAt: new Date(), target: s.target })
    .where(and(eq(schema.missions.id, m.id), eq(schema.missions.status, "active"))).run();
  if (upd.changes === 0) return { ok: false, error: "Recompensa ya reclamada." };

  const title = s.title ?? m.title;
  const grants: Grant[] = [
    { target: "HUNTER", amount: m.xpReward, source: "mission", sourceKey: `mission:${m.id}`, description: `Misión: ${title}`, day: today },
  ];
  if (m.attribute) {
    grants.push({ target: m.attribute as AttributeKey, amount: Math.round(m.xpReward / 2), source: "mission", sourceKey: `mission:${m.id}`, description: title, day: today });
  }
  if (m.attribute !== "DISC") {
    grants.push({ target: "DISC", amount: 5, source: "mission", sourceKey: `mission:${m.id}:disc`, description: "Disciplina de misión", day: today });
  }
  db.insert(schema.systemEvents).values({ userId: profile.userId, type: "mission", title: `Misión completada: ${title}`, body: `+${m.xpReward} XP`, meta: { code: m.code, period: m.period } }).run();
  const events = applyGrants(profile.userId, grants, today);
  return { ok: true, events: [{ type: "mission", title, xp: m.xpReward }, ...events] };
}

/** Claims every completed, unclaimed mission — clear bonuses last so they can complete too. */
export function claimAllMissions(profile: Profile, today: string): { ok: true; events: GameEvent[]; claimed: number } | { ok: false; error: string } {
  const events: GameEvent[] = [];
  let claimed = 0;
  for (let pass = 0; pass < 2; pass++) {
    const ready = listMissions(profile, today).filter((m) => m.status !== "claimed" && m.complete && isClear(m.code) === (pass === 1));
    for (const m of ready) {
      const r = claimMission(profile, m.id, today);
      if (r.ok) {
        claimed++;
        events.push(...r.events);
      }
    }
  }
  if (!claimed) return { ok: false, error: "Aún no hay recompensas de misión listas." };
  // Collapse the per-mission XP toasts into one summary so the screen isn't flooded.
  const xp = events.filter((e) => e.type === "mission").reduce((a, e) => a + (e.type === "mission" ? e.xp : 0), 0);
  const rest = events.filter((e) => e.type !== "mission" && e.type !== "xp" && e.type !== "attr_xp");
  return { ok: true, claimed, events: [{ type: "mission", title: `${claimed} misi${claimed > 1 ? "ones reclamadas" : "ón reclamada"}`, xp }, ...rest] };
}

/* ───────────────────────── Hunter's record ───────────────────────── */

export type MissionRecord = {
  claimed: number;
  perfectDays: number;
  perfectWeeks: number;
  specials: number;
  perfectDayStreak: number;
  byCategory: Record<string, number>;
};

export function missionRecord(userId: string, today: string): MissionRecord {
  const rows = db.select({ code: schema.missions.code, period: schema.missions.period, category: schema.missions.category, periodKey: schema.missions.periodKey })
    .from(schema.missions).where(and(eq(schema.missions.userId, userId), eq(schema.missions.status, "claimed"))).orderBy(desc(schema.missions.periodKey)).all();
  const clearDays = new Set(rows.filter((r) => r.code === "DAILY_CLEAR").map((r) => r.periodKey));
  let streak = 0;
  let cursor = clearDays.has(today) ? today : addDays(today, -1);
  while (clearDays.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  const byCategory: Record<string, number> = {};
  for (const r of rows) if (r.category !== "bonus") byCategory[r.category] = (byCategory[r.category] ?? 0) + 1;
  return {
    claimed: rows.length,
    perfectDays: clearDays.size,
    perfectWeeks: rows.filter((r) => r.code === "W_CLEAR").length,
    specials: rows.filter((r) => r.period === "special").length,
    perfectDayStreak: streak,
    byCategory,
  };
}
