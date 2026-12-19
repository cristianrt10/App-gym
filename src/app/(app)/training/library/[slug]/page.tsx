import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
import { AlertTriangle, ArrowLeft, CheckCircle2, Repeat, Trophy } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { CATEGORY_LABEL, DIFFICULTY_LABEL, EQUIPMENT, MUSCLE_LABEL, type Equipment, type MuscleKey } from "@/lib/game/constants";
import { Panel, Pill, SectionTitle } from "@/components/ui";
import { ExerciseVideo } from "@/components/training/exercise-video";
import { LineSeries } from "@/components/charts";
import { exerciseHistory } from "@/lib/training-stats";
import { estimateRepMax } from "@/lib/utils/workout-math";

export default async function ExercisePage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser();
  const { slug } = await params;
  const ex = db.select().from(schema.exercises)
    .where(and(eq(schema.exercises.slug, slug), or(isNull(schema.exercises.ownerId), eq(schema.exercises.ownerId, user.id)))).get();
  if (!ex) notFound();
  const media = db.select().from(schema.exerciseMedia).where(and(eq(schema.exerciseMedia.userId, user.id), eq(schema.exerciseMedia.exerciseId, ex.id))).get();
  const alts = ex.alternatives.length
    ? db.select().from(schema.exercises).where(and(inArray(schema.exercises.slug, ex.alternatives), isNull(schema.exercises.ownerId))).all()
    : [];
  const prs = db.select().from(schema.personalRecords)
    .where(and(eq(schema.personalRecords.userId, user.id), eq(schema.personalRecords.exerciseId, ex.id))).orderBy(asc(schema.personalRecords.achievedAt)).all();
  const best = prs.reduce<(typeof prs)[number] | null>((a, p) => (!a || p.e1rm > a.e1rm ? p : a), null);
  const history = exerciseHistory(user.id, ex.id, 30);
  const weighted = history.some((h) => h.bestE1rm > 0);
  const chart = [...history].reverse().map((h) => ({ label: h.startedAt.toLocaleDateString("es-ES", { month: "short", day: "numeric" }), value: weighted ? Math.round(h.bestE1rm * 10) / 10 : h.bestReps }));
  const totalVolume = history.reduce((a, h) => a + h.volume, 0);
  const totalSets = history.reduce((a, h) => a + h.sets.length, 0);

  return (
    <div className="space-y-6">
      <Link href="/training/library" className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted hover:text-fg"><ArrowLeft size={14} /> Biblioteca</Link>
      <header className="animate-fade-up">
        <div className="label-mono mb-2 text-violet-soft">◆ {CATEGORY_LABEL[ex.category] ?? ex.category}{ex.ownerId ? " · propio" : ""}</div>
        <h1 className="font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">{ex.name}</h1>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {ex.primaryMuscles.map((m) => <Pill key={m} color="#a78bfa">Principal · {MUSCLE_LABEL[m as MuscleKey]}</Pill>)}
          {ex.secondaryMuscles.map((m) => <Pill key={m}>Secundario · {MUSCLE_LABEL[m as MuscleKey]}</Pill>)}
          <Pill color="#60a5fa">{EQUIPMENT[ex.equipment as Equipment] ?? ex.equipment}</Pill>
          <Pill color="#34d399">{DIFFICULTY_LABEL[ex.difficulty] ?? ex.difficulty}</Pill>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Panel>
            <SectionTitle kicker="Demostración" title="Guía en vídeo" />
            <ExerciseVideo exerciseId={ex.id} name={ex.name} videoUrl={ex.videoUrl} userVideoUrl={media?.videoUrl ?? null} />
          </Panel>
          <Panel>
            <SectionTitle kicker="Ejecución" title="Cómo se hace" />
            <ol className="space-y-3">
              {ex.instructions.map((s, i) => (
                <li key={i} className="flex gap-3 text-sm leading-relaxed">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-violet/15 font-mono text-[11px] text-violet-soft">{i + 1}</span>
                  <span className="text-fg/90">{s}</span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="space-y-6 lg:col-span-2">
          {ex.mistakes.length > 0 && (
            <Panel>
              <SectionTitle kicker="Evita" title="Errores comunes" />
              <ul className="space-y-2">
                {ex.mistakes.map((m) => <li key={m} className="flex gap-2 text-sm text-muted"><AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-300" />{m}</li>)}
              </ul>
            </Panel>
          )}
          {alts.length > 0 && (
            <Panel>
              <SectionTitle kicker="Sustitutos" title="Ejercicios alternativos" />
              <ul className="space-y-1.5">
                {alts.map((a) => (
                  <li key={a.id}><Link href={`/training/library/${a.slug}`} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm hover:border-violet/40"><Repeat size={13} className="text-dim" />{a.name}<span className="ml-auto font-mono text-[10px] uppercase text-dim">{EQUIPMENT[a.equipment as Equipment]}</span></Link></li>
                ))}
              </ul>
            </Panel>
          )}
          <Panel>
            <SectionTitle kicker="Tus récords" title="Progresión de fuerza" />
            {best ? (
              <>
                <div className="mb-3 flex items-center gap-2 text-sm"><Trophy size={15} className="text-gold" /> Mejor: <b>{best.weightKg > 0 ? `${best.weightKg} kg × ${best.reps} (1RM est. ${best.e1rm.toFixed(1)} kg)` : `${best.reps} reps`}</b></div>
                {chart.length > 1 && <LineSeries data={chart} unit={weighted ? "kg 1RM est." : "reps"} height={160} />}
                {chart.length > 1 && <p className="mt-1 font-mono text-[10px] text-dim">Mejor {weighted ? "1RM estimado" : "repeticiones"} por sesión · últimas {chart.length} sesiones</p>}
                {best.weightKg > 0 && (
                  <div className="mt-4">
                    <div className="label-mono mb-2">Máximos estimados por repeticiones</div>
                    <div className="grid grid-cols-4 gap-1.5 text-center">
                      {[1, 3, 5, 8, 10, 12, 15, 20].map((r) => (
                        <div key={r} className="rounded-lg border border-line bg-black/20 py-1.5">
                          <div className="font-mono text-[9px] uppercase text-dim">{r}RM</div>
                          <div className="font-display text-sm font-semibold">{(Math.round(estimateRepMax(best.e1rm, r) * 2) / 2).toFixed(1)}</div>
                        </div>
                      ))}
                    </div>
                    <p className="mt-1.5 text-[10px] text-dim">Estimaciones con la fórmula de Epley. Menos fiables por encima de 12 repeticiones.</p>
                  </div>
                )}
              </>
            ) : (
              <p className="flex gap-2 text-sm text-muted"><CheckCircle2 size={15} className="mt-0.5 text-dim" />Registra este ejercicio en un entrenamiento para empezar a seguir tu progresión.</p>
            )}
          </Panel>
          {history.length > 0 && (
            <Panel>
              <SectionTitle kicker="Registro" title="Tus sesiones" />
              <div className="mb-3 grid grid-cols-3 gap-2 text-center">
                <div><div className="label-mono">Sesiones</div><div className="font-display text-lg font-semibold">{history.length}{history.length >= 30 ? "+" : ""}</div></div>
                <div><div className="label-mono">Series</div><div className="font-display text-lg font-semibold">{totalSets}</div></div>
                <div><div className="label-mono">Volumen</div><div className="whitespace-nowrap font-display text-lg font-semibold">{totalVolume >= 10000 ? `${(totalVolume / 1000).toFixed(1)}k` : Math.round(totalVolume).toLocaleString("es-ES")} kg</div></div>
              </div>
              <ul className="space-y-1.5">
                {history.slice(0, 8).map((h) => (
                  <li key={h.sessionId}>
                    <Link href={`/training/history/${h.sessionId}`} className="block rounded-lg border border-line px-3 py-2 transition hover:border-violet/40">
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-dim">
                        <span>{h.startedAt.toLocaleDateString("es-ES", { weekday: "short", month: "short", day: "numeric" })}</span>
                        <span>{h.volume > 0 ? `${Math.round(h.volume).toLocaleString("es-ES")} kg` : `${h.sets.reduce((a, x) => a + x.reps, 0)} reps`}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 font-mono text-xs">
                        {h.sets.map((x, i) => <span key={i} className={x.isPr ? "text-pink-300" : "text-muted"}>{x.weightKg > 0 ? `${x.weightKg}×${x.reps}` : `${x.reps}`}{x.isPr ? "★" : ""}</span>)}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
