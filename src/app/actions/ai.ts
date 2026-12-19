"use server";

import { and, asc, eq } from "drizzle-orm";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { AI_MODEL, FALLBACK_PARAMS, SAFETY_RULES, aiErrorMessage, getAI } from "@/lib/ai/client";
import { buildUserContext, profileSummary } from "@/lib/ai/context";
import { PlanSchema, AdaptSchema, MealSchema, type AIAdapt, type AIMeal } from "@/lib/ai/schemas";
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
  if (!parsed.success) return { ok: false, error: "Invalid options." };
  const p = user.profile;
  if (!p.trainingDays.length) return { ok: false, error: "Set your training days in settings first." };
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
    if (res.stop_reason === "refusal") return { ok: false, error: "SYSTEM AI declined this request. Try rephrasing your extra requests." };
    const plan = res.parsed_output;
    if (!plan) return { ok: false, error: "SYSTEM AI returned an unreadable plan. Please try again." };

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
          aiRationale: `${plan.overview}\n\nProgression: ${plan.progression}\n\nSafety: ${plan.safetyNotes}\n\nExercise selection:\n${why}`.slice(0, 4000),
          scheduledDays: p.trainingDays.includes(day.weekday) ? [day.weekday] : [],
        }).returning().get();
        valid.forEach((e, position) => db.insert(schema.routineExercises).values({
          routineId: r.id, exerciseId: ids.get(e.slug)!, position,
          sets: clamp(e.sets, 1, 10), repsMin: clamp(e.repsMin, 1, 100), repsMax: clamp(Math.max(e.repsMin, e.repsMax), 1, 100), restSec: clamp(e.restSec, 0, 600), notes: e.why.slice(0, 300),
        }).run());
        routineIds.push(r.id);
      }
    });
    if (!routineIds.length) return { ok: false, error: "SYSTEM AI's plan didn't match the exercise library. Please try again." };
    return { ok: true, events: [{ type: "info", title: "Training plan generated", body: `${plan.planName}: ${routineIds.length} routines added.` }], data: { routineIds, overview: plan.overview } };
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
  if (!parsed.success) return { ok: false, error: "Invalid input." };
  const routine = db.select().from(schema.routines).where(and(eq(schema.routines.id, parsed.data.routineId), eq(schema.routines.userId, user.id))).get();
  if (!routine) return { ok: false, error: "Routine not found." };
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
    if (res.stop_reason === "refusal") return { ok: false, error: "SYSTEM AI declined this request." };
    const out = res.parsed_output;
    if (!out) return { ok: false, error: "SYSTEM AI returned an unreadable response. Please try again." };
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
  if (!parsed.success) return { ok: false, error: "Invalid workout." };
  if (getActiveSession(user.id)) return { ok: false, error: "Finish or discard your active workout first." };
  const ids = exerciseIdsBySlug(parsed.data.exercises.map((e) => e.slug));
  const plan = parsed.data.exercises.filter((e) => ids.has(e.slug)).map((e) => ({
    exerciseId: ids.get(e.slug)!, sets: clamp(e.sets, 1, 10), repsMin: clamp(e.repsMin, 1, 100), repsMax: clamp(e.repsMax, 1, 100), weightKg: null, restSec: clamp(e.restSec, 0, 600),
  }));
  const s = db.insert(schema.workoutSessions).values({ userId: user.id, name: `${parsed.data.name} (adapted)`.slice(0, 60), startedAt: new Date(), day: userToday(user.profile), plan }).returning().get();
  return { ok: true, events: [{ type: "info", title: "Adapted workout started", body: "" }], data: s.id };
}

/* ───────────── Meal analysis ───────────── */

export async function analyzeMealAction(form: FormData): Promise<ActionResult<AIMeal>> {
  const user = await requireUser();
  const description = String(form.get("description") ?? "").slice(0, 1000).trim();
  const file = form.get("image");
  const hasImage = file instanceof File && file.size > 0;
  if (!description && !hasImage) return { ok: false, error: "Add a photo or describe your meal." };

  const content: Array<
    | { type: "image"; source: { type: "base64"; media_type: "image/jpeg" | "image/png" | "image/webp"; data: string } }
    | { type: "text"; text: string }
  > = [];
  if (hasImage) {
    const f = file as File;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) return { ok: false, error: "Use a JPEG, PNG or WebP photo." };
    if (f.size > 5 * 1024 * 1024) return { ok: false, error: "Photo must be under 5 MB." };
    const data = Buffer.from(await f.arrayBuffer()).toString("base64");
    content.push({ type: "image", source: { type: "base64", media_type: f.type as "image/jpeg", data } });
  }
  content.push({ type: "text", text: `Estimate the nutrition of this meal.${description ? `\nUser description: ${description}` : ""}\nList each distinguishable component as its own item with a realistic portion estimate. Include likely cooking oils/sauces as separate items when visible or implied.` });

  try {
    const ai = getAI();
    const res = await ai.beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 4000,
      ...FALLBACK_PARAMS,
      output_config: { effort: "low", format: betaZodOutputFormat(MealSchema) },
      system: "You are SYSTEM AI's nutrition analyst. Estimate calories (kcal) and macronutrients (grams) for foods from photos and descriptions using standard food composition data. Be realistic about portion sizes and say what you assumed. Your output is an estimate the user will review and correct. Never moralize about food choices. If the image contains no food, return an empty items array and explain in notes.",
      messages: [{ role: "user", content }],
    });
    if (res.stop_reason === "refusal") return { ok: false, error: "SYSTEM AI declined to analyze this image." };
    const meal = res.parsed_output;
    if (!meal) return { ok: false, error: "SYSTEM AI could not read this meal. Try a clearer photo or add a description." };
    if (!meal.items.length) return { ok: false, error: meal.notes || "No food detected." };
    const r1 = (n: number) => Math.max(0, Math.round(n * 10) / 10);
    meal.items = meal.items.map((i) => ({ ...i, calories: Math.round(Math.max(0, i.calories)), protein: r1(i.protein), carbs: r1(i.carbs), fat: r1(i.fat), fiber: r1(i.fiber), grams: Math.max(0, Math.round(i.grams)) }));
    return { ok: true, events: [], data: meal };
  } catch (e) {
    return { ok: false, error: aiErrorMessage(e) };
  }
}

/* ───────────── Chat history ───────────── */

export async function clearChatAction(): Promise<ActionResult> {
  const user = await requireUser();
  db.delete(schema.aiMessages).where(eq(schema.aiMessages.userId, user.id)).run();
  return { ok: true, events: [] };
}
