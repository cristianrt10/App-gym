"use client";

import Link from "next/link";
import { useState } from "react";
import { MuscleMap } from "@/components/game/muscle-map";
import { Panel, ProgressBar, Stat, SectionTitle } from "@/components/ui";
import { BarSeries } from "@/components/charts";
import { MUSCLE_LABEL, type MuscleKey } from "@/lib/game/constants";
import type { LevelInfo } from "@/lib/game/levels";
import { cn, fmt } from "@/lib/utils/cn";

type M = { muscle: MuscleKey; xp: number; info: LevelInfo; totalVolume: number; totalSets: number; sessions: number; bestE1rm: number; lastTrainedAt: number | null };

function status(m: M) {
  if (!m.lastTrainedAt) return { label: "Untrained", color: "#5b5b6b", tip: `Add 2–3 exercises for ${MUSCLE_LABEL[m.muscle].toLowerCase()} to your routines.` };
  const days = (Date.now() - m.lastTrainedAt) / 86400000;
  if (days < 2) return { label: "Recovering", color: "#22d3ee", tip: "Trained in the last 48 h. Give it time to recover before training it hard again." };
  if (days <= 8) return { label: "Ready", color: "#34d399", tip: "Recovered and ready to train." };
  return { label: "Undertrained", color: "#fbbf24", tip: `Not trained for ${Math.floor(days)} days. Most people progress best training each muscle 2× per week.` };
}

export function MuscleExplorer({ initial, muscles, history, exercises }: { initial: MuscleKey | null; muscles: M[]; history: Record<string, { label: string; value: number }[]>; exercises: Record<string, { slug: string; name: string }[]> }) {
  const [sel, setSel] = useState<MuscleKey>(initial ?? ([...muscles].sort((a, b) => b.xp - a.xp)[0]?.muscle ?? "chest"));
  const m = muscles.find((x) => x.muscle === sel)!;
  const st = status(m);

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Panel glow className="lg:col-span-2">
        <MuscleMap data={muscles.map((x) => ({ muscle: x.muscle, level: x.info.level, stale: status(x).label === "Undertrained" }))} selected={sel} onSelect={setSel} />
        <div className="mt-4 flex flex-wrap justify-center gap-3 font-mono text-[10px] uppercase tracking-wider text-dim">
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-violet/30" />Low level</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-violet" />High level</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-azure/40" />Undertrained</span>
        </div>
      </Panel>

      <div className="space-y-6 lg:col-span-3">
        <Panel>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="label-mono" style={{ color: st.color }}>◆ {st.label}</div>
              <h2 className="font-display text-3xl font-bold uppercase">{MUSCLE_LABEL[sel]}</h2>
            </div>
            <div className="text-right"><div className="label-mono">Level</div><div className="font-display text-4xl font-bold">{m.info.level}</div></div>
          </div>
          <ProgressBar value={m.info.progress} className="mt-4" />
          <div className="mt-1 font-mono text-[10px] text-dim">{fmt(m.info.xpIntoLevel)} / {fmt(m.info.xpForNext)} XP · total {fmt(m.xp)} XP</div>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Volume" value={`${fmt(m.totalVolume)} kg`} />
            <Stat label="Working sets" value={fmt(m.totalSets)} />
            <Stat label="Sessions" value={m.sessions} />
            <Stat label="Best e1RM" value={m.bestE1rm ? `${m.bestE1rm.toFixed(0)} kg` : "—"} />
          </div>
          <div className="mt-4 text-xs text-muted">Last trained: {m.lastTrainedAt ? new Date(m.lastTrainedAt).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : "never"}</div>
          <div className="mt-4 rounded-xl border px-4 py-3 text-sm" style={{ borderColor: `${st.color}44`, background: `${st.color}0d` }}>{st.tip}</div>
        </Panel>
        <Panel>
          <SectionTitle kicker="History" title="Muscle XP per week" />
          <BarSeries data={history[sel] ?? []} />
        </Panel>
        <Panel>
          <SectionTitle kicker="Train it" title={`Exercises for ${MUSCLE_LABEL[sel].toLowerCase()}`} />
          <div className="flex flex-wrap gap-2">
            {(exercises[sel] ?? []).map((e) => <Link key={e.slug} href={`/training/library/${e.slug}`} className="rounded-lg border border-line-strong px-3 py-1.5 text-sm hover:border-violet/40">{e.name}</Link>)}
          </div>
        </Panel>
        <Panel>
          <SectionTitle kicker="All groups" title="Levels overview" />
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
