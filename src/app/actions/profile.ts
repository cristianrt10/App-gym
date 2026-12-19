"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/lib/db";
import { requireUserId } from "@/lib/auth/session";
import { estimateTargets } from "@/lib/nutrition/targets";
import { GOALS, EXPERIENCE, EQUIPMENT } from "@/lib/game/constants";
import { createRoutinesFromSplit } from "@/lib/training";
import { saveImage, deleteImage } from "@/lib/storage";
import type { ActionResult } from "@/lib/game/types";

const goalKeys = Object.keys(GOALS) as [string, ...string[]];
const expKeys = Object.keys(EXPERIENCE) as [string, ...string[]];
const equipKeys = Object.keys(EQUIPMENT) as [string, ...string[]];

const onboardingSchema = z.object({
  age: z.number().int().min(14, "Debes tener al menos 14 años.").max(100),
  sex: z.enum(["male", "female", "unspecified"]),
  heightCm: z.number().min(120).max(230),
  weightKg: z.number().min(30).max(300),
  bodyFatPct: z.number().min(3).max(60).nullable(),
  experience: z.enum(expKeys),
  goal: z.enum(goalKeys),
  activityLevel: z.enum(["sedentary", "light", "moderate", "high"]),
  trainingDays: z.array(z.number().int().min(0).max(6)).min(1, "Elige al menos un día de entrenamiento.").max(7),
  sessionMinutes: z.number().int().min(15).max(180),
  equipment: z.array(z.enum(equipKeys)).min(1, "Elige al menos una opción de equipo."),
  injuries: z.string().max(1000).nullable(),
  preferences: z.string().max(1000).nullable(),
  starter: z.enum(["ppl", "upper_lower", "full_body", "arnold", "ai", "none"]),
  timezone: z.string().max(64),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;

export async function saveOnboarding(input: OnboardingInput): Promise<ActionResult<{ starter: string }>> {
  const userId = await requireUserId();
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;
  const targets = estimateTargets(d);
  db.update(schema.profiles)
    .set({
      age: d.age, sex: d.sex, heightCm: d.heightCm, weightKg: d.weightKg, bodyFatPct: d.bodyFatPct,
      experience: d.experience, goal: d.goal, activityLevel: d.activityLevel,
      trainingDays: [...new Set(d.trainingDays)].sort(), sessionMinutes: d.sessionMinutes, equipment: d.equipment,
      injuries: d.injuries?.trim() || null, preferences: d.preferences?.trim() || null,
      calorieTarget: targets?.calories, proteinTarget: targets?.protein, carbTarget: targets?.carbs, fatTarget: targets?.fat,
      timezone: d.timezone || "UTC", onboarded: true, updatedAt: new Date(),
    })
    .where(eq(schema.profiles.userId, userId)).run();

  // Record the starting weight as the first body measurement.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: d.timezone || "UTC" }).format(new Date());
  db.insert(schema.bodyMeasurements).values({ userId, day: today, weightKg: d.weightKg, bodyFatPct: d.bodyFatPct }).run();

  if (d.starter !== "ai" && d.starter !== "none") createRoutinesFromSplit(userId, d.starter, d.trainingDays);
  return { ok: true, events: [{ type: "info", title: "SISTEMA ACTIVADO", body: "Tus misiones diarias están listas." }], data: { starter: d.starter } };
}

const settingsSchema = z.object({
  hunterName: z.string().trim().min(2).max(24),
  age: z.number().int().min(14).max(100).nullable(),
  heightCm: z.number().min(120).max(230).nullable(),
  weightKg: z.number().min(30).max(300).nullable(),
  experience: z.enum(expKeys),
  goal: z.enum(goalKeys),
  activityLevel: z.enum(["sedentary", "light", "moderate", "high"]),
  trainingDays: z.array(z.number().int().min(0).max(6)).max(7),
  sessionMinutes: z.number().int().min(15).max(180),
  equipment: z.array(z.enum(equipKeys)),
  injuries: z.string().max(1000).nullable(),
  preferences: z.string().max(1000).nullable(),
  calorieTarget: z.number().int().min(1000).max(6000).nullable(),
  proteinTarget: z.number().int().min(30).max(400).nullable(),
  carbTarget: z.number().int().min(0).max(900).nullable(),
  fatTarget: z.number().int().min(20).max(300).nullable(),
  stepTarget: z.number().int().min(1000).max(30000),
  sleepTargetHours: z.number().min(5).max(11),
  timezone: z.string().max(64),
});
export type SettingsInput = z.infer<typeof settingsSchema>;

export async function updateSettings(input: SettingsInput): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: `${parsed.error.issues[0].path.join(".")}: ${parsed.error.issues[0].message}` };
  const d = parsed.data;
  db.update(schema.profiles).set({ ...d, hunterName: d.hunterName, injuries: d.injuries?.trim() || null, preferences: d.preferences?.trim() || null, updatedAt: new Date() })
    .where(eq(schema.profiles.userId, userId)).run();
  revalidatePath("/", "layout");
  return { ok: true, events: [{ type: "info", title: "Perfil actualizado", body: "El SISTEMA se ha recalibrado." }] };
}

export async function recalculateTargets(): Promise<ActionResult<{ calories: number; protein: number; carbs: number; fat: number }>> {
  const userId = await requireUserId();
  const p = db.select().from(schema.profiles).where(eq(schema.profiles.userId, userId)).get();
  if (!p) return { ok: false, error: "Perfil no encontrado." };
  const t = estimateTargets(p);
  if (!t) return { ok: false, error: "Primero añade edad, altura y peso." };
  db.update(schema.profiles).set({ calorieTarget: t.calories, proteinTarget: t.protein, carbTarget: t.carbs, fatTarget: t.fat }).where(eq(schema.profiles.userId, userId)).run();
  return { ok: true, events: [{ type: "info", title: "Objetivos recalculados", body: `${t.calories} kcal · ${t.protein} g de proteína` }], data: t };
}

export async function uploadAvatar(form: FormData): Promise<ActionResult> {
  const userId = await requireUserId();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Elige una imagen." };
  try {
    const rel = await saveImage(userId, file, "avatar");
    const prev = db.select({ p: schema.profiles.avatarPath }).from(schema.profiles).where(eq(schema.profiles.userId, userId)).get();
    db.update(schema.profiles).set({ avatarPath: rel }).where(eq(schema.profiles.userId, userId)).run();
    if (prev?.p) await deleteImage(prev.p);
    revalidatePath("/", "layout");
    return { ok: true, events: [{ type: "info", title: "Foto de perfil actualizada", body: "" }] };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "La subida ha fallado." };
  }
}
