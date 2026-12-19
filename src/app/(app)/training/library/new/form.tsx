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
        <Field label="Name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} placeholder="e.g. Landmine press" /></Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Category">
            <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
              <option value="strength">Strength</option><option value="cardio">Cardio</option><option value="mobility">Mobility</option>
            </select>
          </Field>
          <Field label="Equipment">
            <select className={inputCls} value={equipment} onChange={(e) => setEquipment(e.target.value)}>
              {Object.entries(EQUIPMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Difficulty">
            <select className={inputCls} value={difficulty} onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}>
              <option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
            </select>
          </Field>
        </div>
        {(["primary", "secondary"] as const).map((kind) => {
          const list = kind === "primary" ? primary : secondary;
          const set = kind === "primary" ? setPrimary : setSecondary;
          return (
            <div key={kind}>
              <div className="label-mono mb-1.5">{kind} muscles</div>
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
        <Field label="Instructions" hint="One step per line."><textarea rows={4} className={inputCls} value={instructions} onChange={(e) => setInstructions(e.target.value)} /></Field>
        <Field label="Demonstration video (optional)" hint="A YouTube or Vimeo link you trust. Must be https://."><input className={inputCls} value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://" /></Field>
        <Button type="submit" disabled={pending} className="w-full">{pending && <Loader2 size={14} className="animate-spin" />} Create exercise</Button>
      </form>
    </Panel>
  );
}
