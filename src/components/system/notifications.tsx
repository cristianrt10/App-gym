"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { Award, ChevronsUp, Flame, Sparkles, Swords, Target, TriangleAlert, Trophy, X, Zap } from "lucide-react";
import type { ActionResult, GameEvent } from "@/lib/game/types";
import { rankDef } from "@/lib/game/levels";
import { MUSCLE_LABEL, type MuscleKey, ATTRIBUTE_META, type AttributeKey } from "@/lib/game/constants";
import { RankBadge } from "@/components/game/rank-badge";

type Toast = { id: number; icon: ReactNode; kicker: string; title: string; body?: string; accent: string };
type Overlay = { kind: "level"; level: number } | { kind: "rank"; rank: string };

type Ctx = {
  push: (events: GameEvent[]) => void;
  error: (message: string) => void;
  notify: (title: string, body?: string) => void;
};

const SystemCtx = createContext<Ctx | null>(null);

export function useSystem() {
  const c = useContext(SystemCtx);
  if (!c) throw new Error("useSystem outside provider");
  return c;
}

/** Run a server action that returns ActionResult; plays its events and refreshes server data. */
export function useGameAction() {
  const sys = useSystem();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = useCallback(
    <T,>(fn: () => Promise<ActionResult<T>>, opts: { onSuccess?: (data?: T) => void; refresh?: boolean } = {}) => {
      startTransition(async () => {
        try {
          const res = await fn();
          if (!res.ok) {
            sys.error(res.error);
            return;
          }
          sys.push(res.events);
          opts.onSuccess?.(res.data);
          if (opts.refresh !== false) router.refresh();
        } catch (e) {
          sys.error(e instanceof Error && e.message !== "UNAUTHORIZED" ? e.message : "Something went wrong. Please try again.");
        }
      });
    },
    [router, sys],
  );
  return { run, pending };
}

let seq = 1;

function toToast(e: GameEvent): Toast | null {
  const id = seq++;
  switch (e.type) {
    case "xp":
      return { id, icon: <Zap size={16} />, kicker: "XP gained", title: `+${e.amount} XP`, body: e.label, accent: "#a78bfa" };
    case "mission":
      return { id, icon: <Target size={16} />, kicker: "Mission completed", title: e.title, body: `Reward: +${e.xp} XP`, accent: "#60a5fa" };
    case "achievement":
      return { id, icon: <Trophy size={16} />, kicker: "Achievement unlocked", title: e.title, body: `+${e.xp} XP`, accent: "#fbbf24" };
    case "pr":
      return { id, icon: <Flame size={16} />, kicker: "Personal record", title: e.exercise, body: e.detail, accent: "#f472b6" };
    case "attribute_up": {
      const meta = ATTRIBUTE_META[e.key as AttributeKey];
      return { id, icon: <ChevronsUp size={16} />, kicker: "Attribute increased", title: `${e.key} → Lv. ${e.level}`, body: meta?.name, accent: meta?.color ?? "#a78bfa" };
    }
    case "muscle_up":
      return { id, icon: <Swords size={16} />, kicker: "Muscle progression", title: `${MUSCLE_LABEL[e.muscle as MuscleKey] ?? e.muscle} → Lv. ${e.level}`, accent: "#22d3ee" };
    case "info":
      return { id, icon: <Sparkles size={16} />, kicker: "System", title: e.title, body: e.body, accent: "#a78bfa" };
    default:
      return null;
  }
}

export function SystemProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [overlays, setOverlays] = useState<Overlay[]>([]);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
    const tm = timers.current.get(id);
    if (tm) clearTimeout(tm);
    timers.current.delete(id);
  }, []);

  const addToasts = useCallback(
    (list: Toast[]) => {
      list.forEach((t, i) => {
        setTimeout(() => {
          setToasts((cur) => [...cur.slice(-3), t]);
          timers.current.set(t.id, setTimeout(() => dismiss(t.id), 4200));
        }, i * 350);
      });
    },
    [dismiss],
  );

  const push = useCallback(
    (events: GameEvent[]) => {
      // Only surface a few attribute XP ticks; level/rank get full-screen moments.
      const list = events.map(toToast).filter((t): t is Toast => !!t);
      addToasts(list);
      const ov: Overlay[] = [];
      for (const e of events) {
        if (e.type === "level_up") ov.push({ kind: "level", level: e.level });
        if (e.type === "rank_up") ov.push({ kind: "rank", rank: e.rank });
      }
      if (ov.length) setOverlays((o) => [...o, ...ov]);
    },
    [addToasts],
  );

  const error = useCallback(
    (message: string) => addToasts([{ id: seq++, icon: <TriangleAlert size={16} />, kicker: "System warning", title: message, accent: "#f87171" }]),
    [addToasts],
  );
  const notify = useCallback(
    (title: string, body?: string) => addToasts([{ id: seq++, icon: <Sparkles size={16} />, kicker: "System", title, body, accent: "#a78bfa" }]),
    [addToasts],
  );

  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);

  const current = overlays[0];

  return (
    <SystemCtx.Provider value={{ push, error, notify }}>
      {children}

      {/* Toast stack */}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[70] flex flex-col items-center gap-2 px-3 sm:right-4 sm:left-auto sm:items-end">
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              className="pointer-events-auto w-full max-w-sm"
            >
              <div className="panel-glow flex items-start gap-3 overflow-hidden px-4 py-3 shadow-2xl">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: `${t.accent}1f`, color: t.accent }}>
                  {t.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em]" style={{ color: t.accent }}>
                    {t.kicker}
                  </div>
                  <div className="truncate font-display text-[15px] font-semibold">{t.title}</div>
                  {t.body && <div className="mt-0.5 line-clamp-2 text-xs text-muted">{t.body}</div>}
                </div>
                <button onClick={() => dismiss(t.id)} className="text-dim hover:text-fg" aria-label="Dismiss">
                  <X size={14} />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Level-up / rank-up overlay */}
      <AnimatePresence>
        {current && (
          <motion.div
            key={current.kind === "level" ? `l${current.level}` : `r${current.rank}`}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 px-6 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOverlays((o) => o.slice(1))}
          >
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 18, delay: 0.1 }}
              className="panel-glow brackets relative w-full max-w-sm overflow-hidden px-8 py-10 text-center"
            >
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="absolute inset-x-0 h-1/3 bg-gradient-to-b from-transparent via-violet/10 to-transparent animate-scan" />
              </div>
              {current.kind === "level" ? (
                <>
                  <div className="label-mono text-violet-soft">◆ System notification</div>
                  <motion.div initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }} className="mt-4 font-display text-xl tracking-[0.3em] text-muted">
                    LEVEL UP
                  </motion.div>
                  <motion.div
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.45, type: "spring", stiffness: 260, damping: 14 }}
                    className="text-gradient my-3 font-display text-8xl font-bold"
                  >
                    {current.level}
                  </motion.div>
                  <div className="text-sm text-muted">Your evolution continues, Hunter.</div>
                </>
              ) : (
                <>
                  <div className="label-mono" style={{ color: rankDef(current.rank).color }}>◆ Rank promotion</div>
                  <motion.div initial={{ scale: 0.3, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ delay: 0.35, type: "spring", stiffness: 180, damping: 12 }} className="my-6 flex justify-center">
                    <RankBadge rank={current.rank} size={128} />
                  </motion.div>
                  <div className="font-display text-2xl font-bold uppercase tracking-wider" style={{ color: rankDef(current.rank).color }}>
                    {rankDef(current.rank).title}
                  </div>
                  <div className="mt-2 flex items-center justify-center gap-1.5 text-sm text-muted">
                    <Award size={14} /> {rankDef(current.rank).reward}
                  </div>
                </>
              )}
              <div className="mt-8 font-mono text-[10px] uppercase tracking-[0.25em] text-dim">Tap to continue</div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </SystemCtx.Provider>
  );
}
