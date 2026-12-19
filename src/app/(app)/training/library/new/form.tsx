"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { createExerciseAction } from "@/app/actions/training";
import { useGameAction } from "@/components/system/notifications";
import { Button, Field, inputCls, Panel } from "@/components/ui";
import { EQUIPMENT, MUSCLES, MUSCLE_LABEL, type MuscleKey } from "@/lib/game/constants";
import { cn } from "@/lib/utils/cn";

export function CustomExerciseForm() {
  const router = useRouter();
  const { run, pending } = useGameAction();
  const [name, setName] = useState("");
  const [category, setCategory] = useState<"strength" | "cardio" | "mobility">("strength");
  const [primary, setPrimary] = useState<MuscleKey[]>([]);
  const [secondary, setSecondary] = useState<MuscleKey[]>([]);
  const [equipment, setEquipment] = useState("dumbbell");
  const [difficulty, setDifficulty] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [instructions, setInstructions] = useState("");
  const [videoUrl, setVideoUrl] = useState("");

  const toggle = (list: MuscleKey[], set: (v: MuscleKey[]) => void, m: MuscleKey) => set(list.includes(m) ? list.filter((x) => x !== m) : [...list, m]);

  return (
    <Panel>
      <form className="space-y-5" onSubmit={(e) => {
        e.preventDefault();
        run(() => createExerciseAction({ name, category, primary, secondary, equipment, difficulty, instructions, videoUrl: videoUrl || null }), { onSuccess: (slug) => slug && router.push(`/training/library/${slug}`) });
      }}>
        <Field label="Nombre"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} placeholder="p. ej. Press landmine" /></Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Categoría">
            <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
              <option value="strength">Fuerza</option><option value="cardio">Cardio</option><option value="mobility">Movilidad</option>
            </select>
          </Field>
          <Field label="Material">
            <select className={inputCls} value={equipment} onChange={(e) => setEquipment(e.target.value)}>
              {Object.entries(EQUIPMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Dificultad">
            <select className={inputCls} value={difficulty} onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}>
              <option value="beginner">Principiante</option><option value="intermediate">Intermedio</option><option value="advanced">Avanzado</option>
            </select>
          </Field>
        </div>
        {(["primary", "secondary"] as const).map((kind) => {
          const list = kind === "primary" ? primary : secondary;
          const set = kind === "primary" ? setPrimary : setSecondary;
          return (
            <div key={kind}>
              <div className="label-mono mb-1.5">Músculos {kind === "primary" ? "principales" : "secundarios"}</div>
              <div className="flex flex-wrap gap-1.5">
                {MUSCLES.map((m) => (
                  <button key={m} type="button" onClick={() => toggle(list, set, m)}
                    className={cn("rounded-full border px-3 py-1 text-xs transition", list.includes(m) ? (kind === "primary" ? "border-violet/60 bg-violet/15" : "border-azure/50 bg-azure/10") : "border-line-strong text-muted")}>
                    {MUSCLE_LABEL[m]}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        <Field label="Instrucciones" hint="Un paso por línea."><textarea rows={4} className={inputCls} value={instructions} onChange={(e) => setInstructions(e.target.value)} /></Field>
        <Field label="Vídeo de demostración (opcional)" hint="Un enlace de YouTube o Vimeo de confianza. Debe empezar por https://."><input className={inputCls} value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://" /></Field>
        <Button type="submit" disabled={pending} className="w-full">{pending && <Loader2 size={14} className="animate-spin" />} Crear ejercicio</Button>
      </form>
    </Panel>
  );
}
