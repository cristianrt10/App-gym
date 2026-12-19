"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Loader2, Sparkles } from "lucide-react";
import { saveOnboarding, type OnboardingInput } from "@/app/actions/profile";
import { Button, Field, inputCls, Notice } from "@/components/ui";
import { DAY_NAMES, EQUIPMENT, EXPERIENCE, GOALS } from "@/lib/game/constants";
import { SPLITS } from "@/lib/data/splits";
import { cn } from "@/lib/utils/cn";

const STEPS = ["Cuerpo", "Objetivo", "Horario", "Equipo", "Limitaciones", "Plan inicial"];

type Form = {
  age: string; sex: "male" | "female" | "unspecified"; heightCm: string; weightKg: string; bodyFatPct: string;
  experience: string; goal: string; activityLevel: "sedentary" | "light" | "moderate" | "high";
  trainingDays: number[]; sessionMinutes: string; equipment: string[]; injuries: string; preferences: string; starter: OnboardingInput["starter"];
};

export function Wizard({ hunterName, aiAvailable }: { hunterName: string; aiAvailable: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const [f, setF] = useState<Form>({
    age: "", sex: "unspecified", heightCm: "", weightKg: "", bodyFatPct: "", experience: "beginner", goal: "hypertrophy",
    activityLevel: "moderate", trainingDays: [1, 3, 5], sessionMinutes: "60", equipment: ["barbell", "dumbbell", "bench", "cable", "machine"],
    injuries: "", preferences: "", starter: "full_body",
  });
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((s) => ({ ...s, [k]: v }));
  const toggle = (k: "trainingDays" | "equipment", v: number | string) =>
    setF((s) => ({ ...s, [k]: (s[k] as (number | string)[]).includes(v) ? (s[k] as (number | string)[]).filter((x) => x !== v) : [...(s[k] as (number | string)[]), v] }));

  function validateStep(): string | null {
    if (step === 0) {
      if (!f.age || +f.age < 14 || +f.age > 100) return "Introduce una edad entre 14 y 100.";
      if (!f.heightCm || +f.heightCm < 120 || +f.heightCm > 230) return "Introduce tu altura en cm (120–230).";
      if (!f.weightKg || +f.weightKg < 30 || +f.weightKg > 300) return "Introduce tu peso en kg (30–300).";
      if (f.bodyFatPct && (+f.bodyFatPct < 3 || +f.bodyFatPct > 60)) return "La grasa corporal debe estar entre el 3 % y el 60 %, o déjala vacía.";
    }
    if (step === 2 && f.trainingDays.length === 0) return "Elige al menos un día de entrenamiento.";
    if (step === 3 && f.equipment.length === 0) return "Elige al menos una opción.";
    return null;
  }

  function next() {
    const err = validateStep();
    setError(err);
    if (!err) setStep((s) => Math.min(STEPS.length - 1, s + 1));
  }

  function submit() {
    setError(null);
    start(async () => {
      const res = await saveOnboarding({
        age: +f.age, sex: f.sex, heightCm: +f.heightCm, weightKg: +f.weightKg, bodyFatPct: f.bodyFatPct ? +f.bodyFatPct : null,
        experience: f.experience, goal: f.goal, activityLevel: f.activityLevel, trainingDays: f.trainingDays, sessionMinutes: +f.sessionMinutes,
        equipment: f.equipment, injuries: f.injuries || null, preferences: f.preferences || null, starter: f.starter,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      });
      if (!res.ok) return setError(res.error);
      setDone(true);
      setTimeout(() => router.push(f.starter === "ai" ? "/ai?tab=plan" : "/home"), 2600);
    });
  }

  if (done) return <Activated name={hunterName} />;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-8 text-center animate-fade-up">
        <div className="label-mono text-violet-soft">◆ Inicialización del sistema</div>
        <h1 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">Hola, {hunterName}.</h1>
        <p className="mt-2 text-sm text-muted">Responde unas preguntas para que el SISTEMA calibre tus misiones, metas y entrenamiento.</p>
      </div>

      <div className="mb-6 flex gap-1.5">
        {STEPS.map((s, i) => (
          <div key={s} className="flex-1">
            <div className={cn("h-1 rounded-full transition-all", i <= step ? "xp-fill" : "bg-white/10")} />
            <div className={cn("mt-1.5 hidden text-center font-mono text-[9px] uppercase tracking-wider sm:block", i === step ? "text-fg" : "text-dim")}>{s}</div>
          </div>
        ))}
      </div>

      <div className="panel-glow brackets relative p-6 sm:p-8">
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }}>
            {step === 0 && (
              <div className="space-y-4">
                <StepTitle n={1} title="Perfil físico" sub="Se usa para estimar tus metas de calorías y proteína. Puedes cambiarlo cuando quieras." />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Edad"><input inputMode="numeric" className={inputCls} value={f.age} onChange={(e) => set("age", e.target.value.replace(/\D/g, ""))} placeholder="28" /></Field>
                  <Field label="Sexo (para las estimaciones)">
                    <select className={inputCls} value={f.sex} onChange={(e) => set("sex", e.target.value as Form["sex"])}>
                      <option value="unspecified">Prefiero no decirlo</option><option value="male">Hombre</option><option value="female">Mujer</option>
                    </select>
                  </Field>
                  <Field label="Altura (cm)"><input inputMode="decimal" className={inputCls} value={f.heightCm} onChange={(e) => set("heightCm", e.target.value)} placeholder="178" /></Field>
                  <Field label="Peso (kg)"><input inputMode="decimal" className={inputCls} value={f.weightKg} onChange={(e) => set("weightKg", e.target.value)} placeholder="76" /></Field>
                  <Field label="Grasa corporal % (opcional)" className="col-span-2"><input inputMode="decimal" className={inputCls} value={f.bodyFatPct} onChange={(e) => set("bodyFatPct", e.target.value)} placeholder="Déjalo vacío si no lo sabes" /></Field>
                </div>
              </div>
            )}
            {step === 1 && (
              <div className="space-y-5">
                <StepTitle n={2} title="Objetivo" sub="Tu objetivo principal define el volumen de entrenamiento, las misiones y la nutrición." />
                <Choice options={Object.entries(GOALS)} value={f.goal} onChange={(v) => set("goal", v)} />
                <div className="label-mono">Experiencia entrenando</div>
                <Choice options={Object.entries(EXPERIENCE)} value={f.experience} onChange={(v) => set("experience", v)} cols={1} />
                <div className="label-mono">Actividad diaria fuera del entreno</div>
                <Choice options={[["sedentary", "Casi siempre sentado"], ["light", "Poco activo"], ["moderate", "Moderadamente activo"], ["high", "Trabajo muy activo"]]} value={f.activityLevel} onChange={(v) => set("activityLevel", v as Form["activityLevel"])} />
              </div>
            )}
            {step === 2 && (
              <div className="space-y-5">
                <StepTitle n={3} title="Horario" sub="Los días de descanso tienen misiones de recuperación en lugar de entrenamiento." />
                <div className="grid grid-cols-7 gap-1.5">
                  {DAY_NAMES.map((d, i) => (
                    <button key={d} type="button" onClick={() => toggle("trainingDays", i)}
                      className={cn("rounded-xl border py-3 font-display text-sm font-semibold transition", f.trainingDays.includes(i) ? "border-violet/60 bg-violet/15 text-fg glow-violet" : "border-line-strong text-dim hover:text-muted")}>
                      {d}
                    </button>
                  ))}
                </div>
                <div className="text-xs text-muted">{f.trainingDays.length} días de entreno · {7 - f.trainingDays.length} días de descanso por semana</div>
                <Field label="Duración de la sesión (minutos)">
                  <input type="range" min={20} max={120} step={5} value={f.sessionMinutes} onChange={(e) => set("sessionMinutes", e.target.value)} className="w-full accent-violet-500" />
                  <div className="mt-1 font-display text-lg">{f.sessionMinutes} min</div>
                </Field>
              </div>
            )}
            {step === 3 && (
              <div className="space-y-4">
                <StepTitle n={4} title="Equipo disponible" sub="Los planes y sustituciones solo usan lo que tienes." />
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(EQUIPMENT).map(([k, label]) => (
                    <button key={k} type="button" onClick={() => toggle("equipment", k)}
                      className={cn("flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-sm transition", f.equipment.includes(k) ? "border-violet/60 bg-violet/10" : "border-line-strong text-muted hover:text-fg")}>
                      {label}{f.equipment.includes(k) && <Check size={14} className="text-violet-soft" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {step === 4 && (
              <div className="space-y-4">
                <StepTitle n={5} title="Limitaciones y preferencias" sub="SYSTEM AI nunca programará ejercicios que carguen una zona lesionada." />
                <Field label="Lesiones o limitaciones físicas">
                  <textarea rows={3} className={inputCls} value={f.injuries} onChange={(e) => set("injuries", e.target.value)} placeholder="p. ej. Pinzamiento en el hombro izquierdo: me duele el press por encima de la cabeza" />
                </Field>
                <Field label="Preferencias de ejercicio">
                  <textarea rows={3} className={inputCls} value={f.preferences} onChange={(e) => set("preferences", e.target.value)} placeholder="p. ej. Me encanta el peso muerto, no me gusta correr, prefiero mancuernas" />
                </Field>
                <Notice tone="info">Si tienes una afección médica o una lesión reciente, consulta a un profesional cualificado antes de empezar un programa nuevo.</Notice>
              </div>
            )}
            {step === 5 && (
              <div className="space-y-4">
                <StepTitle n={6} title="Plan inicial" sub="Elige ahora una rutina probada: podrás editarlo todo más tarde." />
                <div className="space-y-2">
                  {SPLITS.map((s) => (
                    <PlanOption key={s.key} active={f.starter === s.key} onClick={() => set("starter", s.key as Form["starter"])} title={s.name} meta={s.daysPerWeek} body={s.description} />
                  ))}
                  <PlanOption active={f.starter === "ai"} onClick={() => aiAvailable && set("starter", "ai")} disabled={!aiAvailable}
                    title="Generar con SYSTEM AI" meta={aiAvailable ? "Personalizado" : "Desconectada"} body={aiAvailable ? "Un plan hecho a medida de tu objetivo, horario, equipo y limitaciones, con explicaciones." : "Añade ANTHROPIC_API_KEY para activar los planes generados por IA."} icon={<Sparkles size={14} />} />
                  <PlanOption active={f.starter === "none"} onClick={() => set("starter", "none")} title="Lo crearé yo" meta="Personalizado" body="Empieza con la lista de rutinas vacía y usa el creador de entrenamientos." />
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {error && <Notice tone="danger" className="mt-5">{error}</Notice>}

        <div className="mt-8 flex items-center justify-between">
          <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || pending}><ArrowLeft size={16} /> Atrás</Button>
          {step < STEPS.length - 1 ? (
            <Button onClick={next}>Continuar <ArrowRight size={16} /></Button>
          ) : (
            <Button onClick={submit} disabled={pending}>{pending ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} Activar Sistema</Button>
          )}
        </div>
      </div>
    </div>
  );
}

function StepTitle({ n, title, sub }: { n: number; title: string; sub: string }) {
  return (
    <div className="mb-2">
      <div className="label-mono">Paso {n} / {STEPS.length}</div>
      <h2 className="mt-1 font-display text-xl font-semibold">{title}</h2>
      <p className="mt-0.5 text-sm text-muted">{sub}</p>
    </div>
  );
}

function Choice({ options, value, onChange, cols = 2 }: { options: [string, string][]; value: string; onChange: (v: string) => void; cols?: number }) {
  return (
    <div className={cn("grid gap-2", cols === 2 ? "grid-cols-2" : "grid-cols-1")}>
      {options.map(([k, label]) => (
        <button key={k} type="button" onClick={() => onChange(k)}
          className={cn("rounded-xl border px-3 py-2.5 text-left text-sm transition", value === k ? "border-violet/60 bg-violet/10 text-fg" : "border-line-strong text-muted hover:text-fg")}>
          {label}
        </button>
      ))}
    </div>
  );
}

function PlanOption({ active, onClick, title, meta, body, disabled, icon }: { active: boolean; onClick: () => void; title: string; meta: string; body: string; disabled?: boolean; icon?: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className={cn("w-full rounded-xl border p-3.5 text-left transition disabled:opacity-40", active ? "border-violet/60 bg-violet/10" : "border-line-strong hover:border-white/20")}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-display font-semibold">{icon}{title}</div>
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted">{meta}</span>
      </div>
      <p className="mt-1 text-xs text-muted">{body}</p>
    </button>
  );
}

function Activated({ name }: { name: string }) {
  const lines = ["SISTEMA ACTIVADO.", `HOLA, ${name.toUpperCase()}.`, "TUS MISIONES DIARIAS ESTÁN LISTAS.", "TU EVOLUCIÓN EMPIEZA AHORA."];
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setShown((s) => Math.min(lines.length, s + 1)), 550);
    return () => clearInterval(t);
  }, [lines.length]);
  return (
    <div className="flex min-h-[70dvh] items-center justify-center">
      <div className="panel-glow brackets relative w-full max-w-md overflow-hidden px-8 py-12 text-center">
        <div className="pointer-events-none absolute inset-x-0 h-1/3 bg-gradient-to-b from-transparent via-violet/10 to-transparent animate-scan" />
        {lines.slice(0, shown).map((l, i) => (
          <motion.div key={l} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={cn("font-display tracking-[0.2em]", i === 0 ? "text-gradient text-2xl font-bold" : "mt-3 text-sm text-muted")}>
            {l}
          </motion.div>
        ))}
      </div>
    </div>
  );
}
