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
  "Evalúa mi progreso de las últimas semanas.",
  "¿Qué grupos musculares estoy descuidando?",
  "Hoy solo tengo 30 minutos, ¿qué hago?",
  "¿Cuánta proteína debo comer y cuándo?",
  "Sugiéreme una alternativa a la sentadilla con barra que cuide más mis rodillas.",
  "He dormido mal. ¿Entreno fuerte igualmente?",
];

export function AIWorkspace({ online, model, initialTab, history, routines, injuries, sessionMinutes }: {
  online: boolean; model: string; initialTab: Tab; history: Msg[]; routines: { id: string; name: string }[]; injuries: string | null; sessionMinutes: number;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const tabs: { k: Tab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { k: "chat", label: "Chat", icon: MessageSquare },
    { k: "plan", label: "Generador de planes", icon: Sparkles },
    { k: "adapt", label: "Adaptar hoy", icon: Timer },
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
          <span className={`h-1.5 w-1.5 rounded-full ${online ? "bg-success" : "bg-dim"}`} /> {online ? model : "desconectada"}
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
        const err = await res.json().catch(() => ({ error: "La petición ha fallado." }));
        setMessages((m) => m.slice(0, -1));
        sys.error(err.error ?? "La petición a SYSTEM AI ha fallado.");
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
      sys.error("Se ha interrumpido la conexión con SYSTEM AI.");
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
            <div className="font-display text-lg font-semibold tracking-wide">SYSTEM AI EN LÍNEA. ¿EN QUÉ TE AYUDO, CAZADOR?</div>
            <p className="mt-1 max-w-md text-sm text-muted">Veo tu perfil, tus entrenamientos recientes, tu recuperación y tu nutrición. Pregúntame lo que quieras.</p>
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
              {m.role === "assistant" ? (m.content ? <Markdown text={m.content} /> : <span className="flex items-center gap-2 font-mono text-xs text-muted"><Loader2 size={12} className="animate-spin" /> Analizando…</span>) : <p className="whitespace-pre-wrap">{m.content}</p>}
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex items-end gap-2 border-t border-line p-3 sm:p-4">
        {messages.length > 0 && (
          <button type="button" onClick={() => run(() => clearChatAction(), { onSuccess: () => setMessages([]), refresh: false })} className="mb-1 p-2 text-dim hover:text-fg" aria-label="Borrar conversación" title="Borrar conversación"><RotateCcw size={16} /></button>
        )}
        <textarea
          value={input} onChange={(e) => setInput(e.target.value)} rows={1} disabled={!online}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
          placeholder={online ? "Pregunta a SYSTEM AI…" : "SYSTEM AI está desconectada"} className={cn(inputCls, "max-h-40 min-h-[44px] resize-none")}
        />
        <Button type="submit" disabled={!online || streaming || !input.trim()} className="h-11 w-11 shrink-0 !px-0" aria-label="Enviar">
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
        <SectionTitle kicker="Programación personalizada" title="Genera un plan semanal" />
        <p className="mb-5 text-sm text-muted">SYSTEM AI crea rutinas según tu objetivo, experiencia, horario, duración de sesión, material, limitaciones y preferencias (con ejercicios de la biblioteca) y explica cada decisión. Las rutinas generadas aparecen en Entreno, donde puedes editarlas.</p>
        <div className="space-y-4">
          <Field label="¿Algo concreto? (opcional)"><textarea className={inputCls} rows={3} value={focus} onChange={(e) => setFocus(e.target.value)} maxLength={400} placeholder="p. ej. Prioriza pecho alto y espalda ancha; quiero una sesión más corta los viernes." /></Field>
          <Field label={`Duración del programa · ${weeks} semanas`}><input type="range" min={4} max={16} value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} className="w-full accent-violet-500" /></Field>
          {injuries && <Notice tone="info" title="Limitaciones respetadas">{injuries}</Notice>}
          <Button size="lg" className="w-full" disabled={!online || pending} onClick={() => run(() => generatePlanAction({ focus: focus || null, weeks }), { onSuccess: (d) => d && setResult(d.overview) })}>
            {pending ? <><Loader2 size={16} className="animate-spin" /> Diseñando tu plan… (puede tardar ~30–60 s)</> : <><Sparkles size={16} /> Generar plan</>}
          </Button>
        </div>
      </Panel>
      <Panel className="lg:col-span-2">
        <SectionTitle kicker="Resultado" title="Resumen del plan" />
        {result ? (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-muted">{result}</p>
            <Button variant="secondary" onClick={() => router.push("/training")}><Dumbbell size={16} /> Ver rutinas</Button>
          </div>
        ) : <p className="text-sm text-muted">{online ? "Aquí aparecerá el resumen de tu plan. Cada rutina guarda la explicación de SYSTEM AI: ábrela en el editor de rutinas." : "Requiere ANTHROPIC_API_KEY."}</p>}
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
  const name = routines.find((r) => r.id === routineId)?.name ?? "Entrenamiento";

  if (!routines.length) return <Notice tone="info">Primero crea o genera una rutina; luego SYSTEM AI podrá adaptarla a tu tiempo y recuperación.</Notice>;
  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Panel glow className="lg:col-span-2">
        <SectionTitle kicker="Ajuste inteligente" title="Adapta el entrenamiento de hoy" />
        <p className="mb-4 text-sm text-muted">¿Poco tiempo, agujetas o te falta material? SYSTEM AI rehace la sesión de hoy según tu control de recuperación y tus limitaciones.</p>
        <div className="space-y-4">
          <Field label="Rutina"><select className={inputCls} value={routineId} onChange={(e) => setRoutineId(e.target.value)}>{routines.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
          <Field label={`Tiempo disponible · ${minutes} min`}><input type="range" min={15} max={120} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="w-full accent-violet-500" /></Field>
          <Field label="Contexto (opcional)"><input className={inputCls} value={context} onChange={(e) => setContext(e.target.value)} maxLength={400} placeholder="p. ej. El gimnasio está lleno, no hay rack libre; lumbares algo cargadas" /></Field>
          <Button className="w-full" disabled={!online || pending || !routineId} onClick={() => run(() => adaptWorkoutAction({ routineId, minutes, context: context || null }), { refresh: false, onSuccess: (d) => d && setResult(d) })}>
            {pending ? <Loader2 size={16} className="animate-spin" /> : <Timer size={16} />} Adaptar entrenamiento
          </Button>
        </div>
      </Panel>
      <Panel className="lg:col-span-3">
        <SectionTitle kicker="Resultado de SYSTEM AI" title={result ? `${name}: adaptado` : "Sesión adaptada"} />
        {!result ? <p className="text-sm text-muted">{online ? "Aquí aparecerá la sesión adaptada." : "Requiere ANTHROPIC_API_KEY."}</p> : (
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
              <Play size={16} /> Empezar entrenamiento adaptado
            </Button>
          </div>
        )}
      </Panel>
    </div>
  );
}
