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
import type { ActionResult, GameEvent } from "@/lib/game/types";
import type { FoodRef } from "@/lib/data/foods";
import { FoodDbError, isOnlineFoodDbEnabled, lookupBarcode, searchOpenFoodFacts } from "@/lib/nutrition/openfoodfacts";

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

type Item = z.infer<typeof item>;
type Macro = "calories" | "protein" | "carbs" | "fat" | "fiber";
const sumItems = (items: Item[], k: Macro) => Math.round(items.reduce((a, i) => a + i[k], 0) * 10) / 10;
const totalsOf = (items: Item[]) => ({ calories: sumItems(items, "calories"), protein: sumItems(items, "protein"), carbs: sumItems(items, "carbs"), fat: sumItems(items, "fat"), fiber: sumItems(items, "fiber") });

function dayAllowed(day: string, today: string) {
  return day <= today && day >= addDays(today, -14);
}
const DAY_ERROR = "Solo puedes registrar comidas de hoy o de los últimos 14 días.";

/** Inserts a meal and grants the (capped, once-per-meal-slot) DISC reward when it's for today. */
function insertMeal(userId: string, today: string, d: Omit<MealInput, "items"> & { items: Item[] }): GameEvent[] {
  const t = totalsOf(d.items);
  db.insert(schema.nutritionEntries).values({ userId, day: d.day, mealType: d.mealType, name: d.name, source: d.source, aiNotes: d.aiNotes, ...t, items: d.items }).run();
  // Logging only rewards today's meals (no back-filling XP).
  return d.day === today ? applyGrants(userId, grantsForMeal(d.day, d.mealType), today) : [];
}

export async function addMealAction(input: MealInput): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = mealInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;
  const today = userToday(user.profile);
  if (!dayAllowed(d.day, today)) return { ok: false, error: DAY_ERROR };
  const events = insertMeal(user.id, today, d);
  const t = totalsOf(d.items);
  return { ok: true, events: [{ type: "info", title: "Comida registrada", body: `${d.name} · ${Math.round(t.calories)} kcal · ${Math.round(t.protein)} g de proteína` }, ...events] };
}

const mealUpdate = z.object({
  id: z.string().min(1).max(64),
  mealType: z.enum(MEAL_TYPES),
  name: z.string().trim().min(1).max(80),
  items: z.array(item).min(1).max(30),
});

/** Correct a saved meal (ingredients, portions, name or meal slot). Editing never grants XP. */
export async function updateMealAction(input: z.infer<typeof mealUpdate>): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = mealUpdate.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;
  const where = and(eq(schema.nutritionEntries.id, d.id), eq(schema.nutritionEntries.userId, user.id));
  const existing = db.select().from(schema.nutritionEntries).where(where).get();
  if (!existing) return { ok: false, error: "Registro no encontrado." };
  if (!dayAllowed(existing.day, userToday(user.profile))) return { ok: false, error: "Solo se pueden editar comidas de los últimos 14 días." };
  const t = totalsOf(d.items);
  db.update(schema.nutritionEntries).set({ name: d.name, mealType: d.mealType, items: d.items, ...t }).where(where).run();
  return { ok: true, events: [{ type: "info", title: "Comida corregida", body: `${d.name} · ${Math.round(t.calories)} kcal · ${Math.round(t.protein)} g de proteína` }] };
}

const copyInput = z.object({ id: z.string().min(1).max(64), day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), mealType: z.enum(MEAL_TYPES) });

/** Log a previous meal again (e.g. the same breakfast as yesterday). */
export async function copyMealAction(input: z.infer<typeof copyInput>): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = copyInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Comida no válida." };
  const today = userToday(user.profile);
  if (!dayAllowed(parsed.data.day, today)) return { ok: false, error: DAY_ERROR };
  const src = db.select().from(schema.nutritionEntries).where(and(eq(schema.nutritionEntries.id, parsed.data.id), eq(schema.nutritionEntries.userId, user.id))).get();
  if (!src) return { ok: false, error: "Registro no encontrado." };
  const items = src.items?.length ? src.items : [{ name: src.name, quantity: "1 serving", grams: null, calories: src.calories, protein: src.protein, carbs: src.carbs, fat: src.fat, fiber: src.fiber }];
  const source = mealInput.shape.source.safeParse(src.source).success ? (src.source as MealInput["source"]) : "manual";
  const events = insertMeal(user.id, today, { day: parsed.data.day, mealType: parsed.data.mealType, name: src.name, source, aiNotes: src.aiNotes, items });
  return { ok: true, events: [{ type: "info", title: "Comida registrada de nuevo", body: `${src.name} · ${Math.round(src.calories)} kcal` }, ...events] };
}

const copyDayInput = z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

/** Copy every meal from one day to another (e.g. repeat yesterday's meal plan). */
export async function copyDayAction(input: z.infer<typeof copyDayInput>): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = copyDayInput.safeParse(input);
  if (!parsed.success || parsed.data.from === parsed.data.to) return { ok: false, error: "Días no válidos." };
  const today = userToday(user.profile);
  if (!dayAllowed(parsed.data.to, today) || !dayAllowed(parsed.data.from, today)) return { ok: false, error: DAY_ERROR };
  const rows = db.select().from(schema.nutritionEntries).where(and(eq(schema.nutritionEntries.userId, user.id), eq(schema.nutritionEntries.day, parsed.data.from))).orderBy(schema.nutritionEntries.createdAt).all();
  if (!rows.length) return { ok: false, error: "Ese día no tiene comidas que copiar." };
  const events: GameEvent[] = [];
  db.transaction(() => {
    for (const r of rows) {
      const items = r.items?.length ? r.items : [{ name: r.name, quantity: "1 serving", grams: null, calories: r.calories, protein: r.protein, carbs: r.carbs, fat: r.fat, fiber: r.fiber }];
      const source = mealInput.shape.source.safeParse(r.source).success ? (r.source as MealInput["source"]) : "manual";
      events.push(...insertMeal(user.id, today, { day: parsed.data.to, mealType: r.mealType as MealInput["mealType"], name: r.name, source, aiNotes: r.aiNotes, items }));
    }
  });
  const kcal = Math.round(rows.reduce((a, r) => a + r.calories, 0));
  return { ok: true, events: [{ type: "info", title: "Comidas copiadas", body: `${rows.length} comidas · ${kcal} kcal` }, ...events] };
}

/* ───────────── Online food database (Open Food Facts) ───────────── */

export type OnlineFood = FoodRef & { code: string };

export async function searchOnlineFoodsAction(query: string): Promise<ActionResult<OnlineFood[]>> {
  await requireUser();
  const q = String(query ?? "").trim().slice(0, 80);
  if (q.length < 2) return { ok: false, error: "Escribe al menos 2 letras." };
  if (!isOnlineFoodDbEnabled()) return { ok: false, error: "La búsqueda de alimentos online está desactivada en este servidor (FOOD_DB_ONLINE=false)." };
  try {
    return { ok: true, events: [], data: await searchOpenFoodFacts(q) };
  } catch (e) {
    return { ok: false, error: e instanceof FoodDbError ? e.message : "La búsqueda online de alimentos ha fallado." };
  }
}

export async function lookupBarcodeAction(code: string): Promise<ActionResult<OnlineFood>> {
  await requireUser();
  const c = String(code ?? "").replace(/\D/g, "");
  if (c.length < 8 || c.length > 14) return { ok: false, error: "Los códigos de barras tienen de 8 a 14 dígitos." };
  if (!isOnlineFoodDbEnabled()) return { ok: false, error: "La consulta de alimentos online está desactivada en este servidor (FOOD_DB_ONLINE=false)." };
  try {
    const food = await lookupBarcode(c);
    if (!food) return { ok: false, error: "Producto no encontrado en Open Food Facts o sin datos nutricionales. Prueba a buscarlo o introdúcelo a mano." };
    return { ok: true, events: [], data: food };
  } catch (e) {
    return { ok: false, error: e instanceof FoodDbError ? e.message : "La consulta del código de barras ha fallado." };
  }
}

export async function deleteMealAction(id: string): Promise<ActionResult> {
  const user = await requireUser();
  const r = db.delete(schema.nutritionEntries).where(and(eq(schema.nutritionEntries.id, id), eq(schema.nutritionEntries.userId, user.id))).run();
  if (!r.changes) return { ok: false, error: "Registro no encontrado." };
  return { ok: true, events: [] };
}
