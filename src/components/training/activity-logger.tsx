"use client";
import { ACTIVITY_SUBTYPE_LABEL } from "@/lib/game/constants";

import { useState } from "react";
import { Footprints, HeartPulse, Loader2, StretchHorizontal, Trash2 } from "lucide-react";
import { logActivityAction, deleteActivityAction } from "@/app/actions/training";
import { useGameAction } from "@/components/system/notifications";
import { Button, inputCls } from "@/components/ui";
import { cn, fmt } from "@/lib/utils/cn";

const SUBTYPES = {
  cardio: [["walk", "Caminar"], ["run", "Correr"], ["cycle", "Bici"], ["row", "Remo"], ["swim", "Nadar"], ["other", "Otro"]],
  mobility: [["stretching", "Estiramientos"], ["yoga", "Yoga"], ["mobility_flow", "Secuencia de movilidad"], ["foam_rolling", "Foam roller"]],
} as const;

export type ActivityRow = { id: string; type: string; subtype: string | null; durationMin: number; distanceKm: number | null; steps: number | null };

export function ActivityLogger({ today }: { today: ActivityRow[] }) {
  const { run, pending } = useGameAction();
  const [type, setType] = useState<"cardio" | "mobility" | "steps">("cardio");
  const [subtype, setSubtype] = useState("walk");
  const [minutes, setMinutes] = useState("");
  const [distance, setDistance] = useState("");
  const [steps, setSteps] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    run(
      () => logActivityAction({
        type, subtype: type === "steps" ? null : subtype, durationMin: Number(minutes) || 0,
        distanceKm: distance ? Number(distance) : null, steps: type === "steps" ? Number(steps) || null : null,
      }),
      { onSuccess: () => { setMinutes(""); setDistance(""); setSteps(""); } },
    );
  }

  const tabs = [
    { k: "cardio" as const, label: "Cardio", icon: HeartPulse, def: "walk" },
    { k: "mobility" as const, label: "Movilidad", icon: StretchHorizontal, def: "stretching" },
    { k: "steps" as const, label: "Pasos", icon: Footprints, def: "" },
  ];

  return (
    <div>
      <div className="mb-3 grid grid-cols-3 gap-1 rounded-xl border border-line bg-black/20 p-1">
        {tabs.map(({ k, label, icon: Icon, def }) => (
          <button key={k} type="button" onClick={() => { setType(k); setSubtype(def); }}
            className={cn("flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition", type === k ? "bg-white/[0.07] text-fg" : "text-dim hover:text-muted")}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="space-y-3">
        {type !== "steps" ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              {SUBTYPES[type].map(([k, label]) => (
                <button key={k} type="button" onClick={() => setSubtype(k)}
                  className={cn("rounded-full border px-3 py-1 text-xs transition", subtype === k ? "border-violet/50 bg-violet/15 text-fg" : "border-line-strong text-muted hover:text-fg")}>{label}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input className={inputCls} inputMode="decimal" placeholder="Minutos" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
              {type === "cardio" && <input className={inputCls} inputMode="decimal" placeholder="Distancia km (opc.)" value={distance} onChange={(e) => setDistance(e.target.value)} />}
            </div>
          </>
        ) : (
          <input className={inputCls} inputMode="numeric" placeholder="Pasos de hoy (del móvil o el reloj)" value={steps} onChange={(e) => setSteps(e.target.value.replace(/\D/g, ""))} />
        )}
        <Button type="submit" className="w-full" disabled={pending}>{pending && <Loader2 size={14} className="animate-spin" />} Registrar {type === "cardio" ? "cardio" : type === "mobility" ? "movilidad" : "pasos"}</Button>
      </form>
      {today.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {today.map((a) => (
            <li key={a.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-xs">
              <span className="capitalize text-muted">
                <span className="text-fg">{a.type === "steps" ? `${fmt(a.steps ?? 0)} pasos` : `${Math.round(a.durationMin)} min`}</span> · {a.subtype ? ACTIVITY_SUBTYPE_LABEL[a.subtype] ?? a.subtype : a.type === "steps" ? "pasos" : a.type}
                {a.distanceKm ? ` · ${a.distanceKm} km` : ""}
              </span>
              <button onClick={() => run(() => deleteActivityAction(a.id))} className="text-dim hover:text-danger" aria-label="Eliminar"><Trash2 size={13} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
