import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { AuthForm } from "../auth-form";

export const metadata = { title: "Iniciar sesión" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/home");
  const demo = db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.isDemo, true)).get();
  return <AuthForm mode="login" demoAvailable={!!demo} />;
}
