"use client";

import { motion, AnimatePresence } from "motion/react";
import { Check, Dumbbell, Flame, HeartPulse, Loader2, Moon, Footprints, Salad, StretchHorizontal, Swords, CalendarCheck } from "lucide-react";
import { useState } from "react";
import { claimMissionAction } from "@/app/actions/missions";
import { useGameAction } from "@/components/system/notifications";
import { ProgressBar } from "@/components/ui";
import { cn, fmt } from "@/lib/utils/cn";

export type MissionItem = {
  id: string;
  code: string;
  period: string;
  title: string;
  description: string;
  category: string;
  xpReward: number;
  attribute: string | null;
  target: number;
  unit: string;
  status: string;
  progress: number;
  complete: boolean;
};

const ICONS: Record<string, React.ComponentType<{ size?: number }>> = {
  training: Dumbbell, nutrition: Salad, cardio: HeartPulse, mobility: StretchHorizontal, recovery: Moon, consistency: CalendarCheck, strength: Swords,
};
const ACCENT: Record<string, string> = {
  training: "#a78bfa", nutrition: "#34d399", cardio: "#60a5fa", mobility: "#f472b6", recovery: "#2dd4bf", consistency: "#fbbf24", strength: "#f97316",
};

export function MissionCard({ m, index }: { m: MissionItem; index?: number }) {
  const { run, pending } = useGameAction();
  const [burst, setBurst] = useState(false);
  const Icon = m.code === "STEPS" ? Footprints : ICONS[m.category] ?? Flame;
  const accent = ACCENT[m.category] ?? "#a78bfa";
  const claimed = m.status === "claimed";
  const pct = Math.min(1, m.progress / m.target);
  const num = typeof index === "number" ? String(index + 1).padStart(2, "0") : null;

  return (
    <motion.div
      layout
      className={cn("relative overflow-hidden rounded-2xl border p-4 transition-colors", claimed ? "border-line bg-white/[0.015] opacity-60" : m.complete ? "border-gold/40 bg-gold/[0.04]" : "border-line bg-surface/60")}
    >
      <AnimatePresence>
        {burst && (
          <motion.div initial={{ opacity: 0.8, scale: 0.2 }} animate={{ opacity: 0, scale: 3 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}
            className="pointer-events-none absolute right-8 top-1/2 h-24 w-24 -translate-y-1/2 rounded-full bg-gold/40 blur-xl" onAnimationComplete={() => setBurst(false)} />
        )}
      </AnimatePresence>
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: `${accent}18`, color: accent }}>
          <Icon size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-dim">
            {num && <span>Mission {num}</span>}
            {m.period !== "daily" && <span style={{ color: accent }}>{m.period}</span>}
            {m.attribute && <span>· {m.attribute}</span>}
          </div>
          <div className={cn("mt-0.5 font-display text-[15px] font-semibold leading-snug", claimed && "line-through decoration-white/30")}>{m.title}</div>
          <p className="mt-0.5 text-xs text-muted">{m.description}</p>
          <div className="mt-3 flex items-center gap-3">
            <ProgressBar value={pct} height={5} color={m.complete ? "#fbbf24" : accent} />
            <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted">
              {fmt(Math.min(m.progress, m.target))}/{fmt(m.target)} {m.unit}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <div className="font-display text-sm font-bold text-violet-soft">+{m.xpReward} XP</div>
          {claimed ? (
            <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-success"><Check size={12} /> Claimed</span>
          ) : m.complete ? (
            <button
              disabled={pending}
              onClick={() => run(() => claimMissionAction(m.id), { onSuccess: () => setBurst(true) })}
              className="rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-black shadow-[0_0_18px_rgba(251,191,36,0.45)] transition hover:brightness-110 disabled:opacity-50"
            >
              {pending ? <Loader2 size={12} className="animate-spin" /> : "Claim"}
            </button>
          ) : (
            <span className="font-mono text-[10px] uppercase tracking-wider text-dim">{Math.round(pct * 100)}%</span>
          )}
        </div>
      </div>
    </motion.div>
  );
}
