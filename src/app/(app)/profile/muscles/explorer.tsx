"use client";

import Link from "next/link";
import { useState } from "react";
import { MuscleMap } from "@/components/game/muscle-map";
import { Panel, ProgressBar, Stat, SectionTitle } from "@/components/ui";
import { BarSeries } from "@/components/charts";
import { MUSCLE_LABEL, type MuscleKey } from "@/lib/game/constants";
import type { LevelInfo } from "@/lib/game/levels";
import { cn, fmt } from "@/lib/utils/cn";
import { weeklyVolumeStatus } from "@/lib/utils/workout-math";

type MapMode = "level" | "week" | "recovery";

type M = { muscle: MuscleKey; xp: number; info: LevelInfo; totalVolume: number; totalSets: number; sessions: number; bestE1rm: number; lastTrainedAt: number | null };

function status(m: M) {
  if (!m.lastTrainedAt) return { label: "Sin entrenar", color: "#5b5b6b", tip: `Añade 2–3 ejercicios de ${MUSCLE_LABEL[m.muscle].toLowerCase()} a tus rutinas.` };
  const days = (Date.now() - m.lastTrainedAt) / 86400000;
  if (days < 2) return { label: "Recuperando", color: "#22d3ee", tip: "Entrenado en las últimas 48 h. Dale tiempo para recuperarse antes de volver a entrenarlo fuerte." };
  if (days <= 8) return { label: "Listo", color: "#34d399", tip: "Recuperado y listo para entrenar." };
  return { label: "Poco entrenado", color: "#fbbf24", tip: `Sin entrenar desde hace ${Math.floor(days)} días. La mayoría progresa mejor entrenando cada músculo 2 veces por semana.` };
}

export function MuscleExplorer({ initial, muscles, history, exercises, weekSets = {} }: { initial: MuscleKey | null; muscles: M[]; history: Record<string, { label: string; value: number }[]>; exercises: Record<string, { slug: string; name: string }[]>; weekSets?: Record<string, number> }) {
  const [sel, setSel] = useState<MuscleKey>(initial ?? ([...muscles].sort((a, b) => b.xp - a.xp)[0]?.muscle ?? "chest"));
  const [mode, setMode] = useState<MapMode>("level");
  const m = muscles.find((x) => x.muscle === sel)!;
  const st = status(m);
  const wk = weekSets[sel] ?? 0;
  const wkSt = weeklyVolumeStatus(wk);
  const mapData = muscles.map((x) => {
    if (mode === "week") {
      const n = weekSets[x.muscle] ?? 0;
      return { muscle: x.muscle, level: n ? Math.min(20, 1 + n) : 1, muted: n === 0, display: `${n} series · 7 días` };
    }
    if (mode === "recovery") {
      const s2 = status(x);
      return { muscle: x.muscle, level: s2.label === "Listo" ? 16 : 6, stale: s2.label === "Recuperando", muted: s2.label === "Sin entrenar", display: s2.label };
    }
    return { muscle: x.muscle, level: x.info.level, stale: status(x).label === "Undertrained" };
  });

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Panel glow className="self-start lg:col-span-2">
        <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl border border-line bg-black/20 p-1" role="tablist" aria-label="Map view">
          {([["level", "Nivel"], ["week", "Series · 7d"], ["recovery", "Recuperación"]] as const).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={mode === k} onClick={() => setMode(k)} className={cn("rounded-lg py-1.5 font-mono text-[10px] uppercase tracking-wider transition", mode === k ? "bg-violet/20 text-fg" : "text-dim hover:text-fg")}>{label}</button>
          ))}
        </div>
        <MuscleMap data={mapData} selected={sel} onSelect={setSel} />
        <div className="mt-4 flex flex-wrap justify-center gap-3 font-mono text-[10px] uppercase tracking-wider text-dim">
          {mode === "level" && <>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-violet/30" />Nivel bajo</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-violet" />Nivel alto</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-azure/40" />Undertrained</span>
          </>}
          {mode === "week" && <>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-white/10" />Sin series</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-violet/40" />Pocas series</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-violet" />Muchas series</span>
          </>}
          {mode === "recovery" && <>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-azure/40" />Recuperando</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-violet" />Listo</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-violet/40" />Undertrained</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-white/10" />Untrained</span>
          </>}
        </div>
      </Panel>

      <div className="space-y-6 lg:col-span-3">
        <Panel>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="label-mono" style={{ color: st.color }}>◆ {st.label}</div>
              <h2 className="font-display text-3xl font-bold uppercase">{MUSCLE_LABEL[sel]}</h2>
            </div>
            <div className="text-right"><div className="label-mono">Nivel</div><div className="font-display text-4xl font-bold">{m.info.level}</div></div>
          </div>
          <ProgressBar value={m.info.progress} className="mt-4" />
          <div className="mt-1 font-mono text-[10px] text-dim">{fmt(m.info.xpIntoLevel)} / {fmt(m.info.xpForNext)} XP · total {fmt(m.xp)} XP</div>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Volume" value={`${fmt(m.totalVolume)} kg`} />
            <Stat label="Series efectivas" value={fmt(m.totalSets)} />
            <Stat label="Sesiones" value={m.sessions} />
            <Stat label="Mejor 1RM est." value={m.bestE1rm ? `${m.bestE1rm.toFixed(0)} kg` : "—"} />
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs text-muted">
            <span>Últimos 7 días: <b className="text-fg">{wk} series efectivas</b></span>
            <span className="rounded-full px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider" style={{ color: wkSt.color, background: `${wkSt.color}1a` }}>{wkSt.label}</span>
          </div>
          <div className="mt-2 text-xs text-muted">Último entreno: {m.lastTrainedAt ? new Date(m.lastTrainedAt).toLocaleDateString("es-ES", { weekday: "short", month: "short", day: "numeric" }) : "nunca"}</div>
          <div className="mt-4 rounded-xl border px-4 py-3 text-sm" style={{ borderColor: `${st.color}44`, background: `${st.color}0d` }}>{st.tip}</div>
        </Panel>
        <Panel>
          <SectionTitle kicker="Historial" title="XP muscular por semana" />
          <BarSeries data={history[sel] ?? []} />
        </Panel>
        <Panel>
          <SectionTitle kicker="Entrénalo" title={`Ejercicios de ${MUSCLE_LABEL[sel].toLowerCase()}`} />
          <div className="flex flex-wrap gap-2">
            {(exercises[sel] ?? []).map((e) => <Link key={e.slug} href={`/training/library/${e.slug}`} className="rounded-lg border border-line-strong px-3 py-1.5 text-sm hover:border-violet/40">{e.name}</Link>)}
          </div>
        </Panel>
        <Panel>
          <SectionTitle kicker="Todos los grupos" title="Resumen de niveles" />
          <div className="grid gap-2 sm:grid-cols-2">
            {[...muscles].sort((a, b) => b.xp - a.xp).map((x) => (
              <button key={x.muscle} onClick={() => setSel(x.muscle)} className={cn("flex items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm transition", x.muscle === sel ? "bg-violet/10" : "hover:bg-white/[0.03]")}>
                <span className="w-24 text-muted">{MUSCLE_LABEL[x.muscle]}</span>
                <ProgressBar value={x.info.progress} height={4} />
                <span className="w-10 text-right font-mono text-xs">{x.info.level}</span>
              </button>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
