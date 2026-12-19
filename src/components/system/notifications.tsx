"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { Award, ChevronsUp, Flame, Sparkles, Swords, Target, TriangleAlert, Trophy, X, Zap } from "lucide-react";
import type { ActionResult, GameEvent } from "@/lib/game/types";
import { rankDef } from "@/lib/game/levels";
import { MUSCLE_LABEL, type MuscleKey, ATTRIBUTE_META, type AttributeKey } from "@/lib/game/constants";
import { RankBadge } from "@/components/game/rank-badge";
import { CountUp, ParticleBurst, haptic } from "@/components/fx";

type Toast = { id: number; icon: ReactNode; kicker: string; title: string; body?: string; accent: string };

const TOAST_MS = 4200;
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
          sys.error(e instanceof Error && e.message !== "UNAUTHORIZED" ? e.message : "Algo ha salido mal. Inténtalo de nuevo.");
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
      return { id, icon: <Zap size={16} />, kicker: "XP obtenida", title: `+${e.amount} XP`, body: e.label, accent: "#a78bfa" };
    case "mission":
      return { id, icon: <Target size={16} />, kicker: "Misión completada", title: e.title, body: `Recompensa: +${e.xp} XP`, accent: "#60a5fa" };
    case "achievement":
      return { id, icon: <Trophy size={16} />, kicker: "Logro desbloqueado", title: e.title, body: `+${e.xp} XP`, accent: "#fbbf24" };
    case "pr":
      return { id, icon: <Flame size={16} />, kicker: "Récord personal", title: e.exercise, body: e.detail, accent: "#f472b6" };
    case "attribute_up": {
      const meta = ATTRIBUTE_META[e.key as AttributeKey];
      return { id, icon: <ChevronsUp size={16} />, kicker: "Atributo mejorado", title: `${meta?.short ?? e.key} → Nv. ${e.level}`, body: meta?.name, accent: meta?.color ?? "#a78bfa" };
    }
    case "muscle_up":
      return { id, icon: <Swords size={16} />, kicker: "Progresión muscular", title: `${MUSCLE_LABEL[e.muscle as MuscleKey] ?? e.muscle} → Nv. ${e.level}`, accent: "#22d3ee" };
    case "info":
      return { id, icon: <Sparkles size={16} />, kicker: "Sistema", title: e.title, body: e.body, accent: "#a78bfa" };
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
          timers.current.set(t.id, setTimeout(() => dismiss(t.id), TOAST_MS));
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
      if (ov.length) {
        setOverlays((o) => [...o, ...ov]);
        haptic([18, 60, 28]);
      } else if (list.length) {
        haptic(10);
      }
    },
    [addToasts],
  );

  const error = useCallback(
    (message: string) => {
      haptic([30, 40, 30]);
      addToasts([{ id: seq++, icon: <TriangleAlert size={16} />, kicker: "Aviso del sistema", title: message, accent: "#f87171" }]);
    },
    [addToasts],
  );
  const notify = useCallback(
    (title: string, body?: string) => addToasts([{ id: seq++, icon: <Sparkles size={16} />, kicker: "Sistema", title, body, accent: "#a78bfa" }]),
    [addToasts],
  );

  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);

  const current = overlays[0];

  return (
    <SystemCtx.Provider value={{ push, error, notify }}>
      {children}

      {/* Toast stack */}
      <div
        className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[70] flex flex-col items-center gap-2 px-3 sm:left-auto sm:right-4 sm:items-end"
        role="status"
        aria-live="polite"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -18, scale: 0.96, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: 60, transition: { duration: 0.2 } }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.6}
              onDragEnd={(_, info) => { if (Math.abs(info.offset.x) > 80) dismiss(t.id); }}
              className="pointer-events-auto w-full max-w-sm touch-pan-y"
            >
              <SystemToast t={t} onClose={() => dismiss(t.id)} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Level-up / rank-up overlay */}
      <AnimatePresence>
        {current && (
          <Celebration
            key={current.kind === "level" ? `l${current.level}` : `r${current.rank}`}
            overlay={current}
            onClose={() => setOverlays((o) => o.slice(1))}
          />
        )}
      </AnimatePresence>
    </SystemCtx.Provider>
  );
}

function SystemToast({ t, onClose }: { t: Toast; onClose: () => void }) {
  return (
    <div
      className="panel-glow relative flex items-start gap-3 overflow-hidden px-4 py-3 shadow-[0_18px_50px_-12px_rgba(0,0,0,0.9)]"
      style={{ background: `linear-gradient(180deg, #16141f, #0b0b11), radial-gradient(120% 140% at 0% 0%, ${t.accent}22, transparent 60%)`, backgroundBlendMode: "screen" }}
    >
      {/* accent rail */}
      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: t.accent, boxShadow: `0 0 12px ${t.accent}` }} />
      <div
        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
        style={{ background: `${t.accent}1a`, color: t.accent, boxShadow: `inset 0 0 0 1px ${t.accent}40, inset 0 0 12px ${t.accent}22` }}
      >
        {t.icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-mono text-[10px] uppercase tracking-[0.2em]" style={{ color: t.accent }}>
          ◆ {t.kicker}
        </div>
        <div className="truncate font-display text-[15px] font-semibold">{t.title}</div>
        {t.body && <div className="mt-0.5 line-clamp-2 text-xs text-muted">{t.body}</div>}
      </div>
      <button onClick={onClose} className="-m-1 rounded-md p-1.5 text-dim transition hover:bg-white/5 hover:text-fg" aria-label="Cerrar">
        <X size={14} />
      </button>
      {/* time remaining */}
      <motion.span
        className="absolute bottom-0 left-0 h-[2px] origin-left"
        style={{ background: t.accent, opacity: 0.6, width: "100%" }}
        initial={{ scaleX: 1 }}
        animate={{ scaleX: 0 }}
        transition={{ duration: TOAST_MS / 1000, ease: "linear" }}
      />
    </div>
  );
}

/** Full-screen level-up / rank-up moment. Tap anywhere (or Esc/Enter) to continue. */
function Celebration({ overlay, onClose }: { overlay: Overlay; onClose: () => void }) {
  const isRank = overlay.kind === "rank";
  const def = isRank ? rankDef(overlay.rank) : null;
  const color = def?.color ?? "#a78bfa";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex items-center justify-center overflow-hidden bg-black/85 px-6 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.25 } }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isRank ? `Ascenso de rango: ${def!.title}` : `Subida de nivel: nivel ${overlay.kind === "level" ? overlay.level : ""}`}
    >
      {/* light rays */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[160vmax] w-[160vmax] -translate-x-1/2 -translate-y-1/2 animate-spin-slow"
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }}
        style={{
          background: `repeating-conic-gradient(from 0deg, ${color}14 0deg 4deg, transparent 4deg 18deg)`,
          maskImage: "radial-gradient(circle, #000 0%, transparent 45%)",
          WebkitMaskImage: "radial-gradient(circle, #000 0%, transparent 45%)",
        }}
      />
      {/* flash */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
        style={{ background: color }}
        initial={{ opacity: 0.9, scale: 0.2 }}
        animate={{ opacity: 0.22, scale: 1.4 }}
        transition={{ duration: 1, ease: "easeOut" }}
      />

      <motion.div
        initial={{ scale: 0.85, opacity: 0, y: 12 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 18, delay: 0.12 }}
        className="panel-glow brackets relative w-full max-w-sm overflow-hidden text-center"
        style={{ boxShadow: `0 0 80px -10px ${color}55` }}
      >
        {/* window title bar */}
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.22em]" style={{ color }}>
            ◆ {isRank ? "Ascenso de rango" : "Notificación del sistema"}
          </span>
          <span className="flex gap-1" aria-hidden>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
            <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
          </span>
        </div>

        <div className="relative px-8 pb-9 pt-7">
          <div className="scanlines pointer-events-none absolute inset-0 opacity-60" />
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute inset-x-0 h-1/3 animate-scan" style={{ backgroundImage: `linear-gradient(to bottom, transparent, ${color}1a, transparent)` }} />
          </div>
          <ParticleBurst color={color} count={isRank ? 28 : 20} radius={isRank ? 170 : 140} />

          {overlay.kind === "level" ? (
            <>
              <motion.div
                initial={{ letterSpacing: "0.9em", opacity: 0 }}
                animate={{ letterSpacing: "0.35em", opacity: 1 }}
                transition={{ delay: 0.25, duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
                className="relative pl-[0.35em] font-display text-xl font-semibold text-fg/90"
              >
                SUBES DE NIVEL
              </motion.div>
              <motion.div
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.45, type: "spring", stiffness: 260, damping: 14 }}
                className="text-gradient relative my-2 font-display text-[110px] font-bold leading-none tabular-nums drop-shadow-[0_0_30px_rgba(139,92,246,0.5)]"
              >
                <CountUp value={overlay.level} duration={0.9} />
              </motion.div>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="relative text-sm text-muted">
                Tu evolución continúa, cazador.
              </motion.div>
            </>
          ) : (
            <>
              <motion.div
                initial={{ scale: 0.2, rotate: -30, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ delay: 0.3, type: "spring", stiffness: 170, damping: 12 }}
                className="relative my-3 flex justify-center"
              >
                <RankBadge rank={overlay.rank} size={136} />
              </motion.div>
              <motion.div
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.7 }}
                className="relative font-display text-2xl font-bold uppercase tracking-wider"
                style={{ color, textShadow: `0 0 24px ${def!.glow}` }}
              >
                {def!.title}
              </motion.div>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.95 }} className="relative mt-3 inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-black/30 px-3 py-1 text-xs text-muted">
                <Award size={13} style={{ color }} /> Recompensa: {def!.reward}
              </motion.div>
            </>
          )}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3 }} className="relative mt-8 font-mono text-[10px] uppercase tracking-[0.25em] text-dim">
            Toca para continuar
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}
