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
      <div className="label-mono text-violet-soft">◆ {mode === "login" ? "Acceso al sistema" : "Registro de jugador"}</div>
      <h1 className="mt-2 font-display text-2xl font-bold uppercase tracking-wide">
        {mode === "login" ? "Bienvenido de nuevo, cazador" : "Despierta tu Sistema"}
      </h1>
      <p className="mt-1 text-sm text-muted">
        {mode === "login" ? "Inicia sesión para continuar tu evolución." : "Crea tu perfil de cazador. Tus entrenamientos reales se convierten en XP."}
      </p>

      <form action={action} className="mt-6 space-y-4">
        <input type="hidden" name="timezone" value={tz} />
        {mode === "register" && (
          <Field label="Nombre de cazador">
            <input name="hunterName" required minLength={2} maxLength={24} className={inputCls} placeholder="p. ej. Monarca de las Sombras" autoComplete="nickname" />
          </Field>
        )}
        <Field label="Email">
          <input name="email" type="email" required className={inputCls} placeholder="tu@ejemplo.com" autoComplete="email" />
        </Field>
        <Field label="Contraseña" hint={mode === "register" ? "Al menos 8 caracteres." : undefined}>
          <input name="password" type="password" required minLength={8} className={inputCls} autoComplete={mode === "login" ? "current-password" : "new-password"} />
        </Field>
        {state?.error && <Notice tone="danger">{state.error}</Notice>}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending && <Loader2 size={16} className="animate-spin" />}
          {mode === "login" ? "Entrar en el Sistema" : "Despertar"}
        </Button>
      </form>

      {demoAvailable && (
        <form action={demoLoginAction} className="mt-3">
          <Button type="submit" variant="secondary" className="w-full">
            Explorar el cazador de demo
          </Button>
          <p className="mt-2 text-center text-[11px] text-dim">Datos de ejemplo precargados y marcados claramente como demo. Lo comparte todo el que lo usa.</p>
        </form>
      )}

      <div className="mt-6 text-center text-sm text-muted">
        {mode === "login" ? (
          <>¿Cazador nuevo? <Link href="/register" className="text-violet-soft hover:underline">Crea una cuenta</Link></>
        ) : (
          <>¿Ya has despertado? <Link href="/login" className="text-violet-soft hover:underline">Inicia sesión</Link></>
        )}
      </div>
    </div>
  );
}
