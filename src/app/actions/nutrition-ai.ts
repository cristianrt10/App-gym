"use server";

import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { AI_MODEL, FALLBACK_PARAMS, LANGUAGE_RULE, SAFETY_RULES, aiErrorMessage, getAI } from "@/lib/ai/client";
import { profileSummary } from "@/lib/ai/context";
import { MealSchema, MealSuggestionSchema, type AIMeal, type AIMealSuggestions } from "@/lib/ai/schemas";
import { getDayNutrition, userToday } from "@/lib/queries";
import { MEAL_TYPES } from "@/lib/game/constants";
import type { ActionResult } from "@/lib/game/types";

const ANALYST = `You are SYSTEM AI's nutrition analyst. Estimate calories (kcal) and macronutrients (grams) for foods from photos and descriptions using standard food composition data (USDA FoodData Central style values).
- List each distinguishable component as its own item with a realistic portion estimate in grams. Use plate size, utensils and hands in the photo as scale references.
- Include likely cooking oils, butter, dressings and sauces as separate items when visible or implied by the cooking method.
- Make sure each item's calories roughly match 4×protein + 4×carbs + 9×fat.
- Write meal names, item names, quantities and notes in Spanish from Spain (e.g. "1 taza", "150 g").
- Be realistic about uncertainty and say what you assumed in notes. Your output is an estimate the user will review and correct.
- Never moralize about food choices. If the image contains no food, return an empty items array and explain in notes.
${LANGUAGE_RULE}`;

const r1 = (n: number) => Math.max(0, Math.round(n * 10) / 10);
function cleanMeal(meal: AIMeal): AIMeal {
  return { ...meal, items: meal.items.map((i) => ({ ...i, name: i.name.slice(0, 80), quantity: i.quantity.slice(0, 40), calories: Math.round(Math.max(0, i.calories)), protein: r1(i.protein), carbs: r1(i.carbs), fat: r1(i.fat), fiber: r1(i.fiber), grams: Math.max(0, Math.round(i.grams)) })).slice(0, 30) };
}

const previousSchema = z.object({
  mealName: z.string().max(120),
  items: z.array(z.object({ name: z.string().max(80), quantity: z.string().max(40), grams: z.number().nullable(), calories: z.number(), protein: z.number(), carbs: z.number(), fat: z.number(), fiber: z.number() })).max(30),
});

/**
 * Analyze a meal from a photo and/or description. With `correction` + `previous`, SYSTEM AI revises
 * its earlier estimate using the user's feedback (e.g. "it was 200 g of rice, no oil").
 */
export async function analyzeMealAction(form: FormData): Promise<ActionResult<AIMeal>> {
  await requireUser();
  const description = String(form.get("description") ?? "").slice(0, 1000).trim();
  const correction = String(form.get("correction") ?? "").slice(0, 600).trim();
  let previous: z.infer<typeof previousSchema> | null = null;
  if (correction) {
    try {
      const p = previousSchema.safeParse(JSON.parse(String(form.get("previous") ?? "null")));
      previous = p.success ? p.data : null;
    } catch {
      previous = null;
    }
    if (!previous) return { ok: false, error: "Aún no hay nada que corregir. Analiza primero la comida." };
  }
  const file = form.get("image");
  const hasImage = file instanceof File && file.size > 0;
  if (!description && !hasImage && !previous) return { ok: false, error: "Añade una foto o describe tu comida." };

  const content: Array<
    | { type: "image"; source: { type: "base64"; media_type: "image/jpeg" | "image/png" | "image/webp"; data: string } }
    | { type: "text"; text: string }
  > = [];
  if (hasImage) {
    const f = file as File;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) return { ok: false, error: "Usa una foto JPEG, PNG o WebP." };
    if (f.size > 5 * 1024 * 1024) return { ok: false, error: "La foto debe pesar menos de 5 MB." };
    const data = Buffer.from(await f.arrayBuffer()).toString("base64");
    content.push({ type: "image", source: { type: "base64", media_type: f.type as "image/jpeg", data } });
  }
  let text = `Estimate the nutrition of this meal.${description ? `\nUser description: ${description}` : ""}`;
  if (previous) {
    text += `\n\nYour previous estimate was:\n${previous.mealName}\n${previous.items.map((i) => `- ${i.name}, ${i.quantity}${i.grams ? ` (${i.grams} g)` : ""}: ${i.calories} kcal, P ${i.protein} g, C ${i.carbs} g, F ${i.fat} g, fiber ${i.fiber} g`).join("\n")}\n\nThe user corrected it: "${correction}"\nRevise the estimate. Apply the user's correction exactly (it overrides what you see), keep the items they didn't mention, and recalculate the macros.`;
  }
  content.push({ type: "text", text });

  try {
    const ai = getAI();
    const res = await ai.beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 4000,
      ...FALLBACK_PARAMS,
      output_config: { effort: "low", format: betaZodOutputFormat(MealSchema) },
      system: ANALYST,
      messages: [{ role: "user", content }],
    });
    if (res.stop_reason === "refusal") return { ok: false, error: "SYSTEM AI ha rechazado analizar esta imagen." };
    const meal = res.parsed_output;
    if (!meal) return { ok: false, error: "SYSTEM AI no ha podido leer esta comida. Prueba con una foto más clara o añade una descripción." };
    if (!meal.items.length) return { ok: false, error: meal.notes || "No se ha detectado comida." };
    return { ok: true, events: [], data: cleanMeal(meal) };
  } catch (e) {
    return { ok: false, error: aiErrorMessage(e) };
  }
}

const suggestInput = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(MEAL_TYPES),
  request: z.string().max(300).nullable(),
});

/** Suggest meals that fit the macros the user still has left today, their goal and preferences. */
export async function suggestMealsAction(input: z.infer<typeof suggestInput>): Promise<ActionResult<AIMealSuggestions>> {
  const user = await requireUser();
  const parsed = suggestInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Petición no válida." };
  const p = user.profile;
  const today = userToday(p);
  const day = parsed.data.day <= today ? parsed.data.day : today;
  const { entries, totals } = getDayNutrition(user.id, day);
  const left = (t: number | null, v: number) => (t ? `${Math.round(t - v)}` : "unknown");
  try {
    const ai = getAI();
    const res = await ai.beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 6000,
      ...FALLBACK_PARAMS,
      output_config: { effort: "low", format: betaZodOutputFormat(MealSuggestionSchema) },
      system: `You are SYSTEM AI's sports nutritionist inside a fitness RPG app. Suggest practical, tasty meals made from common supermarket foods that fit what the user still has left for the day, their goal and their preferences.
- Give exactly 3 different options, each with ingredients in grams and realistic macros (calories ≈ 4×P + 4×C + 9×F).
- Prioritize reaching the protein target. If the user is already over their calories, suggest a light, high-protein, high-fiber option instead of skipping meals.
- Respect allergies, dislikes and diets mentioned in their preferences or request.
- Use foods easy to find in Spanish supermarkets.
${SAFETY_RULES}`,
      messages: [{
        role: "user",
        content: `## User\n${profileSummary(p)}\n\n## ${day === today ? "Today" : day} so far\n${entries.length ? entries.map((e) => `- ${e.mealType}: ${e.name} (${Math.round(e.calories)} kcal, P ${Math.round(e.protein)} g)`).join("\n") : "Nothing logged yet."}\nTotals: ${Math.round(totals.calories)} kcal, P ${Math.round(totals.protein)} g, C ${Math.round(totals.carbs)} g, F ${Math.round(totals.fat)} g\nRemaining: ${left(p.calorieTarget, totals.calories)} kcal, P ${left(p.proteinTarget, totals.protein)} g, C ${left(p.carbTarget, totals.carbs)} g, F ${left(p.fatTarget, totals.fat)} g\n\nMeal to plan: ${parsed.data.mealType}\nUser request: ${parsed.data.request || "none"}`,
      }],
    });
    if (res.stop_reason === "refusal") return { ok: false, error: "SYSTEM AI ha rechazado esta petición. Prueba a reformularla." };
    const out = res.parsed_output;
    if (!out?.suggestions.length) return { ok: false, error: "SYSTEM AI no ha devuelto sugerencias. Inténtalo de nuevo." };
    return { ok: true, events: [], data: { ...out, suggestions: out.suggestions.slice(0, 3).map((s) => ({ ...s, ...cleanMeal({ mealName: s.name, confidence: "medium", notes: "", items: s.items }), name: s.name.slice(0, 80) })) } };
  } catch (e) {
    return { ok: false, error: aiErrorMessage(e) };
  }
}
