import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, asc, eq, inArray, like } from "drizzle-orm";
import { ArrowLeft, Flame, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { formatDuration } from "@/lib/utils/date";
import { MUSCLE_LABEL, type MuscleKey } from "@/lib/game/constants";
import { PageHeader, Panel, Pill, SectionTitle, Stat } from "@/components/ui";
import { fmt } from "@/lib/utils/cn";
import { MuscleMap } from "@/components/game/muscle-map";
import { exerciseHistory } from "@/lib/training-stats";
import { estimateOneRepMax } from "@/lib/game/levels";

export const metadata = { title: "Detalle del entrenamiento" };

export default async function HistoryPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const s = db.select().from(schema.workoutSessions).where(and(eq(schema.workoutSessions.id, id), eq(schema.workoutSessions.userId, user.id))).get();
  if (!s) notFound();
  if (s.status === "active") redirect(`/training/workout/${id}`);
  const sets = db.select().from(schema.setLogs).where(and(eq(schema.setLogs.sessionId, id), eq(schema.setLogs.completed, true))).orderBy(asc(schema.setLogs.setIndex)).all();
  const exIds = [...new Set(sets.map((x) => x.exerciseId))];
  const exs = exIds.length ? db.select().from(schema.exercises).where(inArray(schema.exercises.id, exIds)).all() : [];
  const order = s.plan.map((p) => p.exerciseId).filter((x) => exIds.includes(x));
  // Previous completed session per exercise, for a "vs last time" comparison.
  const prevByEx = new Map(order.map((exId) => [exId, exerciseHistory(user.id, exId, 1, s.startedAt)[0] ?? null]));
  const muscleSets = new Map<string, number>();
  for (const x of sets) {
    const ex = exs.find((e) => e.id === x.exerciseId);
    if (ex?.category === "strength") for (const m of ex.primaryMuscles) muscleSets.set(m, (muscleSets.get(m) ?? 0) + 1);
  }
  const mapData = (Object.keys(MUSCLE_LABEL) as MuscleKey[]).map((m) => {
    const n = muscleSets.get(m) ?? 0;
    return { muscle: m, level: n ? Math.min(20, 4 + n * 3) : 1, muted: n === 0, display: n ? `${n} serie${n > 1 ? "s" : ""}` : "sin entrenar" };
  });
  const xp = db.select().from(schema.xpTransactions).where(and(eq(schema.xpTransactions.userId, user.id), like(schema.xpTransactions.sourceKey, `%${id}%`))).all();

  return (
    <div className="space-y-6">
      <Link href="/training" className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted hover:text-fg"><ArrowLeft size={14} /> Entreno</Link>
      <PageHeader kicker={s.status === "abandoned" ? "Sesión descartada" : "Informe de sesión"} title={s.name} subtitle={s.startedAt.toLocaleString("es-ES", { weekday: "long", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })} />
      <Panel className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <Stat label="Duración" value={formatDuration(s.durationSec ?? 0)} />
        <Stat label="Series" value={s.completedSets} />
        <Stat label="Volumen" value={`${fmt(s.totalVolume)} kg`} />
        <Stat label="RPE" value={s.perceivedEffort ?? "—"} />
        <Stat label="XP" value={<span className="text-violet-soft">+{s.xpAwarded}</span>} />
      </Panel>
      {s.notes && <Panel><div className="label-mono mb-1">Notas</div><p className="text-sm text-muted">{s.notes}</p></Panel>}
      {muscleSets.size > 0 && (
        <Panel className="grid items-center gap-6 sm:grid-cols-2">
          <MuscleMap data={mapData} className="mx-auto w-full max-w-xs" />
          <div>
            <SectionTitle kicker="Músculos trabajados" title="Series efectivas" />
            <ul className="space-y-1.5">
              {[...muscleSets.entries()].sort((a, b) => b[1] - a[1]).map(([m, n]) => (
                <li key={m} className="flex items-center gap-2 text-sm">
                  <span className="w-24 text-muted">{MUSCLE_LABEL[m as MuscleKey]}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/5"><div className="xp-fill h-full rounded-full" style={{ width: `${Math.min(100, n * 8)}%` }} /></div>
                  <span className="w-6 text-right font-mono text-xs">{n}</span>
                </li>
              ))}
            </ul>
          </div>
        </Panel>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {order.map((exId) => {
          const ex = exs.find((e) => e.id === exId)!;
          const list = sets.filter((x) => x.exerciseId === exId);
          const prev = prevByEx.get(exId);
          const vol = list.reduce((a, x) => a + x.weightKg * x.reps, 0);
          const reps = list.reduce((a, x) => a + x.reps, 0);
          const bodyweight = vol === 0;
          const prevVal = prev ? (bodyweight ? prev.sets.reduce((a, x) => a + x.reps, 0) : prev.volume) : null;
          const cur = bodyweight ? reps : vol;
          const delta = prevVal != null && prevVal > 0 ? (cur - prevVal) / prevVal : null;
          const topE1rm = Math.max(0, ...list.map((x) => estimateOneRepMax(x.weightKg, x.reps)));
          return (
            <Panel key={exId}>
              <div className="flex items-start justify-between">
                <Link href={`/training/library/${ex.slug}`} className="font-display font-semibold hover:text-violet-soft">{ex.name}</Link>
                <div className="flex gap-1">{ex.primaryMuscles.map((m) => <Pill key={m} color="#a78bfa">{MUSCLE_LABEL[m as MuscleKey]}</Pill>)}</div>
              </div>
              <ul className="mt-3 space-y-1">
                {list.map((x) => (
                  <li key={x.id} className="flex items-center justify-between rounded-lg bg-black/20 px-3 py-1.5 font-mono text-sm">
                    <span className="text-dim">Set {x.setIndex + 1}</span>
                    <span className="flex items-center gap-2">{x.weightKg > 0 ? `${x.weightKg} kg × ${x.reps}` : `${x.reps} reps`}{x.isPr && <Pill color="#f472b6"><Flame size={10} /> Récord</Pill>}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center justify-between border-t border-line pt-2 font-mono text-[10px] uppercase tracking-wider text-dim">
                <span>{bodyweight ? `${reps} reps` : `${fmt(vol)} kg${topE1rm ? ` · e1RM ${topE1rm.toFixed(1)}` : ""}`}</span>
                {delta == null ? (
                  <span>{prev ? "—" : "Sesión de referencia"}</span>
                ) : (
                  <span className={delta > 0.005 ? "flex items-center gap-1 text-success" : delta < -0.005 ? "flex items-center gap-1 text-amber-300" : "flex items-center gap-1"} title={`Anterior: ${bodyweight ? `${prevVal} reps` : `${fmt(prevVal ?? 0)} kg`} el ${prev!.startedAt.toLocaleDateString("es-ES", { month: "short", day: "numeric" })}`}>
                    {delta > 0.005 ? <TrendingUp size={11} /> : delta < -0.005 ? <TrendingDown size={11} /> : <Minus size={11} />}
                    {delta > 0 ? "+" : ""}{Math.round(delta * 100)}% vs last
                  </span>
                )}
              </div>
            </Panel>
          );
        })}
      </div>
      {xp.length > 0 && (
        <Panel>
          <SectionTitle kicker="Registro" title="XP otorgada" />
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {xp.map((t) => (
              <li key={t.id} className="flex justify-between rounded-lg border border-line px-3 py-1.5 text-sm">
                <span className="text-muted">{t.target.startsWith("muscle:") ? MUSCLE_LABEL[t.target.slice(7) as MuscleKey] : t.target}</span>
                <span className="font-mono text-violet-soft">{t.amount > 0 ? "+" : ""}{t.amount}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
