import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { AuthForm } from "../auth-form";

export const metadata = { title: "Create account" };

export default async function RegisterPage() {
  const demo = db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.isDemo, true)).get();
  return <AuthForm mode="register" demoAvailable={!!demo} />;
}
