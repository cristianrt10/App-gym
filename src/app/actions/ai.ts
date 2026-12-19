"use server";

import { and, asc, eq } from "drizzle-orm";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { AI_MODEL, FALLBACK_PARAMS, SAFETY_RULES, aiErrorMessage, getAI } from "@/lib/ai/client";
import { buildUserContext, profileSummary } from "@/lib/ai/context";
import { PlanSchema, AdaptSchema, type AIAdapt } from "@/lib/ai/schemas";
import { visibleExercises, exerciseIdsBySlug } from "@/lib/training";
import { getActiveSession, userToday, getRecovery } from "@/lib/queries";
import { DAY_NAMES } from "@/lib/game/constants";
import type { ActionResult } from "@/lib/game/types";

function libraryList(userId: string) {
  return visibleExercises(userId)
    .filter((e) => !e.ownerId)
    .map((e) => `${e.slug} | ${e.name} | ${e.category} | primary: ${e.primaryMuscles.join("/") || "-"} | equipment: ${e.equipment} | ${e.difficulty}`)
    .join("\n");
}

/* ───────────── Plan generation ───────────── */

const planOptions = z.object({
  focus: z.string().max(400).nullable(),
  weeks: z.number().int().min(4).max(16),
});

export async function generatePlanAction(opts: z.infer<typeof planOptions>): Promise<ActionResult<{ routineIds: string[]; overview: string }>> {
  const user = await requireUser();
  const parsed = planOptions.safeParse(opts);
  if (!parsed.success) return { ok: false, error: "Opciones no válidas." };
  const p = user.profile;
  if (!p.trainingDays.length) return { ok: false, error: "Primero configura tus días de entrenamiento en Ajustes." };
  try {
    const ai = getAI();
    const res = await ai.beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 16000,
      ...FALLBACK_PARAMS,
      output_config: { effort: "high", format: betaZodOutputFormat(PlanSchema) },
      system: `You are SYSTEM AI, an evidence-based strength & conditioning coach inside a fitness RPG app. Design safe, effective weekly training plans.\n${SAFETY_RULES}\nRules for plans:\n- Use ONLY exercise slugs from the provided library, and only exercises whose equipment the user has (bodyweight is always available).\n- Create exactly one day per training weekday the user listed, and set each day's weekday to one of those days.\n- Fit each session in the user's session length (assume ~2.5 min per working set incl. rest).\n- Match volume to experience: beginners ~8-12 weekly sets per muscle, intermediates ~10-16, advanced ~12-20.\n- Exclude or substitute anything that loads the user's injured areas.`,
      messages: [{
        role: "user",
        content: `## User\n${profileSummary(p)}\nTraining weekdays (numbers): ${p.trainingDays.join(", ")} = ${p.trainingDays.map((d) => DAY_NAMES[d]).join(", ")}\nProgram length: ${parsed.data.weeks} weeks\nExtra requests: ${parsed.data.focus || "none"}\n\n## Exercise library (slug | name | category | muscles | equipment | difficulty)\n${libraryList(user.id)}\n\nDesign the weekly plan.`,
      }],
    });
    if (res.stop_reason === "refusal") return { ok: false, error: "SYSTEM AI ha rechazado esta petición. Prueba a reformular tus peticiones extra." };
    const plan = res.parsed_output;
    if (!plan) return { ok: false, error: "SYSTEM AI ha devuelto un plan ilegible. Inténtalo de nuevo." };

    const ids = exerciseIdsBySlug(plan.days.flatMap((d) => d.exercises.map((e) => e.slug)));
    const routineIds: string[] = [];
    db.transaction(() => {
      for (const day of plan.days) {
        const valid = day.exercises.filter((e) => ids.has(e.slug));
        if (!valid.length) continue;
        const why = valid.map((e) => `• ${e.slug.replace(/-/g, " ")}: ${e.why}`).join("\n");
        const r = db.insert(schema.routines).values({
          userId: user.id, name: day.name.slice(0, 60), split: plan.split, source: "ai",
          description: `${plan.planName} — ${day.focus}`.slice(0, 500),
          aiRationale: `${plan.overview}\n\nProgresión: ${plan.progression}\n\nSeguridad: ${plan.safetyNotes}\n\nSelección de ejercicios:\n${why}`.slice(0, 4000),
          scheduledDays: p.trainingDays.includes(day.weekday) ? [day.weekday] : [],
        }).returning().get();
        valid.forEach((e, position) => db.insert(schema.routineExercises).values({
          routineId: r.id, exerciseId: ids.get(e.slug)!, position,
          sets: clamp(e.sets, 1, 10), repsMin: clamp(e.repsMin, 1, 100), repsMax: clamp(Math.max(e.repsMin, e.repsMax), 1, 100), restSec: clamp(e.restSec, 0, 600), notes: e.why.slice(0, 300),
        }).run());
        routineIds.push(r.id);
      }
    });
    if (!routineIds.length) return { ok: false, error: "El plan de SYSTEM AI no coincide con la biblioteca de ejercicios. Inténtalo de nuevo." };
    return { ok: true, events: [{ type: "info", title: "Plan de entrenamiento generado", body: `${plan.planName}: ${routineIds.length} rutinas añadidas.` }], data: { routineIds, overview: plan.overview } };
  } catch (e) {
    return { ok: false, error: aiErrorMessage(e) };
  }
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(n)));

/* ───────────── Adapt today's workout ───────────── */

const adaptInput = z.object({
  routineId: z.string().min(1).max(64),
  minutes: z.number().int().min(10).max(180),
  context: z.string().max(400).nullable(),
});

export async function adaptWorkoutAction(input: z.infer<typeof adaptInput>): Promise<ActionResult<AIAdapt & { names: Record<string, string> }>> {
  const user = await requireUser();
  const parsed = adaptInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos no válidos." };
  const routine = db.select().from(schema.routines).where(and(eq(schema.routines.id, parsed.data.routineId), eq(schema.routines.userId, user.id))).get();
  if (!routine) return { ok: false, error: "Rutina no encontrada." };
  const items = db.select({ re: schema.routineExercises, ex: schema.exercises }).from(schema.routineExercises)
    .innerJoin(schema.exercises, eq(schema.exercises.id, schema.routineExercises.exerciseId))
    .where(eq(schema.routineExercises.routineId, routine.id)).orderBy(asc(schema.routineExercises.position)).all();
  const today = userToday(user.profile);
  const rec = getRecovery(user.id, today);
  try {
    const ai = getAI();
    const res = await ai.beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 8000,
      ...FALLBACK_PARAMS,
      output_config: { format: betaZodOutputFormat(AdaptSchema) },
      system: `You are SYSTEM AI, a strength coach. Adapt today's planned session to the user's available time, recovery and equipment. Keep the intent of the session. Use only slugs from the library. Cut accessory work before compound lifts when time is short. If recovery is poor, reduce volume/intensity rather than adding work.\n${SAFETY_RULES}`,
      messages: [{
        role: "user",
        content: `## User context\n${buildUserContext(user.profile)}\n\n## Planned session: ${routine.name}\n${items.map((i) => `- ${i.ex.slug}: ${i.re.sets}×${i.re.repsMin}-${i.re.repsMax}, rest ${i.re.restSec}s`).join("\n")}\n\nTime available today: ${parsed.data.minutes} minutes\nToday's recovery: ${rec ? `sleep ${rec.sleepHours ?? "?"} h, energy ${rec.energy ?? "?"}/5, soreness ${rec.soreness ?? "?"}/5` : "not logged"}\nUser note: ${parsed.data.context || "none"}\n\n## Exercise library\n${libraryList(user.id)}`,
      }],
    });
    if (res.stop_reason === "refusal") return { ok: false, error: "SYSTEM AI ha rechazado esta petición." };
    const out = res.parsed_output;
    if (!out) return { ok: false, error: "SYSTEM AI ha devuelto una respuesta ilegible. Inténtalo de nuevo." };
    const ids = exerciseIdsBySlug(out.exercises.map((e) => e.slug));
    out.exercises = out.exercises.filter((e) => ids.has(e.slug));
    const names = Object.fromEntries(visibleExercises(user.id).filter((e) => ids.has(e.slug)).map((e) => [e.slug, e.name]));
    return { ok: true, events: [], data: { ...out, names } };
  } catch (e) {
    return { ok: false, error: aiErrorMessage(e) };
  }
}

const startAdaptedInput = z.object({
  name: z.string().max(60),
  exercises: z.array(z.object({ slug: z.string(), sets: z.number().int(), repsMin: z.number().int(), repsMax: z.number().int(), restSec: z.number().int() })).min(1).max(20),
});

export async function startAdaptedWorkoutAction(input: z.infer<typeof startAdaptedInput>): Promise<ActionResult<string>> {
  const user = await requireUser();
  const parsed = startAdaptedInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Entrenamiento no válido." };
  if (getActiveSession(user.id)) return { ok: false, error: "Primero termina o descarta tu entrenamiento activo." };
  const ids = exerciseIdsBySlug(parsed.data.exercises.map((e) => e.slug));
  const plan = parsed.data.exercises.filter((e) => ids.has(e.slug)).map((e) => ({
    exerciseId: ids.get(e.slug)!, sets: clamp(e.sets, 1, 10), repsMin: clamp(e.repsMin, 1, 100), repsMax: clamp(e.repsMax, 1, 100), weightKg: null, restSec: clamp(e.restSec, 0, 600),
  }));
  const s = db.insert(schema.workoutSessions).values({ userId: user.id, name: `${parsed.data.name} (adaptado)`.slice(0, 60), startedAt: new Date(), day: userToday(user.profile), plan }).returning().get();
  return { ok: true, events: [{ type: "info", title: "Entrenamiento adaptado iniciado", body: "" }], data: s.id };
}

/* ───────────── Chat history ───────────── */

export async function clearChatAction(): Promise<ActionResult> {
  const user = await requireUser();
  db.delete(schema.aiMessages).where(eq(schema.aiMessages.userId, user.id)).run();
  return { ok: true, events: [] };
}
