"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronLeft, ChevronRight, Flag, Loader2, Minus, Plus, Repeat, Timer, Trash2, Video, X, Zap, Trophy } from "lucide-react";
import {
  logSetAction, finishWorkoutAction, abandonWorkoutAction, addExerciseToSessionAction, updatePlanSetsAction,
} from "@/app/actions/training";
import { useGameAction, useSystem } from "@/components/system/notifications";
import { Button, Panel, Pill, inputCls, ButtonLink } from "@/components/ui";
import { Modal } from "@/components/modal";
import { Ring } from "@/components/charts";
import { ExerciseVideo } from "@/components/training/exercise-video";
import { LibraryBrowser } from "../../library/library-browser";
import { MUSCLE_LABEL, type MuscleKey } from "@/lib/game/constants";
import type { ExerciseLite } from "@/lib/exercise-lite";
import { cn } from "@/lib/utils/cn";

type PlanItem = { exerciseId: string; sets: number; repsMin: number; repsMax: number; weightKg: number | null; restSec: number };
type Ex = ExerciseLite & { instructions: string[]; alternatives: string[]; videoUrl: string | null; userVideoUrl: string | null };
type SetState = { weight: string; reps: string; completed: boolean };

export function ActiveWorkout({ session, exercises, logs, previous, library }: {
  session: { id: string; name: string; startedAt: number; plan: PlanItem[] };
  exercises: Ex[];
  logs: { exerciseId: string; setIndex: number; reps: number; weightKg: number; completed: boolean }[];
  previous: Record<string, { weightKg: number; reps: number }[]>;
  library: ExerciseLite[];
}) {
  const router = useRouter();
  const sys = useSystem();
  const { run, pending } = useGameAction();
  const exMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const plan = session.plan;
  const [current, setCurrent] = useState(() => {
    const firstIncomplete = plan.findIndex((p) => logs.filter((l) => l.exerciseId === p.exerciseId && l.completed).length < p.sets);
    return firstIncomplete >= 0 ? firstIncomplete : 0;
  });

  const initialState = useCallback(() => {
    const s: Record<string, SetState> = {};
    for (const p of plan) {
      for (let i = 0; i < p.sets; i++) {
        const log = logs.find((l) => l.exerciseId === p.exerciseId && l.setIndex === i);
        const prev = previous[p.exerciseId]?.[i] ?? previous[p.exerciseId]?.at(-1);
        s[`${p.exerciseId}:${i}`] = log
          ? { weight: String(log.weightKg || ""), reps: String(log.reps || ""), completed: log.completed }
          : { weight: p.weightKg != null ? String(p.weightKg) : prev ? String(prev.weightKg || "") : "", reps: prev ? String(prev.reps) : String(p.repsMin), completed: false };
      }
    }
    return s;
  }, [plan, logs, previous]);
  const [sets, setSets] = useState<Record<string, SetState>>(initialState);
  useEffect(() => setSets((old) => ({ ...initialState(), ...Object.fromEntries(Object.entries(old).filter(([k]) => plan.some((p) => k.startsWith(p.exerciseId + ":")))) })), [initialState, plan]);

  // Timers
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const [restUntil, setRestUntil] = useState<number | null>(null);
  const [restTotal, setRestTotal] = useState(0);
  const restLeft = restUntil ? Math.max(0, Math.ceil((restUntil - now) / 1000)) : 0;
  const notifiedRef = useRef(false);
  useEffect(() => {
    if (restUntil && restLeft === 0 && !notifiedRef.current) {
      notifiedRef.current = true;
      sys.notify("Rest complete", "Next set — focus on form.");
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(200);
      setRestUntil(null);
    }
  }, [restLeft, restUntil, sys]);

  const elapsed = Math.floor((now - session.startedAt) / 1000);
  const totalSets = plan.reduce((a, p) => a + p.sets, 0);
  const doneSets = Object.entries(sets).filter(([k, v]) => v.completed && plan.some((p) => k.startsWith(p.exerciseId + ":") && Number(k.split(":")[1]) < p.sets)).length;
  const pct = totalSets ? doneSets / totalSets : 0;

  const item = plan[current];
  const ex = item ? exMap.get(item.exerciseId) : undefined;
  const nextItem = plan[current + 1];
  const nextEx = nextItem ? exMap.get(nextItem.exerciseId) : undefined;

  const [showVideo, setShowVideo] = useState(false);
  const [picker, setPicker] = useState<null | "add" | "replace">(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [rpe, setRpe] = useState(7);
  const [notes, setNotes] = useState("");
  const [summary, setSummary] = useState<null | { xp: number; warnings: string[] }>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  function patch(key: string, p: Partial<SetState>) {
    setSets((s) => ({ ...s, [key]: { ...s[key], ...p } }));
  }

  async function toggleSet(exerciseId: string, idx: number, restSec: number) {
    const key = `${exerciseId}:${idx}`;
    const st = sets[key];
    const completed = !st.completed;
    const reps = Number(st.reps) || 0;
    const weightKg = Number(st.weight) || 0;
    if (completed && reps < 1) return sys.error("Enter your reps first.");
    patch(key, { completed });
    const res = await logSetAction({ sessionId: session.id, exerciseId, setIndex: idx, reps, weightKg, completed });
    if (!res.ok) { patch(key, { completed: !completed }); return sys.error(res.error); }
    if (completed && restSec > 0) {
      notifiedRef.current = false;
      setRestTotal(restSec);
      setRestUntil(Date.now() + restSec * 1000);
    }
    // Auto-advance when the exercise is fully done
    const p = plan.find((x) => x.exerciseId === exerciseId)!;
    const doneForEx = Array.from({ length: p.sets }, (_, i) => (i === idx ? completed : sets[`${exerciseId}:${i}`]?.completed)).filter(Boolean).length;
    if (completed && doneForEx === p.sets && current < plan.length - 1) setTimeout(() => setCurrent((c) => Math.min(plan.length - 1, c + 1)), 600);
  }

  async function saveEdit(exerciseId: string, idx: number) {
    const st = sets[`${exerciseId}:${idx}`];
    if (!st?.completed) return;
    const res = await logSetAction({ sessionId: session.id, exerciseId, setIndex: idx, reps: Number(st.reps) || 0, weightKg: Number(st.weight) || 0, completed: true });
    if (!res.ok) sys.error(res.error);
  }

  function changeSets(delta: number) {
    if (!item) return;
    const n = Math.max(1, Math.min(10, item.sets + delta));
    run(() => updatePlanSetsAction(session.id, item.exerciseId, n));
  }

  function finish() {
    run(() => finishWorkoutAction(session.id, rpe, notes || null), { refresh: false, onSuccess: (d) => { setFinishOpen(false); setSummary(d ?? { xp: 0, warnings: [] }); } });
  }

  const fmtTime = (s: number) => `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)}:` : ""}${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  if (summary) {
    return (
      <div className="mx-auto max-w-md py-10 text-center">
        <Panel glow brackets className="relative overflow-hidden px-8 py-10">
          <div className="pointer-events-none absolute inset-x-0 h-1/3 bg-gradient-to-b from-transparent via-violet/10 to-transparent animate-scan" />
          <div className="label-mono text-violet-soft">◆ Dungeon cleared</div>
          <h1 className="mt-3 font-display text-3xl font-bold uppercase">Workout complete</h1>
          <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.2, type: "spring" }} className="text-gradient my-6 font-display text-6xl font-bold">+{summary.xp} XP</motion.div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><div className="label-mono">Time</div><div className="font-display text-lg">{fmtTime(elapsed)}</div></div>
            <div><div className="label-mono">Sets</div><div className="font-display text-lg">{doneSets}</div></div>
            <div><div className="label-mono">Volume</div><div className="font-display text-lg">{Math.round(Object.entries(sets).filter(([, v]) => v.completed).reduce((a, [, v]) => a + (Number(v.weight) || 0) * (Number(v.reps) || 0), 0)).toLocaleString()} kg</div></div>
          </div>
          {summary.warnings.map((w) => <p key={w} className="mt-4 rounded-lg border border-amber-400/30 bg-amber-400/5 p-2 text-xs text-amber-200">{w}</p>)}
          <p className="mt-6 text-sm text-muted">Muscle progression, attributes and missions have been updated.</p>
          <div className="mt-6 flex gap-2">
            <ButtonLink href={`/training/history/${session.id}`} variant="secondary" className="flex-1">Session details</ButtonLink>
            <ButtonLink href="/missions" className="flex-1">Claim missions</ButtonLink>
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="label-mono text-violet-soft">◆ Active workout</div>
          <h1 className="truncate font-display text-2xl font-bold uppercase">{session.name}</h1>
          <div className="mt-0.5 flex items-center gap-3 font-mono text-xs text-muted">
            <span className="flex items-center gap-1"><Timer size={12} /> {fmtTime(elapsed)}</span>
            <span>{doneSets}/{totalSets} sets</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Ring value={pct} size={58} stroke={5}><span className="font-display text-sm font-semibold">{Math.round(pct * 100)}%</span></Ring>
          <Button onClick={() => setFinishOpen(true)} disabled={doneSets === 0}><Flag size={16} /> Finish</Button>
        </div>
      </div>

      {/* Exercise chips */}
      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {plan.map((p, i) => {
          const e = exMap.get(p.exerciseId);
          const done = Array.from({ length: p.sets }, (_, k) => sets[`${p.exerciseId}:${k}`]?.completed).filter(Boolean).length;
          return (
            <button key={p.exerciseId} onClick={() => setCurrent(i)}
              className={cn("flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition", i === current ? "border-violet/60 bg-violet/15 text-fg" : done === p.sets ? "border-success/30 text-success" : "border-line-strong text-muted")}>
              {done === p.sets && <Check size={12} />}{e?.name ?? "Exercise"} <span className="font-mono text-[10px] opacity-60">{done}/{p.sets}</span>
            </button>
          );
        })}
        <button onClick={() => setPicker("add")} className="flex shrink-0 items-center gap-1 rounded-full border border-dashed border-line-strong px-3 py-1.5 text-xs text-muted hover:text-fg"><Plus size={12} /> Add</button>
      </div>

      {!item || !ex ? (
        <Panel className="text-center">
          <p className="text-sm text-muted">This workout has no exercises yet.</p>
          <Button className="mt-4" onClick={() => setPicker("add")}><Plus size={16} /> Add exercise</Button>
        </Panel>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div key={item.exerciseId} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
            <Panel glow className="!p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-dim">Exercise {current + 1} of {plan.length}</div>
                  <h2 className="mt-1 font-display text-2xl font-bold">{ex.name}</h2>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {ex.primary.map((m) => <Pill key={m} color="#a78bfa">{MUSCLE_LABEL[m as MuscleKey]}</Pill>)}
                    <Pill>{item.repsMin === item.repsMax ? item.repsMin : `${item.repsMin}–${item.repsMax}`} reps</Pill>
                    {item.restSec > 0 && <Pill>{item.restSec}s rest</Pill>}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => setShowVideo((v) => !v)} className={cn("rounded-lg p-2 transition", showVideo ? "bg-violet/15 text-violet-soft" : "text-dim hover:bg-white/5 hover:text-fg")} aria-label="Demonstration"><Video size={17} /></button>
                  <button onClick={() => setPicker("replace")} className="rounded-lg p-2 text-dim transition hover:bg-white/5 hover:text-fg" aria-label="Replace exercise"><Repeat size={17} /></button>
                </div>
              </div>

              <AnimatePresence>
                {showVideo && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <div className="mt-4 space-y-3">
                      <ExerciseVideo exerciseId={ex.id} name={ex.name} videoUrl={ex.videoUrl} userVideoUrl={ex.userVideoUrl} compact />
                      <ol className="space-y-1.5 text-xs text-muted">{ex.instructions.map((s, i) => <li key={i}>{i + 1}. {s}</li>)}</ol>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Sets table */}
              <div className="mt-5">
                <div className="grid grid-cols-[2rem_1fr_1fr_1fr_3rem] gap-2 px-1 font-mono text-[10px] uppercase tracking-wider text-dim">
                  <span>Set</span><span>Previous</span><span>kg</span><span>Reps</span><span />
                </div>
                <div className="mt-2 space-y-2">
                  {Array.from({ length: item.sets }, (_, i) => {
                    const key = `${item.exerciseId}:${i}`;
                    const st = sets[key] ?? { weight: "", reps: "", completed: false };
                    const prev = previous[item.exerciseId]?.[i];
                    return (
                      <div key={key} className={cn("grid grid-cols-[2rem_1fr_1fr_1fr_3rem] items-center gap-2 rounded-xl border px-1 py-1.5 transition", st.completed ? "border-success/30 bg-success/[0.06]" : "border-line bg-black/20")}>
                        <span className="text-center font-display font-semibold text-muted">{i + 1}</span>
                        <span className="font-mono text-xs text-dim">{prev ? `${prev.weightKg || "BW"}×${prev.reps}` : "—"}</span>
                        <input className={cn(inputCls, "px-2 py-2 text-center tabular-nums")} inputMode="decimal" placeholder={ex.category === "strength" ? "0" : "—"} value={st.weight}
                          onChange={(e) => patch(key, { weight: e.target.value.replace(/[^\d.]/g, "") })} onBlur={() => saveEdit(item.exerciseId, i)} aria-label={`Set ${i + 1} weight`} />
                        <input className={cn(inputCls, "px-2 py-2 text-center tabular-nums")} inputMode="numeric" value={st.reps}
                          onChange={(e) => patch(key, { reps: e.target.value.replace(/\D/g, "") })} onBlur={() => saveEdit(item.exerciseId, i)} aria-label={`Set ${i + 1} reps`} />
                        <button onClick={() => toggleSet(item.exerciseId, i, item.restSec)} aria-label={st.completed ? "Mark set incomplete" : "Complete set"}
                          className={cn("mx-auto flex h-9 w-9 items-center justify-center rounded-lg border transition active:scale-90", st.completed ? "border-success bg-success text-black shadow-[0_0_14px_rgba(52,211,153,0.5)]" : "border-line-strong text-dim hover:border-violet/50 hover:text-fg")}>
                          <Check size={16} strokeWidth={3} />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => changeSets(-1)} disabled={pending || item.sets <= 1}><Minus size={14} /> Set</Button>
                    <Button size="sm" variant="ghost" onClick={() => changeSets(1)} disabled={pending || item.sets >= 10}><Plus size={14} /> Set</Button>
                  </div>
                  {previous[item.exerciseId]?.length ? (
                    <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-dim"><Trophy size={11} /> Beat last time for overload XP</span>
                  ) : (
                    <span className="font-mono text-[10px] uppercase tracking-wider text-dim">First time · sets your baseline</span>
                  )}
                </div>
              </div>
            </Panel>

            {/* Navigation */}
            <div className="mt-4 flex items-center justify-between gap-3">
              <Button variant="secondary" onClick={() => setCurrent((c) => Math.max(0, c - 1))} disabled={current === 0}><ChevronLeft size={16} /> Prev</Button>
              {nextEx ? (
                <button onClick={() => setCurrent((c) => c + 1)} className="flex min-w-0 items-center gap-2 rounded-xl border border-line bg-surface/60 px-4 py-2 text-left transition hover:border-violet/40">
                  <div className="min-w-0"><div className="font-mono text-[9px] uppercase tracking-wider text-dim">Next exercise</div><div className="truncate text-sm font-medium">{nextEx.name}</div></div>
                  <ChevronRight size={16} className="shrink-0 text-dim" />
                </button>
              ) : (
                <Button onClick={() => setFinishOpen(true)} disabled={doneSets === 0}><Flag size={16} /> Finish workout</Button>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      )}

      <div className="mt-8 text-center">
        {confirmDiscard ? (
          <div className="inline-flex items-center gap-2">
            <span className="text-xs text-muted">Discard this workout? No XP will be recorded.</span>
            <Button size="sm" variant="danger" onClick={() => run(() => abandonWorkoutAction(session.id), { refresh: false, onSuccess: () => router.push("/training") })}>Discard</Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirmDiscard(false)}>Keep</Button>
          </div>
        ) : (
          <button onClick={() => setConfirmDiscard(true)} className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-dim hover:text-danger"><Trash2 size={12} /> Discard workout</button>
        )}
      </div>

      {/* Rest timer */}
      <AnimatePresence>
        {restUntil && restLeft > 0 && (
          <motion.div initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }} className="fixed inset-x-0 bottom-[72px] z-50 px-4 lg:bottom-6">
            <div className="panel-glow mx-auto flex max-w-md items-center gap-4 px-4 py-3 shadow-2xl">
              <Ring value={restLeft / restTotal} size={52} stroke={4} color="#22d3ee"><span className="font-display text-sm font-bold tabular-nums">{restLeft}</span></Ring>
              <div className="flex-1">
                <div className="label-mono text-cyan">Rest timer</div>
                <div className="text-sm text-muted">{nextEx && Array.from({ length: item.sets }, (_, k) => sets[`${item.exerciseId}:${k}`]?.completed).every(Boolean) ? `Up next: ${nextEx.name}` : "Breathe. Next set soon."}</div>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setRestUntil((u) => (u ?? Date.now()) + 15000)}>+15s</Button>
              <button onClick={() => setRestUntil(null)} className="p-1 text-dim hover:text-fg" aria-label="Skip rest"><X size={16} /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Finish modal */}
      <Modal open={finishOpen} onClose={() => setFinishOpen(false)} title="Complete workout">
        <div className="space-y-5">
          <p className="text-sm text-muted">{doneSets} of {totalSets} sets completed in {fmtTime(elapsed)}. Incomplete sets are not counted.</p>
          <div>
            <div className="label-mono mb-2">Perceived effort (RPE) · {rpe}/10</div>
            <input type="range" min={1} max={10} value={rpe} onChange={(e) => setRpe(Number(e.target.value))} className="w-full accent-violet-500" />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-dim"><span>Easy</span><span>Maximal</span></div>
          </div>
          <textarea className={inputCls} rows={3} placeholder="Notes (optional) — how did it feel?" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
          <Button className="w-full" size="lg" onClick={finish} disabled={pending}>{pending ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />} Claim workout XP</Button>
        </div>
      </Modal>

      {/* Exercise picker */}
      <Modal open={picker !== null} onClose={() => setPicker(null)} title={picker === "replace" ? `Replace ${ex?.name ?? "exercise"}` : "Add exercise"} wide>
        {picker === "replace" && ex && ex.alternatives.length > 0 && (
          <div className="mb-5">
            <div className="label-mono mb-2">Recommended alternatives</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {library.filter((l) => ex.alternatives.includes(l.slug)).map((l) => (
                <button key={l.id} onClick={() => run(() => addExerciseToSessionAction(session.id, l.id, ex.id), { onSuccess: () => setPicker(null) })}
                  className="rounded-xl border border-violet/30 bg-violet/[0.06] p-3 text-left text-sm hover:border-violet/60">{l.name}</button>
              ))}
            </div>
          </div>
        )}
        <LibraryBrowser exercises={library} compact onPick={(slug) => {
          const l = library.find((x) => x.slug === slug);
          if (!l) return;
          run(() => addExerciseToSessionAction(session.id, l.id, picker === "replace" ? ex?.id : undefined), { onSuccess: () => { setPicker(null); if (picker === "add") setCurrent(plan.length); } });
        }} />
      </Modal>

      <div className="h-24" />
      <Link href="/training" className="sr-only">Back to training</Link>
    </div>
  );
}
