import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { ArrowLeft, Flame, Trophy } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { allRecords } from "@/lib/training-stats";
import { estimateOneRepMax } from "@/lib/game/levels";
import { MUSCLE_LABEL, type MuscleKey } from "@/lib/game/constants";
import { ButtonLink, EmptyState, PageHeader, Panel, Pill, SectionTitle } from "@/components/ui";
import { fmt } from "@/lib/utils/cn";

export const metadata = { title: "Récords personales" };

const d = (x: Date) => x.toLocaleDateString("es-ES", { month: "short", day: "numeric", year: "numeric" });

export default async function RecordsPage() {
  const user = await requireUser();
  const records = allRecords(user.id);
  const recentPrs = db.select({ l: schema.setLogs, s: schema.workoutSessions, e: schema.exercises }).from(schema.setLogs)
    .innerJoin(schema.workoutSessions, eq(schema.setLogs.sessionId, schema.workoutSessions.id))
    .innerJoin(schema.exercises, eq(schema.setLogs.exerciseId, schema.exercises.id))
    .where(and(eq(schema.workoutSessions.userId, user.id), eq(schema.setLogs.isPr, true)))
    .orderBy(desc(schema.workoutSessions.startedAt)).limit(12).all();

  const strength = records.filter((r) => r.exercise.category === "strength");
  const other = records.filter((r) => r.exercise.category !== "strength");

  return (
    <div className="space-y-6">
      <Link href="/training" className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted hover:text-fg"><ArrowLeft size={14} /> Entreno</Link>
      <PageHeader kicker="Salón de récords" title="Récords personales" subtitle="Tus mejores marcas de siempre en cada ejercicio registrado, a partir de series completadas. Un nuevo récord se confirma al terminar el entrenamiento." />

      {records.length === 0 ? (
        <EmptyState icon={<Trophy size={28} />} title="Aún no hay récords" body="Tu primera sesión de cada ejercicio marca la referencia. Supérala la próxima vez para conseguir un récord." action={<ButtonLink href="/training">Empezar a entrenar</ButtonLink>} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            {[...strength, ...other].map((r) => (
              <Panel key={r.exercise.id} className="!p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`/training/library/${r.exercise.slug}`} className="block truncate font-display font-semibold hover:text-violet-soft">{r.exercise.name}</Link>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {r.exercise.primaryMuscles.map((m) => <Pill key={m} color="#a78bfa">{MUSCLE_LABEL[m as MuscleKey] ?? m}</Pill>)}
                      <Pill>{r.sessions} session{r.sessions === 1 ? "" : "s"}</Pill>
                    </div>
                  </div>
                  {r.bestE1rm && (
                    <div className="shrink-0 text-right">
                      <div className="label-mono !text-[9px]">1RM est.</div>
                      <div className="flex items-center gap-1 font-display text-xl font-bold"><Trophy size={14} className="text-gold" />{r.bestE1rm.value.toFixed(1)}<span className="text-xs text-muted">kg</span></div>
                    </div>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {r.heaviest && <Cell label="Serie más pesada" value={`${r.heaviest.weightKg} kg × ${r.heaviest.reps}`} sub={d(r.heaviest.at)} />}
                  {r.mostReps && <Cell label="Más repeticiones" value={r.mostReps.weightKg > 0 ? `${r.mostReps.reps} @ ${r.mostReps.weightKg} kg` : `${r.mostReps.reps} reps`} sub={d(r.mostReps.at)} />}
                  {r.bestSessionVolume && <Cell label="Mejor volumen en sesión" value={`${fmt(r.bestSessionVolume.value)} kg`} sub={d(r.bestSessionVolume.at)} />}
                  {r.bestE1rm && (r.bestE1rm.weightKg !== r.heaviest?.weightKg || r.bestE1rm.reps !== r.heaviest?.reps) && <Cell label="Mejor serie (1RM est.)" value={`${r.bestE1rm.weightKg} kg × ${r.bestE1rm.reps}`} sub={d(r.bestE1rm.at)} />}
                </div>
              </Panel>
            ))}
          </div>
          <div>
            <Panel className="lg:sticky lg:top-6">
              <SectionTitle kicker="Cronología" title="Récords recientes" />
              {recentPrs.length === 0 ? (
                <p className="text-sm text-muted">Aún no hay récords. Supera una referencia para conseguir uno.</p>
              ) : (
                <ul className="space-y-2">
                  {recentPrs.map(({ l, s, e }) => (
                    <li key={l.id}>
                      <Link href={`/training/history/${s.id}`} className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 transition hover:border-pink-400/40">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{e.name}</div>
                          <div className="font-mono text-[10px] text-dim">{s.startedAt.toLocaleDateString("es-ES", { month: "short", day: "numeric" })}</div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="flex items-center gap-1 font-display text-sm font-semibold text-pink-300"><Flame size={12} />{l.weightKg > 0 ? `${l.weightKg} × ${l.reps}` : `${l.reps} reps`}</div>
                          {l.weightKg > 0 && <div className="font-mono text-[10px] text-dim">e1RM {estimateOneRepMax(l.weightKg, l.reps).toFixed(1)}</div>}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}

function Cell({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-lg border border-line bg-black/20 px-3 py-2">
      <div className="font-mono text-[9px] uppercase tracking-wider text-dim">{label}</div>
      <div className="font-display text-sm font-semibold">{value}</div>
      <div className="font-mono text-[9px] text-dim">{sub}</div>
    </div>
  );
}
