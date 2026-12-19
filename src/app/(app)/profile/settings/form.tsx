"use client";

import { useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { updateSettings, recalculateTargets, type SettingsInput } from "@/app/actions/profile";
import { useGameAction } from "@/components/system/notifications";
import { Button, Field, inputCls, Panel, SectionTitle } from "@/components/ui";
import { DAY_NAMES, EQUIPMENT, EXPERIENCE, GOALS } from "@/lib/game/constants";
import { cn } from "@/lib/utils/cn";

type S = Omit<SettingsInput, "age" | "heightCm" | "weightKg" | "calorieTarget" | "proteinTarget" | "carbTarget" | "fatTarget" | "sessionMinutes" | "stepTarget" | "sleepTargetHours"> & Record<"age" | "heightCm" | "weightKg" | "calorieTarget" | "proteinTarget" | "carbTarget" | "fatTarget" | "sessionMinutes" | "stepTarget" | "sleepTargetHours", string>;

export function SettingsForm({ initial }: { initial: SettingsInput }) {
  const { run, pending } = useGameAction();
  const str = (v: number | null) => (v == null ? "" : String(v));
  const [s, setS] = useState<S>({
    ...initial, age: str(initial.age), heightCm: str(initial.heightCm), weightKg: str(initial.weightKg), calorieTarget: str(initial.calorieTarget), proteinTarget: str(initial.proteinTarget),
    carbTarget: str(initial.carbTarget), fatTarget: str(initial.fatTarget), sessionMinutes: str(initial.sessionMinutes), stepTarget: str(initial.stepTarget), sleepTargetHours: str(initial.sleepTargetHours),
  });
  const set = <K extends keyof S>(k: K, v: S[K]) => setS((x) => ({ ...x, [k]: v }));
  const n = (v: string) => (v === "" ? null : Number(v));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    run(() => updateSettings({
      ...s, age: n(s.age), heightCm: n(s.heightCm), weightKg: n(s.weightKg), calorieTarget: n(s.calorieTarget), proteinTarget: n(s.proteinTarget), carbTarget: n(s.carbTarget), fatTarget: n(s.fatTarget),
      sessionMinutes: Number(s.sessionMinutes) || 60, stepTarget: Number(s.stepTarget) || 8000, sleepTargetHours: Number(s.sleepTargetHours) || 8,
      timezone: s.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
    }));
  }

  const numInput = (k: keyof S, label: string) => (
    <Field label={label}><input className={inputCls} inputMode="decimal" value={s[k] as string} onChange={(e) => set(k, e.target.value.replace(/[^\d.]/g, "") as S[typeof k])} /></Field>
  );

  return (
    <form onSubmit={submit} className="space-y-6">
      <Panel className="space-y-4">
        <SectionTitle kicker="Identidad" title="Cazador" />
        <Field label="Nombre de cazador"><input className={inputCls} value={s.hunterName} onChange={(e) => set("hunterName", e.target.value)} maxLength={24} /></Field>
        <div className="grid grid-cols-3 gap-3">{numInput("age", "Edad")}{numInput("heightCm", "Altura (cm)")}{numInput("weightKg", "Peso (kg)")}</div>
      </Panel>
      <Panel className="space-y-4">
        <SectionTitle kicker="Entrenamiento" title="Objetivos y horario" />
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Objetivo"><select className={inputCls} value={s.goal} onChange={(e) => set("goal", e.target.value)}>{Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Experience"><select className={inputCls} value={s.experience} onChange={(e) => set("experience", e.target.value)}>{Object.entries(EXPERIENCE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Nivel de actividad"><select className={inputCls} value={s.activityLevel} onChange={(e) => set("activityLevel", e.target.value as S["activityLevel"])}><option value="sedentary">Sedentario</option><option value="light">Ligero</option><option value="moderate">Moderado</option><option value="high">Alto</option></select></Field>
        </div>
        <div>
          <div className="label-mono mb-1.5">Días de entrenamiento</div>
          <div className="grid grid-cols-7 gap-1.5">
            {DAY_NAMES.map((d, i) => <button key={d} type="button" onClick={() => set("trainingDays", s.trainingDays.includes(i) ? s.trainingDays.filter((x) => x !== i) : [...s.trainingDays, i])} className={cn("rounded-lg border py-2 text-xs font-semibold", s.trainingDays.includes(i) ? "border-violet/60 bg-violet/15" : "border-line-strong text-dim")}>{d}</button>)}
          </div>
        </div>
        {numInput("sessionMinutes", "Duración de la sesión (min)")}
        <div>
          <div className="label-mono mb-1.5">Equipment</div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(EQUIPMENT).map(([k, v]) => <button key={k} type="button" onClick={() => set("equipment", s.equipment.includes(k) ? s.equipment.filter((x) => x !== k) : [...s.equipment, k])} className={cn("rounded-full border px-3 py-1 text-xs", s.equipment.includes(k) ? "border-violet/60 bg-violet/15" : "border-line-strong text-muted")}>{v}</button>)}
          </div>
        </div>
        <Field label="Lesiones / limitaciones"><textarea rows={2} className={inputCls} value={s.injuries ?? ""} onChange={(e) => set("injuries", e.target.value)} /></Field>
        <Field label="Preferencias de ejercicio"><textarea rows={2} className={inputCls} value={s.preferences ?? ""} onChange={(e) => set("preferences", e.target.value)} /></Field>
      </Panel>
      <Panel className="space-y-4">
        <SectionTitle kicker="Metas" title="Nutrición y metas diarias" action={<Button type="button" size="sm" variant="ghost" onClick={() => run(() => recalculateTargets(), { onSuccess: (t) => t && setS((x) => ({ ...x, calorieTarget: String(t.calories), proteinTarget: String(t.protein), carbTarget: String(t.carbs), fatTarget: String(t.fat) })) })}><RefreshCw size={13} /> Recalcular</Button>} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{numInput("calorieTarget", "Calorías")}{numInput("proteinTarget", "Proteína (g)")}{numInput("carbTarget", "Carbohidratos (g)")}{numInput("fatTarget", "Grasa (g)")}</div>
        <div className="grid grid-cols-2 gap-3">{numInput("stepTarget", "Pasos diarios")}{numInput("sleepTargetHours", "Objetivo de sueño (h)")}</div>
        <p className="text-xs text-dim">Las estimaciones usan la ecuación de Mifflin-St Jeor con ajustes moderados según el objetivo. Son un punto de partida, no consejo médico.</p>
      </Panel>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending && <Loader2 size={16} className="animate-spin" />} Save settings</Button>
    </form>
  );
}
