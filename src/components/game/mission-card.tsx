"use client";
import { ATTRIBUTE_META, type AttributeKey } from "@/lib/game/constants";

import { motion, AnimatePresence } from "motion/react";
import { Check, Dumbbell, Flame, HeartPulse, Loader2, Moon, Footprints, Salad, StretchHorizontal, Swords, CalendarCheck, Crown, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { claimMissionAction } from "@/app/actions/missions";
import { useGameAction } from "@/components/system/notifications";
import { ProgressBar } from "@/components/ui";
import { cn, fmt } from "@/lib/utils/cn";
import { FloatingXp, ParticleBurst, haptic } from "@/components/fx";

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
  /** Extra progress text when numbers alone don't tell the story (e.g. calorie window). */
  detail?: string;
  /** Set when a recovery check-in has adapted this mission. */
  alert?: string;
};

const ICONS: Record<string, React.ComponentType<{ size?: number }>> = {
  training: Dumbbell, nutrition: Salad, cardio: HeartPulse, mobility: StretchHorizontal, recovery: Moon, consistency: CalendarCheck, strength: Swords, bonus: Crown,
};
const ACCENT: Record<string, string> = {
  training: "#a78bfa", nutrition: "#34d399", cardio: "#60a5fa", mobility: "#f472b6", recovery: "#2dd4bf", consistency: "#fbbf24", strength: "#f97316", bonus: "#c084fc",
};

const PERIOD_LABEL: Record<string, string> = { daily: "diaria", weekly: "semanal", special: "especial" };

export function MissionCard({ m, index }: { m: MissionItem; index?: number }) {
  const { run, pending } = useGameAction();
  const [burst, setBurst] = useState(false);
  const Icon = m.alert ? ShieldAlert : m.code === "STEPS" ? Footprints : ICONS[m.category] ?? Flame;
  const accent = m.alert ? "#2dd4bf" : ACCENT[m.category] ?? "#a78bfa";
  const bonus = m.category === "bonus";
  const claimed = m.status === "claimed";
  const pct = Math.min(1, m.progress / m.target);
  const num = typeof index === "number" ? String(index + 1).padStart(2, "0") : null;

  return (
    <motion.div
      layout
      className={cn("relative overflow-hidden rounded-2xl border p-4 transition-colors", claimed ? "border-line bg-white/[0.015] opacity-60" : m.complete ? "border-gold/40 bg-gradient-to-br from-gold/[0.07] to-transparent animate-ready" : bonus ? "border-violet-400/30 bg-gradient-to-br from-violet-500/[0.07] to-transparent" : m.alert ? "border-teal-400/30 bg-teal-400/[0.04]" : "border-line bg-surface/60 hover:border-line-strong")}
    >
      <AnimatePresence>
        {burst && (
          <motion.div key="burst" initial={{ opacity: 1 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-0">
            <motion.div initial={{ opacity: 0.8, scale: 0.2 }} animate={{ opacity: 0, scale: 3 }} transition={{ duration: 1.15 }}
              className="absolute right-8 top-1/2 h-24 w-24 -translate-y-1/2 rounded-full bg-gold/40 blur-xl" onAnimationComplete={() => setBurst(false)} />
            <div className="absolute right-0 top-0 h-full w-28"><ParticleBurst color="#fbbf24" count={14} radius={70} /></div>
            <FloatingXp amount={m.xpReward} />
          </motion.div>
        )}
      </AnimatePresence>
      {/* category accent rail */}
      {!claimed && <span className="absolute inset-y-3 left-0 w-[2px] rounded-full" style={{ background: m.complete ? "#fbbf24" : accent, opacity: m.complete ? 0.9 : 0.5 }} />}
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: `${accent}18`, color: accent, boxShadow: `inset 0 0 0 1px ${accent}26` }}>
          <Icon size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-dim">
            {num && <span>Misión {num}</span>}
            {bonus ? <span style={{ color: accent }}>Bonus</span> : m.period !== "daily" && <span style={{ color: accent }}>{PERIOD_LABEL[m.period] ?? m.period}</span>}
            {m.alert && <span style={{ color: accent }}>Adaptada</span>}
            {m.attribute && <span>· {ATTRIBUTE_META[m.attribute as AttributeKey]?.short ?? m.attribute}</span>}
          </div>
          <div className={cn("mt-0.5 font-display text-[15px] font-semibold leading-snug", claimed && "line-through decoration-white/30")}>{m.title}</div>
          <p className="mt-0.5 text-xs text-muted">{m.description}</p>
          <div className="mt-3 flex items-center gap-3">
            <ProgressBar value={pct} height={5} color={m.complete ? "#fbbf24" : accent} />
            <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted">
              {fmt(Math.min(m.progress, m.target))}/{fmt(m.target)} {m.unit}
            </span>
          </div>
          {m.detail && !claimed && <div className="mt-1 font-mono text-[10px] text-dim">{m.detail}</div>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <div className="font-display text-sm font-bold text-violet-soft">+{m.xpReward} XP</div>
          {claimed ? (
            <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-success"><Check size={12} /> Reclamada</span>
          ) : m.complete ? (
            <button
              disabled={pending}
              onClick={() => { haptic(15); run(() => claimMissionAction(m.id), { onSuccess: () => setBurst(true) }); }}
              className="min-h-8 min-w-16 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-black shadow-[0_0_18px_rgba(251,191,36,0.45)] transition hover:brightness-110 disabled:opacity-50"
            >
              {pending ? <Loader2 size={12} className="animate-spin" /> : "Reclamar"}
            </button>
          ) : (
            <span className="font-mono text-[10px] uppercase tracking-wider text-dim">{Math.round(pct * 100)}%</span>
          )}
        </div>
      </div>
    </motion.div>
  );
}
