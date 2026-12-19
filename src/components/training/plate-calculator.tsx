"use client";

import { useState } from "react";
import { inputCls } from "@/components/ui";
import { platesPerSide } from "@/lib/utils/workout-math";
import { cn } from "@/lib/utils/cn";

const PLATE_STYLE: Record<string, { h: number; color: string }> = {
  "25": { h: 92, color: "#ef4444" },
  "20": { h: 92, color: "#3b82f6" },
  "15": { h: 80, color: "#eab308" },
  "10": { h: 68, color: "#22c55e" },
  "5": { h: 54, color: "#e5e7eb" },
  "2.5": { h: 44, color: "#a1a1aa" },
  "1.25": { h: 36, color: "#71717a" },
};

/** Shows which plates go on each side of the bar for a target weight. */
export function PlateCalculator({ initialKg }: { initialKg: number }) {
  const [target, setTarget] = useState(initialKg > 0 ? String(initialKg) : "60");
  const [bar, setBar] = useState(20);
  const total = Number(target) || 0;
  const res = platesPerSide(total, bar);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="label-mono mb-1 block">Total objetivo (kg)</span>
          <input className={cn(inputCls, "text-center tabular-nums")} inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value.replace(/[^\d.]/g, ""))} />
        </label>
        <div>
          <span className="label-mono mb-1 block">Barra</span>
          <div className="flex gap-1">
            {[20, 15, 10].map((b) => (
              <button key={b} type="button" onClick={() => setBar(b)} className={cn("flex-1 rounded-xl border py-2.5 text-sm transition", bar === b ? "border-violet/60 bg-violet/15 text-fg" : "border-line-strong text-muted hover:text-fg")}>{b} kg</button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex h-28 items-center justify-center rounded-xl border border-line bg-black/30 px-3" aria-label="Discos en un lado de la barra">
        <div className="h-2.5 w-16 rounded-l-full bg-zinc-500" />
        <div className="h-6 w-2 bg-zinc-400" />
        {res.perSide.length === 0 ? (
          <span className="ml-3 text-xs text-muted">Barra vacía</span>
        ) : res.perSide.map((p, i) => {
          const st = PLATE_STYLE[String(p)] ?? { h: 40, color: "#71717a" };
          return <div key={i} className="mx-[1px] w-3.5 rounded-sm shadow-[inset_0_0_0_1px_rgba(0,0,0,0.35)]" style={{ height: st.h, background: st.color }} title={`${p} kg`} />;
        })}
        <div className="h-2.5 w-10 rounded-r-full bg-zinc-500" />
      </div>

      <div className="text-center">
        <div className="label-mono">Cada lado</div>
        <div className="mt-1 font-display text-xl font-semibold">{res.perSide.length ? res.perSide.join(" + ") + " kg" : "Sin discos"}</div>
        <p className="mt-2 text-xs text-muted">
          Cargado: {res.loadedKg} kg{res.remainderKg > 0 ? ` · ${res.remainderKg} kg no se pueden cargar con discos estándar (25 → 1,25 kg)` : ""}
        </p>
      </div>
    </div>
  );
}
