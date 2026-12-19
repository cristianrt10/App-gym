"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { userToday } from "@/lib/queries";
import { applyGrants } from "@/lib/game/engine";
import { grantsForRecovery } from "@/lib/game/activities";
import { saveImage, deleteImage } from "@/lib/storage";
import type { ActionResult } from "@/lib/game/types";

const recoveryInput = z.object({
  sleepHours: z.number().min(0).max(16).nullable(),
  energy: z.number().int().min(1).max(5).nullable(),
  soreness: z.number().int().min(1).max(5).nullable(),
  recovery: z.number().int().min(1).max(5).nullable(),
  isRestDay: z.boolean(),
  notes: z.string().max(500).nullable(),
});

export async function saveRecoveryAction(input: z.infer<typeof recoveryInput>): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = recoveryInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const day = userToday(user.profile);
  const log = db.insert(schema.recoveryLogs).values({ userId: user.id, day, ...parsed.data })
    .onConflictDoUpdate({ target: [schema.recoveryLogs.userId, schema.recoveryLogs.day], set: { ...parsed.data } }).returning().get();
  const events = applyGrants(user.id, grantsForRecovery(log, user.profile), day);
  return { ok: true, events: events.length ? events : [{ type: "info", title: "Recuperación actualizada", body: "El control de hoy ya había recibido recompensa." }] };
}

const measurementInput = z.object({
  weightKg: z.number().min(30).max(300).nullable(),
  bodyFatPct: z.number().min(3).max(60).nullable(),
  waistCm: z.number().min(30).max(250).nullable(),
  chestCm: z.number().min(40).max(250).nullable(),
  armCm: z.number().min(10).max(80).nullable(),
  thighCm: z.number().min(20).max(120).nullable(),
  hipsCm: z.number().min(40).max(250).nullable(),
});

export async function saveMeasurementAction(input: z.infer<typeof measurementInput>): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = measurementInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: `${String(parsed.error.issues[0].path[0])}: ${parsed.error.issues[0].message}` };
  if (Object.values(parsed.data).every((v) => v == null)) return { ok: false, error: "Introduce al menos una medida." };
  const day = userToday(user.profile);
  db.insert(schema.bodyMeasurements).values({ userId: user.id, day, ...parsed.data }).run();
  if (parsed.data.weightKg) db.update(schema.profiles).set({ weightKg: parsed.data.weightKg }).where(eq(schema.profiles.userId, user.id)).run();
  if (parsed.data.bodyFatPct) db.update(schema.profiles).set({ bodyFatPct: parsed.data.bodyFatPct }).where(eq(schema.profiles.userId, user.id)).run();
  const events = applyGrants(user.id, [], day); // achievements check
  return { ok: true, events: [{ type: "info", title: "Medida registrada", body: "" }, ...events] };
}

export async function deleteMeasurementAction(id: string): Promise<ActionResult> {
  const user = await requireUser();
  db.delete(schema.bodyMeasurements).where(and(eq(schema.bodyMeasurements.id, id), eq(schema.bodyMeasurements.userId, user.id))).run();
  return { ok: true, events: [] };
}

export async function uploadPhotoAction(form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const file = form.get("file");
  const pose = String(form.get("pose") ?? "front");
  const note = String(form.get("note") ?? "").slice(0, 200) || null;
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Elige una foto." };
  if (!["front", "side", "back"].includes(pose)) return { ok: false, error: "Pose no válida." };
  try {
    const rel = await saveImage(user.id, file, "progress");
    const day = userToday(user.profile);
    db.insert(schema.progressPhotos).values({ userId: user.id, day, filePath: rel, pose, note }).run();
    const events = applyGrants(user.id, [], day);
    return { ok: true, events: [{ type: "info", title: "Foto de progreso guardada", body: "Guardada de forma privada: solo tú puedes verla." }, ...events] };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "La subida ha fallado." };
  }
}

export async function deletePhotoAction(id: string): Promise<ActionResult> {
  const user = await requireUser();
  const p = db.select().from(schema.progressPhotos).where(and(eq(schema.progressPhotos.id, id), eq(schema.progressPhotos.userId, user.id))).get();
  if (!p) return { ok: false, error: "No encontrada." };
  db.delete(schema.progressPhotos).where(eq(schema.progressPhotos.id, id)).run();
  await deleteImage(p.filePath);
  return { ok: true, events: [{ type: "info", title: "Foto eliminada", body: "" }] };
}
