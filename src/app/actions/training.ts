"use server";

import { and, asc, eq, isNull, or, desc } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireUser, requireUserId } from "@/lib/auth/session";
import { userToday, getActiveSession } from "@/lib/queries";
import { completeWorkoutSession } from "@/lib/game/workout";
import { applyGrants } from "@/lib/game/engine";
import { grantsForActivity, revokeActivity } from "@/lib/game/activities";
import { createRoutinesFromSplit } from "@/lib/training";
import { MUSCLES, EQUIPMENT } from "@/lib/game/constants";
import type { ActionResult } from "@/lib/game/types";

const idSchema = z.string().min(1).max(64);

function ownRoutine(userId: string, id: string) {
  return db.select().from(schema.routines).where(and(eq(schema.routines.id, id), eq(schema.routines.userId, userId))).get();
}
function ownSession(userId: string, id: string) {
  return db.select().from(schema.workoutSessions).where(and(eq(schema.workoutSessions.id, id), eq(schema.workoutSessions.userId, userId))).get();
}
function canUseExercise(userId: string, exerciseId: string) {
  return !!db.select({ id: schema.exercises.id }).from(schema.exercises)
    .where(and(eq(schema.exercises.id, exerciseId), or(isNull(schema.exercises.ownerId), eq(schema.exercises.ownerId, userId)))).get();
}

/* ───────────── Routines ───────────── */

const routineItem = z.object({
  exerciseId: idSchema,
  sets: z.number().int().min(1).max(10),
  repsMin: z.number().int().min(1).max(300),
  repsMax: z.number().int().min(1).max(300),
  weightKg: z.number().min(0).max(600).nullable(),
  restSec: z.number().int().min(0).max(600),
  notes: z.string().max(300).nullable().optional(),
});
const routineInput = z.object({
  name: z.string().trim().min(1, "Ponle un nombre a la rutina.").max(60),
  split: z.string().max(30),
  description: z.string().max(500).nullable(),
  scheduledDays: z.array(z.number().int().min(0).max(6)).max(7),
  items: z.array(routineItem).min(1, "Añade al menos un ejercicio.").max(20),
});
export type RoutineInput = z.infer<typeof routineInput>;

export async function saveRoutineAction(id: string | null, input: RoutineInput): Promise<ActionResult<string>> {
  const userId = await requireUserId();
  const parsed = routineInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;
  for (const it of d.items) {
    if (!canUseExercise(userId, it.exerciseId)) return { ok: false, error: "Ejercicio desconocido en la rutina." };
    if (it.repsMax < it.repsMin) it.repsMax = it.repsMin;
  }
  let routineId = id;
  db.transaction(() => {
    if (routineId) {
      if (!ownRoutine(userId, routineId)) throw new Error("Rutina no encontrada.");
      db.update(schema.routines).set({ name: d.name, split: d.split, description: d.description, scheduledDays: d.scheduledDays, updatedAt: new Date() }).where(eq(schema.routines.id, routineId)).run();
      db.delete(schema.routineExercises).where(eq(schema.routineExercises.routineId, routineId)).run();
    } else {
      routineId = db.insert(schema.routines).values({ userId, name: d.name, split: d.split, description: d.description, scheduledDays: d.scheduledDays, source: "custom" }).returning().get().id;
    }
    d.items.forEach((it, position) => db.insert(schema.routineExercises).values({ ...it, notes: it.notes ?? null, routineId: routineId!, position }).run());
  });
  return { ok: true, events: [{ type: "info", title: "Rutina guardada", body: d.name }], data: routineId! };
}

export async function deleteRoutineAction(id: string): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!ownRoutine(userId, id)) return { ok: false, error: "Rutina no encontrada." };
  db.delete(schema.routines).where(eq(schema.routines.id, id)).run();
  return { ok: true, events: [{ type: "info", title: "Rutina eliminada", body: "" }] };
}

export async function duplicateRoutineAction(id: string): Promise<ActionResult<string>> {
  const userId = await requireUserId();
  const r = ownRoutine(userId, id);
  if (!r) return { ok: false, error: "Rutina no encontrada." };
  const items = db.select().from(schema.routineExercises).where(eq(schema.routineExercises.routineId, id)).orderBy(asc(schema.routineExercises.position)).all();
  const copy = db.insert(schema.routines).values({ userId, name: `${r.name} (copy)`.slice(0, 60), split: r.split, description: r.description, source: "custom", scheduledDays: [] }).returning().get();
  for (const it of items) {
    const { id: _id, routineId: _r, ...rest } = it;
    db.insert(schema.routineExercises).values({ ...rest, routineId: copy.id }).run();
  }
  return { ok: true, events: [{ type: "info", title: "Rutina duplicada", body: copy.name }], data: copy.id };
}

export async function createFromTemplateAction(key: string): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const ids = createRoutinesFromSplit(user.id, key, user.profile.trainingDays.length ? user.profile.trainingDays : [1, 3, 5]);
    return { ok: true, events: [{ type: "info", title: "Plantilla añadida", body: `${ids.length} rutinas creadas y programadas en tus días de entrenamiento.` }] };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "No se pudo crear la plantilla." };
  }
}

/* ───────────── Workout sessions ───────────── */

export async function startWorkoutAction(routineId: string | null): Promise<ActionResult<string>> {
  const user = await requireUser();
  const existing = getActiveSession(user.id);
  if (existing) return { ok: true, events: [{ type: "info", title: "Retomando entrenamiento activo", body: existing.name }], data: existing.id };

  let name = "Entrenamiento libre";
  let plan: { exerciseId: string; sets: number; repsMin: number; repsMax: number; weightKg: number | null; restSec: number; notes?: string | null }[] = [];
  if (routineId) {
    const r = ownRoutine(user.id, routineId);
    if (!r) return { ok: false, error: "Rutina no encontrada." };
    name = r.name;
    plan = db.select().from(schema.routineExercises).where(eq(schema.routineExercises.routineId, routineId)).orderBy(asc(schema.routineExercises.position)).all()
      .map((i) => ({ exerciseId: i.exerciseId, sets: i.sets, repsMin: i.repsMin, repsMax: i.repsMax, weightKg: i.weightKg, restSec: i.restSec, notes: i.notes }));
  }
  const s = db.insert(schema.workoutSessions).values({ userId: user.id, routineId, name, startedAt: new Date(), day: userToday(user.profile), plan }).returning().get();
  return { ok: true, events: [{ type: "info", title: "Has entrado en la mazmorra", body: `${name}: suerte, cazador.` }], data: s.id };
}

const setInput = z.object({
  sessionId: idSchema,
  exerciseId: idSchema,
  setIndex: z.number().int().min(0).max(19),
  reps: z.number().int().min(0).max(300),
  weightKg: z.number().min(0).max(600),
  completed: z.boolean(),
});

export async function logSetAction(input: z.infer<typeof setInput>): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = setInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Valores de serie no válidos." };
  const d = parsed.data;
  const s = ownSession(userId, d.sessionId);
  if (!s || s.status !== "active") return { ok: false, error: "Este entrenamiento ya no está activo." };
  if (!s.plan.some((p) => p.exerciseId === d.exerciseId)) return { ok: false, error: "El ejercicio no forma parte de este entrenamiento." };
  if (d.completed && d.reps < 1) return { ok: false, error: "Introduce al menos 1 repetición para completar una serie." };
  db.insert(schema.setLogs)
    .values({ ...d, completedAt: d.completed ? new Date() : null })
    .onConflictDoUpdate({
      target: [schema.setLogs.sessionId, schema.setLogs.exerciseId, schema.setLogs.setIndex],
      set: { reps: d.reps, weightKg: d.weightKg, completed: d.completed, completedAt: d.completed ? new Date() : null },
    })
    .run();
  return { ok: true, events: [] };
}

export async function addExerciseToSessionAction(sessionId: string, exerciseId: string, replaceExerciseId?: string): Promise<ActionResult> {
  const userId = await requireUserId();
  const s = ownSession(userId, sessionId);
  if (!s || s.status !== "active") return { ok: false, error: "Entrenamiento no activo." };
  if (!canUseExercise(userId, exerciseId)) return { ok: false, error: "Ejercicio desconocido." };
  if (s.plan.some((p) => p.exerciseId === exerciseId)) return { ok: false, error: "Ese ejercicio ya está en este entrenamiento." };
  let plan = [...s.plan];
  if (replaceExerciseId) {
    const i = plan.findIndex((p) => p.exerciseId === replaceExerciseId);
    if (i < 0) return { ok: false, error: "No se encontró el ejercicio a sustituir." };
    plan[i] = { ...plan[i], exerciseId, weightKg: null, notes: null };
    db.delete(schema.setLogs).where(and(eq(schema.setLogs.sessionId, sessionId), eq(schema.setLogs.exerciseId, replaceExerciseId))).run();
  } else {
    plan = [...plan, { exerciseId, sets: 3, repsMin: 8, repsMax: 12, weightKg: null, restSec: 90 }];
  }
  db.update(schema.workoutSessions).set({ plan }).where(eq(schema.workoutSessions.id, sessionId)).run();
  return { ok: true, events: [] };
}

export async function updatePlanSetsAction(sessionId: string, exerciseId: string, sets: number): Promise<ActionResult> {
  const userId = await requireUserId();
  const s = ownSession(userId, sessionId);
  if (!s || s.status !== "active") return { ok: false, error: "Entrenamiento no activo." };
  const n = Math.max(1, Math.min(10, Math.round(sets)));
  const plan = s.plan.map((p) => (p.exerciseId === exerciseId ? { ...p, sets: n } : p));
  db.update(schema.workoutSessions).set({ plan }).where(eq(schema.workoutSessions.id, sessionId)).run();
  db.delete(schema.setLogs).where(and(eq(schema.setLogs.sessionId, sessionId), eq(schema.setLogs.exerciseId, exerciseId), eq(schema.setLogs.setIndex, n))).run();
  return { ok: true, events: [] };
}

export async function updatePlanRestAction(sessionId: string, exerciseId: string, restSec: number): Promise<ActionResult> {
  const userId = await requireUserId();
  const s = ownSession(userId, sessionId);
  if (!s || s.status !== "active") return { ok: false, error: "Entrenamiento no activo." };
  const r = Math.max(0, Math.min(600, Math.round(restSec / 5) * 5));
  const plan = s.plan.map((p) => (p.exerciseId === exerciseId ? { ...p, restSec: r } : p));
  db.update(schema.workoutSessions).set({ plan }).where(eq(schema.workoutSessions.id, sessionId)).run();
  return { ok: true, events: [] };
}

export async function removeExerciseFromSessionAction(sessionId: string, exerciseId: string): Promise<ActionResult> {
  const userId = await requireUserId();
  const s = ownSession(userId, sessionId);
  if (!s || s.status !== "active") return { ok: false, error: "Entrenamiento no activo." };
  if (!s.plan.some((p) => p.exerciseId === exerciseId)) return { ok: false, error: "El ejercicio no forma parte de este entrenamiento." };
  db.transaction(() => {
    db.update(schema.workoutSessions).set({ plan: s.plan.filter((p) => p.exerciseId !== exerciseId) }).where(eq(schema.workoutSessions.id, sessionId)).run();
    db.delete(schema.setLogs).where(and(eq(schema.setLogs.sessionId, sessionId), eq(schema.setLogs.exerciseId, exerciseId))).run();
  });
  return { ok: true, events: [{ type: "info", title: "Ejercicio eliminado", body: "Se han descartado sus series registradas." }] };
}

export async function moveSessionExerciseAction(sessionId: string, exerciseId: string, dir: -1 | 1): Promise<ActionResult> {
  const userId = await requireUserId();
  const s = ownSession(userId, sessionId);
  if (!s || s.status !== "active") return { ok: false, error: "Entrenamiento no activo." };
  const i = s.plan.findIndex((p) => p.exerciseId === exerciseId);
  const j = i + (dir < 0 ? -1 : 1);
  if (i < 0 || j < 0 || j >= s.plan.length) return { ok: true, events: [] };
  const plan = [...s.plan];
  [plan[i], plan[j]] = [plan[j], plan[i]];
  db.update(schema.workoutSessions).set({ plan }).where(eq(schema.workoutSessions.id, sessionId)).run();
  return { ok: true, events: [] };
}

export async function finishWorkoutAction(sessionId: string, perceivedEffort: number | null, notes: string | null): Promise<ActionResult<{ xp: number; warnings: string[] }>> {
  const user = await requireUser();
  const s = ownSession(user.id, sessionId);
  if (!s) return { ok: false, error: "Entrenamiento no encontrado." };
  const rpe = perceivedEffort != null ? Math.max(1, Math.min(10, Math.round(perceivedEffort))) : undefined;
  try {
    const res = completeWorkoutSession(user.id, sessionId, userToday(user.profile), user.profile.trainingDays, rpe, notes?.slice(0, 500) ?? undefined);
    const warnEvents = res.warnings.map((w) => ({ type: "info" as const, title: "Aviso del SISTEMA", body: w }));
    return { ok: true, events: [...res.events, ...warnEvents], data: { xp: res.xp, warnings: res.warnings } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "No se pudo terminar el entrenamiento." };
  }
}

export async function abandonWorkoutAction(sessionId: string): Promise<ActionResult> {
  const userId = await requireUserId();
  const s = ownSession(userId, sessionId);
  if (!s || s.status !== "active") return { ok: false, error: "Entrenamiento no activo." };
  db.update(schema.workoutSessions).set({ status: "abandoned", completedAt: new Date() }).where(eq(schema.workoutSessions.id, sessionId)).run();
  return { ok: true, events: [{ type: "info", title: "Entrenamiento descartado", body: "No se ha registrado XP." }] };
}

/* ───────────── Exercises ───────────── */

const customExercise = z.object({
  name: z.string().trim().min(2).max(60),
  category: z.enum(["strength", "cardio", "mobility"]),
  primary: z.array(z.enum(MUSCLES)).max(4),
  secondary: z.array(z.enum(MUSCLES)).max(6),
  equipment: z.enum(Object.keys(EQUIPMENT) as [string, ...string[]]),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  instructions: z.string().max(2000),
  videoUrl: z.string().max(300).nullable(),
});

function validVideoUrl(url: string | null) {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return undefined;
    return u.toString();
  } catch {
    return undefined;
  }
}

export async function createExerciseAction(input: z.infer<typeof customExercise>): Promise<ActionResult<string>> {
  const userId = await requireUserId();
  const parsed = customExercise.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.category === "strength" && d.primary.length === 0) return { ok: false, error: "Elige al menos un músculo principal." };
  const videoUrl = validVideoUrl(d.videoUrl);
  if (videoUrl === undefined) return { ok: false, error: "El enlace del vídeo debe ser una URL https:// válida." };
  const slug = `custom-${crypto.randomUUID().slice(0, 8)}`;
  const ex = db.insert(schema.exercises).values({
    slug, name: d.name, category: d.category, primaryMuscles: d.primary, secondaryMuscles: d.secondary, equipment: d.equipment, difficulty: d.difficulty,
    instructions: d.instructions.split("\n").map((s) => s.trim()).filter(Boolean), mistakes: [], alternatives: [], videoUrl, ownerId: userId,
    isBodyweight: d.equipment === "bodyweight",
  }).returning().get();
  return { ok: true, events: [{ type: "info", title: "Ejercicio creado", body: d.name }], data: ex.slug };
}

export async function setExerciseVideoAction(exerciseId: string, url: string | null): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!canUseExercise(userId, exerciseId)) return { ok: false, error: "Ejercicio desconocido." };
  const videoUrl = validVideoUrl(url?.trim() || null);
  if (videoUrl === undefined) return { ok: false, error: "El enlace del vídeo debe ser una URL https:// válida." };
  if (!videoUrl) db.delete(schema.exerciseMedia).where(and(eq(schema.exerciseMedia.userId, userId), eq(schema.exerciseMedia.exerciseId, exerciseId))).run();
  else db.insert(schema.exerciseMedia).values({ userId, exerciseId, videoUrl }).onConflictDoUpdate({ target: [schema.exerciseMedia.userId, schema.exerciseMedia.exerciseId], set: { videoUrl } }).run();
  return { ok: true, events: [{ type: "info", title: videoUrl ? "Vídeo enlazado" : "Vídeo eliminado", body: "" }] };
}

/* ───────────── Cardio / mobility / steps ───────────── */

const activityInput = z.object({
  type: z.enum(["cardio", "mobility", "steps"]),
  subtype: z.string().max(30).nullable(),
  durationMin: z.number().min(0).max(300),
  distanceKm: z.number().min(0).max(200).nullable(),
  steps: z.number().int().min(0).max(80000).nullable(),
});

export async function logActivityAction(input: z.infer<typeof activityInput>): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = activityInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.type !== "steps" && d.durationMin < 1) return { ok: false, error: "Introduce una duración." };
  if (d.type === "steps" && !d.steps) return { ok: false, error: "Introduce tus pasos." };
  const day = userToday(user.profile);
  const log = db.insert(schema.activityLogs).values({ userId: user.id, ...d, durationMin: d.type === "steps" ? 0 : d.durationMin, day }).returning().get();
  const stepsToday = d.type === "steps"
    ? db.select({ s: schema.activityLogs.steps }).from(schema.activityLogs).where(and(eq(schema.activityLogs.userId, user.id), eq(schema.activityLogs.type, "steps"), eq(schema.activityLogs.day, day))).all().reduce((a, r) => a + (r.s ?? 0), 0)
    : 0;
  const events = applyGrants(user.id, grantsForActivity(log, user.profile, stepsToday), day);
  return { ok: true, events: events.length ? events : [{ type: "info", title: "Actividad registrada", body: "Ya has alcanzado el límite diario de XP para esta actividad." }] };
}

export async function deleteActivityAction(id: string): Promise<ActionResult> {
  const user = await requireUser();
  const log = db.select().from(schema.activityLogs).where(and(eq(schema.activityLogs.id, id), eq(schema.activityLogs.userId, user.id))).get();
  if (!log) return { ok: false, error: "No encontrado." };
  db.delete(schema.activityLogs).where(eq(schema.activityLogs.id, id)).run();
  const events = revokeActivity(user.id, id, userToday(user.profile));
  return { ok: true, events };
}

/* ───────────── Helpers for client ───────────── */

export async function previousPerformanceAction(exerciseId: string): Promise<ActionResult<{ weightKg: number; reps: number }[]>> {
  const userId = await requireUserId();
  const last = db.select({ id: schema.workoutSessions.id }).from(schema.workoutSessions)
    .innerJoin(schema.setLogs, eq(schema.setLogs.sessionId, schema.workoutSessions.id))
    .where(and(eq(schema.workoutSessions.userId, userId), eq(schema.workoutSessions.status, "completed"), eq(schema.setLogs.exerciseId, exerciseId)))
    .orderBy(desc(schema.workoutSessions.startedAt)).limit(1).get();
  if (!last) return { ok: true, events: [], data: [] };
  const sets = db.select({ weightKg: schema.setLogs.weightKg, reps: schema.setLogs.reps }).from(schema.setLogs)
    .where(and(eq(schema.setLogs.sessionId, last.id), eq(schema.setLogs.exerciseId, exerciseId), eq(schema.setLogs.completed, true)))
    .orderBy(asc(schema.setLogs.setIndex)).all();
  return { ok: true, events: [], data: sets };
}
