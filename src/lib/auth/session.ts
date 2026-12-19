import "server-only";
import "@/lib/zod-es";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { db, schema } from "@/lib/db";
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

const COOKIE = "hunter_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

let cachedSecret: Uint8Array | null = null;

/**
 * Session signing key. Uses AUTH_SECRET when set. In production without it, a random key is generated
 * once and kept next to the database (private storage), so one-click hosts work without manual setup.
 */
function secret() {
  if (cachedSecret) return cachedSecret;
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 32) return (cachedSecret = new TextEncoder().encode(s));
  if (process.env.NODE_ENV !== "production") return (cachedSecret = new TextEncoder().encode("dev-only-insecure-secret-change-me-please-0000"));
  const file = path.join(/*turbopackIgnore: true*/ path.dirname(path.resolve(/*turbopackIgnore: true*/ process.env.DATABASE_PATH ?? "./storage/hunter.db")), ".auth-secret");
  let key = "";
  try { key = fs.readFileSync(file, "utf8").trim(); } catch { /* first start */ }
  if (key.length < 32) {
    key = randomBytes(48).toString("base64url");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, key, { mode: 0o600 });
  }
  return (cachedSecret = new TextEncoder().encode(key));
}

export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export const getSessionUserId = cache(async (): Promise<string | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
});

export type CurrentUser = {
  id: string;
  email: string;
  isDemo: boolean;
  profile: typeof schema.profiles.$inferSelect;
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const userId = await getSessionUserId();
  if (!userId) return null;
  const user = db.select().from(schema.users).where(eq(schema.users.id, userId)).get();
  if (!user) return null;
  const profile = db.select().from(schema.profiles).where(eq(schema.profiles.userId, userId)).get();
  if (!profile) return null;
  return { id: user.id, email: user.email, isDemo: user.isDemo, profile };
});

/** For pages: redirects to login / onboarding as needed. */
export async function requireUser(opts: { allowUnonboarded?: boolean } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!opts.allowUnonboarded && !user.profile.onboarded) redirect("/onboarding");
  return user;
}

/** For server actions and route handlers: throws instead of redirecting. */
export async function requireUserId(): Promise<string> {
  const id = await getSessionUserId();
  if (!id) throw new Error("UNAUTHORIZED");
  return id;
}
