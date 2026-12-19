"use client";

import { useState } from "react";
import { Footprints, HeartPulse, Loader2, StretchHorizontal, Trash2 } from "lucide-react";
import { logActivityAction, deleteActivityAction } from "@/app/actions/training";
import { useGameAction } from "@/components/system/notifications";
import { Button, inputCls } from "@/components/ui";
import { cn, fmt } from "@/lib/utils/cn";

const SUBTYPES = {
  cardio: [["walk", "Walk"], ["run", "Run"], ["cycle", "Cycle"], ["row", "Row"], ["swim", "Swim"], ["other", "Other"]],
  mobility: [["stretching", "Stretching"], ["yoga", "Yoga"], ["mobility_flow", "Mobility flow"], ["foam_rolling", "Foam rolling"]],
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
    { k: "mobility" as const, label: "Mobility", icon: StretchHorizontal, def: "stretching" },
    { k: "steps" as const, label: "Steps", icon: Footprints, def: "" },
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
              <input className={inputCls} inputMode="decimal" placeholder="Minutes" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
              {type === "cardio" && <input className={inputCls} inputMode="decimal" placeholder="Distance km (opt.)" value={distance} onChange={(e) => setDistance(e.target.value)} />}
            </div>
          </>
        ) : (
          <input className={inputCls} inputMode="numeric" placeholder="Steps today (from your phone or watch)" value={steps} onChange={(e) => setSteps(e.target.value.replace(/\D/g, ""))} />
        )}
        <Button type="submit" className="w-full" disabled={pending}>{pending && <Loader2 size={14} className="animate-spin" />} Log {type}</Button>
      </form>
      {today.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {today.map((a) => (
            <li key={a.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-xs">
              <span className="capitalize text-muted">
                <span className="text-fg">{a.type === "steps" ? `${fmt(a.steps ?? 0)} steps` : `${Math.round(a.durationMin)} min`}</span> · {a.subtype?.replace("_", " ") ?? a.type}
                {a.distanceKm ? ` · ${a.distanceKm} km` : ""}
              </span>
              <button onClick={() => run(() => deleteActivityAction(a.id))} className="text-dim hover:text-danger" aria-label="Delete"><Trash2 size={13} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
