import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, asc, eq, inArray, like } from "drizzle-orm";
import { ArrowLeft, Flame } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { formatDuration } from "@/lib/utils/date";
import { MUSCLE_LABEL, type MuscleKey } from "@/lib/game/constants";
import { PageHeader, Panel, Pill, SectionTitle, Stat } from "@/components/ui";
import { fmt } from "@/lib/utils/cn";

export const metadata = { title: "Workout details" };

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
  const xp = db.select().from(schema.xpTransactions).where(and(eq(schema.xpTransactions.userId, user.id), like(schema.xpTransactions.sourceKey, `%${id}%`))).all();

  return (
    <div className="space-y-6">
      <Link href="/training" className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted hover:text-fg"><ArrowLeft size={14} /> Training</Link>
      <PageHeader kicker={s.status === "abandoned" ? "Discarded session" : "Session report"} title={s.name} subtitle={s.startedAt.toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })} />
      <Panel className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <Stat label="Duration" value={formatDuration(s.durationSec ?? 0)} />
        <Stat label="Sets" value={s.completedSets} />
        <Stat label="Volume" value={`${fmt(s.totalVolume)} kg`} />
        <Stat label="RPE" value={s.perceivedEffort ?? "—"} />
        <Stat label="XP" value={<span className="text-violet-soft">+{s.xpAwarded}</span>} />
      </Panel>
      {s.notes && <Panel><div className="label-mono mb-1">Notes</div><p className="text-sm text-muted">{s.notes}</p></Panel>}
      <div className="grid gap-4 md:grid-cols-2">
        {order.map((exId) => {
          const ex = exs.find((e) => e.id === exId)!;
          const list = sets.filter((x) => x.exerciseId === exId);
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
                    <span className="flex items-center gap-2">{x.weightKg > 0 ? `${x.weightKg} kg × ${x.reps}` : `${x.reps} reps`}{x.isPr && <Pill color="#f472b6"><Flame size={10} /> PR</Pill>}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          );
        })}
      </div>
      {xp.length > 0 && (
        <Panel>
          <SectionTitle kicker="Ledger" title="XP awarded" />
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
