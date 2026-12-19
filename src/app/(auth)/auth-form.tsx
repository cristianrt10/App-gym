"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { loginAction, registerAction, demoLoginAction, type AuthState } from "@/app/actions/auth";
import { Button, Field, inputCls, Notice } from "@/components/ui";

export function AuthForm({ mode, demoAvailable }: { mode: "login" | "register"; demoAvailable: boolean }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "login" ? loginAction : registerAction, undefined);
  const [tz, setTz] = useState("UTC");
  useEffect(() => setTz(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"), []);

  return (
    <div className="panel-glow brackets relative p-6 sm:p-8 animate-fade-up">
      <div className="label-mono text-violet-soft">◆ {mode === "login" ? "System access" : "Player registration"}</div>
      <h1 className="mt-2 font-display text-2xl font-bold uppercase tracking-wide">
        {mode === "login" ? "Welcome back, Hunter" : "Awaken your System"}
      </h1>
      <p className="mt-1 text-sm text-muted">
        {mode === "login" ? "Sign in to continue your evolution." : "Create your hunter profile. Your real workouts become XP."}
      </p>

      <form action={action} className="mt-6 space-y-4">
        <input type="hidden" name="timezone" value={tz} />
        {mode === "register" && (
          <Field label="Hunter name">
            <input name="hunterName" required minLength={2} maxLength={24} className={inputCls} placeholder="e.g. Shadow Monarch" autoComplete="nickname" />
          </Field>
        )}
        <Field label="Email">
          <input name="email" type="email" required className={inputCls} placeholder="you@example.com" autoComplete="email" />
        </Field>
        <Field label="Password" hint={mode === "register" ? "At least 8 characters." : undefined}>
          <input name="password" type="password" required minLength={8} className={inputCls} autoComplete={mode === "login" ? "current-password" : "new-password"} />
        </Field>
        {state?.error && <Notice tone="danger">{state.error}</Notice>}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending && <Loader2 size={16} className="animate-spin" />}
          {mode === "login" ? "Enter the System" : "Awaken"}
        </Button>
      </form>

      {demoAvailable && (
        <form action={demoLoginAction} className="mt-3">
          <Button type="submit" variant="secondary" className="w-full">
            Explore the demo hunter
          </Button>
          <p className="mt-2 text-center text-[11px] text-dim">Pre-filled sample data, clearly marked as demo. Shared by everyone using it.</p>
        </form>
      )}

      <div className="mt-6 text-center text-sm text-muted">
        {mode === "login" ? (
          <>New hunter? <Link href="/register" className="text-violet-soft hover:underline">Create an account</Link></>
        ) : (
          <>Already awakened? <Link href="/login" className="text-violet-soft hover:underline">Sign in</Link></>
        )}
      </div>
    </div>
  );
}
