"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { ArrowUp, Bot, Dumbbell, Loader2, MessageSquare, Play, RotateCcw, Sparkles, Timer, User } from "lucide-react";
import { generatePlanAction, adaptWorkoutAction, startAdaptedWorkoutAction, clearChatAction } from "@/app/actions/ai";
import { useGameAction, useSystem } from "@/components/system/notifications";
import { Button, Field, inputCls, Notice, Panel, Pill, SectionTitle } from "@/components/ui";
import { Markdown } from "@/components/markdown";
import type { AIAdapt } from "@/lib/ai/schemas";
import { cn } from "@/lib/utils/cn";

type Msg = { role: "user" | "assistant"; content: string };
type Tab = "chat" | "plan" | "adapt";

const SUGGESTIONS = [
  "Evaluate my progress over the last few weeks.",
  "Which muscle groups am I neglecting?",
  "I only have 30 minutes today — what should I do?",
  "How much protein should I eat and when?",
  "Suggest a substitute for barbell squats that's easier on my knees.",
  "I slept badly. Should I still train hard?",
];

export function AIWorkspace({ online, model, initialTab, history, routines, injuries, sessionMinutes }: {
  online: boolean; model: string; initialTab: Tab; history: Msg[]; routines: { id: string; name: string }[]; injuries: string | null; sessionMinutes: number;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const tabs: { k: Tab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { k: "chat", label: "Chat", icon: MessageSquare },
    { k: "plan", label: "Plan generator", icon: Sparkles },
    { k: "adapt", label: "Adapt today", icon: Timer },
  ];
  return (
    <div>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-line bg-black/20 p-1">
          {tabs.map(({ k, label, icon: Icon }) => (
            <button key={k} onClick={() => setTab(k)} className={cn("flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition sm:text-sm", tab === k ? "bg-white/[0.07] text-fg" : "text-dim hover:text-muted")}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
        <span className="hidden items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-dim sm:flex">
          <span className={`h-1.5 w-1.5 rounded-full ${online ? "bg-success" : "bg-dim"}`} /> {online ? model : "offline"}
        </span>
      </div>
      {tab === "chat" && <Chat online={online} history={history} />}
      {tab === "plan" && <PlanGenerator online={online} injuries={injuries} />}
      {tab === "adapt" && <Adapt online={online} routines={routines} sessionMinutes={sessionMinutes} />}
    </div>
  );
}

function Chat({ online, history }: { online: boolean; history: Msg[] }) {
  const sys = useSystem();
  const { run } = useGameAction();
  const [messages, setMessages] = useState<Msg[]>(history);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), [messages]);

  async function send(text: string) {
    const msg = text.trim();
    if (!msg || streaming) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: msg }, { role: "assistant", content: "" }]);
    setStreaming(true);
    try {
      const res = await fetch("/api/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: msg }) });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: "Request failed." }));
        setMessages((m) => m.slice(0, -1));
        sys.error(err.error ?? "SYSTEM AI request failed.");
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = dec.decode(value, { stream: true });
        setMessages((m) => { const c = [...m]; c[c.length - 1] = { role: "assistant", content: c[c.length - 1].content + chunk }; return c; });
      }
    } catch {
      sys.error("Connection to SYSTEM AI was interrupted.");
    } finally {
      setStreaming(false);
    }
  }

  return (
    <Panel glow className="flex h-[calc(100dvh-20rem)] min-h-[440px] flex-col !p-0">
      <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet/15 text-violet-soft glow-violet"><Bot size={26} /></motion.div>
            <div className="font-display text-lg font-semibold tracking-wide">SYSTEM AI ONLINE. HOW CAN I ASSIST, HUNTER?</div>
            <p className="mt-1 max-w-md text-sm text-muted">I can see your profile, recent workouts, recovery and nutrition. Ask me anything.</p>
            <div className="mt-6 grid w-full max-w-2xl gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} disabled={!online} onClick={() => send(s)} className="rounded-xl border border-line-strong px-3 py-2.5 text-left text-xs text-muted transition hover:border-violet/40 hover:text-fg disabled:opacity-40">{s}</button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={cn("flex gap-3", m.role === "user" && "flex-row-reverse")}>
            <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", m.role === "user" ? "bg-white/10" : "bg-violet/15 text-violet-soft")}>
              {m.role === "user" ? <User size={15} /> : <Bot size={15} />}
            </div>
            <div className={cn("max-w-[85%] rounded-2xl px-4 py-3", m.role === "user" ? "bg-gradient-to-br from-violet/25 to-azure/15 text-sm" : "border border-line bg-black/25")}>
              {m.role === "assistant" ? (m.content ? <Markdown text={m.content} /> : <span className="flex items-center gap-2 font-mono text-xs text-muted"><Loader2 size={12} className="animate-spin" /> Analyzing…</span>) : <p className="whitespace-pre-wrap">{m.content}</p>}
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex items-end gap-2 border-t border-line p-3 sm:p-4">
        {messages.length > 0 && (
          <button type="button" onClick={() => run(() => clearChatAction(), { onSuccess: () => setMessages([]), refresh: false })} className="mb-1 p-2 text-dim hover:text-fg" aria-label="Clear conversation" title="Clear conversation"><RotateCcw size={16} /></button>
        )}
        <textarea
          value={input} onChange={(e) => setInput(e.target.value)} rows={1} disabled={!online}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
          placeholder={online ? "Ask SYSTEM AI…" : "SYSTEM AI is offline"} className={cn(inputCls, "max-h-40 min-h-[44px] resize-none")}
        />
        <Button type="submit" disabled={!online || streaming || !input.trim()} className="h-11 w-11 shrink-0 !px-0" aria-label="Send">
          {streaming ? <Loader2 size={16} className="animate-spin" /> : <ArrowUp size={18} />}
        </Button>
      </form>
    </Panel>
  );
}

function PlanGenerator({ online, injuries }: { online: boolean; injuries: string | null }) {
  const router = useRouter();
  const { run, pending } = useGameAction();
  const [focus, setFocus] = useState("");
  const [weeks, setWeeks] = useState(8);
  const [result, setResult] = useState<string | null>(null);
  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Panel glow className="lg:col-span-3">
        <SectionTitle kicker="Personalized programming" title="Generate a weekly plan" />
        <p className="mb-5 text-sm text-muted">SYSTEM AI builds routines from your goal, experience, schedule, session length, equipment, limitations and preferences — using exercises from the library — and explains every choice. Generated routines appear in Training, where you can edit them.</p>
        <div className="space-y-4">
          <Field label="Anything specific? (optional)"><textarea className={inputCls} rows={3} value={focus} onChange={(e) => setFocus(e.target.value)} maxLength={400} placeholder="e.g. Prioritise upper chest and back width; I want one shorter session on Fridays." /></Field>
          <Field label={`Program length · ${weeks} weeks`}><input type="range" min={4} max={16} value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} className="w-full accent-violet-500" /></Field>
          {injuries && <Notice tone="info" title="Limitations respected">{injuries}</Notice>}
          <Button size="lg" className="w-full" disabled={!online || pending} onClick={() => run(() => generatePlanAction({ focus: focus || null, weeks }), { onSuccess: (d) => d && setResult(d.overview) })}>
            {pending ? <><Loader2 size={16} className="animate-spin" /> Designing your plan… (can take ~30–60 s)</> : <><Sparkles size={16} /> Generate plan</>}
          </Button>
        </div>
      </Panel>
      <Panel className="lg:col-span-2">
        <SectionTitle kicker="Output" title="Plan summary" />
        {result ? (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-muted">{result}</p>
            <Button variant="secondary" onClick={() => router.push("/training")}><Dumbbell size={16} /> View routines</Button>
          </div>
        ) : <p className="text-sm text-muted">{online ? "Your plan overview will appear here. Each routine stores SYSTEM AI's rationale — open it in the routine editor." : "Requires ANTHROPIC_API_KEY."}</p>}
      </Panel>
    </div>
  );
}

function Adapt({ online, routines, sessionMinutes }: { online: boolean; routines: { id: string; name: string }[]; sessionMinutes: number }) {
  const router = useRouter();
  const { run, pending } = useGameAction();
  const [routineId, setRoutineId] = useState(routines[0]?.id ?? "");
  const [minutes, setMinutes] = useState(Math.min(sessionMinutes, 45));
  const [context, setContext] = useState("");
  const [result, setResult] = useState<(AIAdapt & { names: Record<string, string> }) | null>(null);
  const name = routines.find((r) => r.id === routineId)?.name ?? "Workout";

  if (!routines.length) return <Notice tone="info">Create or generate a routine first, then SYSTEM AI can adapt it to your time and recovery.</Notice>;
  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Panel glow className="lg:col-span-2">
        <SectionTitle kicker="Smart adjustment" title="Adapt today's workout" />
        <p className="mb-4 text-sm text-muted">Short on time, sore, or missing equipment? SYSTEM AI rebuilds today's session around your recovery check-in and constraints.</p>
        <div className="space-y-4">
          <Field label="Routine"><select className={inputCls} value={routineId} onChange={(e) => setRoutineId(e.target.value)}>{routines.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
          <Field label={`Time available · ${minutes} min`}><input type="range" min={15} max={120} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="w-full accent-violet-500" /></Field>
          <Field label="Context (optional)"><input className={inputCls} value={context} onChange={(e) => setContext(e.target.value)} maxLength={400} placeholder="e.g. Gym is packed, no squat rack free; lower back a bit tight" /></Field>
          <Button className="w-full" disabled={!online || pending || !routineId} onClick={() => run(() => adaptWorkoutAction({ routineId, minutes, context: context || null }), { refresh: false, onSuccess: (d) => d && setResult(d) })}>
            {pending ? <Loader2 size={16} className="animate-spin" /> : <Timer size={16} />} Adapt workout
          </Button>
        </div>
      </Panel>
      <Panel className="lg:col-span-3">
        <SectionTitle kicker="SYSTEM AI result" title={result ? `${name} — adapted` : "Adapted session"} />
        {!result ? <p className="text-sm text-muted">{online ? "The adapted session will appear here." : "Requires ANTHROPIC_API_KEY."}</p> : (
          <div className="space-y-4">
            <p className="text-sm text-muted">{result.summary}</p>
            <Pill color="#22d3ee">{result.intensityAdvice}</Pill>
            <ul className="space-y-2">
              {result.exercises.map((e) => (
                <li key={e.slug} className="rounded-xl border border-line bg-black/20 px-3 py-2">
                  <div className="flex justify-between text-sm"><span className="font-medium">{result.names[e.slug] ?? e.slug}</span><span className="font-mono text-xs text-muted">{e.sets}×{e.repsMin}–{e.repsMax} · {e.restSec}s</span></div>
                  <div className="mt-0.5 text-xs text-dim">{e.note}</div>
                </li>
              ))}
            </ul>
            <Button disabled={pending || !result.exercises.length} onClick={() => run(() => startAdaptedWorkoutAction({ name, exercises: result.exercises }), { refresh: false, onSuccess: (id) => id && router.push(`/training/workout/${id}`) })}>
              <Play size={16} /> Start adapted workout
            </Button>
          </div>
        )}
      </Panel>
    </div>
  );
}
