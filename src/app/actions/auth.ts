"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { createSession, destroySession } from "@/lib/auth/session";
import { ensureProgression } from "@/lib/game/engine";

export type AuthState = { error?: string } | undefined;

const credentials = z.object({
  email: z.string().trim().toLowerCase().email("Introduce un email válido."),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres.").max(200),
});

// Basic in-memory throttle per email (good enough for a single instance; use Redis when scaling out).
const attempts = new Map<string, { count: number; until: number }>();
function throttled(email: string) {
  const a = attempts.get(email);
  return a && a.count >= 5 && a.until > Date.now();
}
function recordFailure(email: string) {
  const a = attempts.get(email) ?? { count: 0, until: 0 };
  a.count++;
  a.until = Date.now() + 5 * 60_000;
  attempts.set(email, a);
}

export async function registerAction(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = credentials.extend({ hunterName: z.string().trim().min(2, "El nombre de cazador necesita al menos 2 caracteres.").max(24) }).safeParse({
    email: form.get("email"),
    password: form.get("password"),
    hunterName: form.get("hunterName"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password, hunterName } = parsed.data;
  const exists = db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email)).get();
  if (exists) return { error: "Ya existe una cuenta con este email." };

  const passwordHash = await bcrypt.hash(password, 11);
  const user = db.insert(schema.users).values({ email, passwordHash }).returning().get();
  db.insert(schema.profiles).values({ userId: user.id, hunterName, timezone: String(form.get("timezone") || "UTC") }).run();
  ensureProgression(user.id);
  await createSession(user.id);
  redirect("/onboarding");
}

export async function loginAction(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = credentials.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: "Email o contraseña incorrectos." };
  const { email, password } = parsed.data;
  if (throttled(email)) return { error: "Demasiados intentos. Vuelve a probar en unos minutos." };
  const user = db.select().from(schema.users).where(eq(schema.users.email, email)).get();
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    recordFailure(email);
    return { error: "Email o contraseña incorrectos." };
  }
  attempts.delete(email);
  await createSession(user.id);
  redirect("/home");
}

export async function demoLoginAction() {
  const demo = db.select().from(schema.users).where(eq(schema.users.isDemo, true)).get();
  if (!demo) redirect("/login?demo=missing");
  await createSession(demo.id);
  redirect("/home");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
