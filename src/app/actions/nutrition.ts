"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { userToday } from "@/lib/queries";
import { applyGrants } from "@/lib/game/engine";
import { grantsForMeal } from "@/lib/game/activities";
import { MEAL_TYPES } from "@/lib/game/constants";
import { addDays } from "@/lib/utils/date";
import type { ActionResult } from "@/lib/game/types";

const item = z.object({
  name: z.string().trim().min(1).max(80),
  quantity: z.string().max(40),
  grams: z.number().min(0).max(5000).nullable(),
  calories: z.number().min(0).max(5000),
  protein: z.number().min(0).max(500),
  carbs: z.number().min(0).max(800),
  fat: z.number().min(0).max(400),
  fiber: z.number().min(0).max(150),
});

const mealInput = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(MEAL_TYPES),
  name: z.string().trim().min(1).max(80),
  source: z.enum(["manual", "food_db", "ai_photo", "ai_text"]),
  items: z.array(item).min(1).max(30),
  aiNotes: z.string().max(1000).nullable(),
});
export type MealInput = z.infer<typeof mealInput>;

export async function addMealAction(input: MealInput): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = mealInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;
  const today = userToday(user.profile);
  if (d.day > today || d.day < addDays(today, -14)) return { ok: false, error: "Meals can be logged for today or the past 14 days." };
  const sum = (k: "calories" | "protein" | "carbs" | "fat" | "fiber") => Math.round(d.items.reduce((a, i) => a + i[k], 0) * 10) / 10;
  db.insert(schema.nutritionEntries).values({
    userId: user.id, day: d.day, mealType: d.mealType, name: d.name, source: d.source, aiNotes: d.aiNotes,
    calories: sum("calories"), protein: sum("protein"), carbs: sum("carbs"), fat: sum("fat"), fiber: sum("fiber"), items: d.items,
  }).run();
  // Logging only rewards today's meals (no back-filling XP).
  const events = d.day === today ? applyGrants(user.id, grantsForMeal(d.day, d.mealType), today) : [];
  return { ok: true, events: [{ type: "info", title: "Meal logged", body: `${d.name} · ${Math.round(sum("calories"))} kcal · ${Math.round(sum("protein"))} g protein` }, ...events] };
}

export async function deleteMealAction(id: string): Promise<ActionResult> {
  const user = await requireUser();
  const r = db.delete(schema.nutritionEntries).where(and(eq(schema.nutritionEntries.id, id), eq(schema.nutritionEntries.userId, user.id))).run();
  if (!r.changes) return { ok: false, error: "Entry not found." };
  return { ok: true, events: [] };
}
