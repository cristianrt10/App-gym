import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { BookOpen, Bot, Clock, Dumbbell, Flame, Play, Plus, Sparkles, Trophy } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { listRoutines } from "@/lib/training";
import { getActiveSession, userToday } from "@/lib/queries";
import { SPLITS } from "@/lib/data/splits";
import { DAY_NAMES } from "@/lib/game/constants";
import { formatDuration } from "@/lib/utils/date";
import { ButtonLink, EmptyState, PageHeader, Panel, Pill, SectionTitle } from "@/components/ui";
import { RoutineActions, TemplateButton } from "@/components/training/routine-actions";
import { StartWorkoutButton } from "@/components/training/start-workout-button";
import { ActivityLogger } from "@/components/training/activity-logger";
import { fmt } from "@/lib/utils/cn";

export const metadata = { title: "Entrenamiento" };

export default async function TrainingPage() {
  const user = await requireUser();
  const today = userToday(user.profile);
  const routines = listRoutines(user.id);
  const active = getActiveSession(user.id);
  const history = db.select().from(schema.workoutSessions)
    .where(and(eq(schema.workoutSessions.userId, user.id), eq(schema.workoutSessions.status, "completed")))
    .orderBy(desc(schema.workoutSessions.startedAt)).limit(8).all();
  const activities = db.select().from(schema.activityLogs)
    .where(and(eq(schema.activityLogs.userId, user.id), eq(schema.activityLogs.day, today))).orderBy(desc(schema.activityLogs.createdAt)).all();

  // Best PR per exercise
  const prRows = db.select({ pr: schema.personalRecords, ex: schema.exercises }).from(schema.personalRecords)
    .innerJoin(schema.exercises, eq(schema.personalRecords.exerciseId, schema.exercises.id))
    .where(eq(schema.personalRecords.userId, user.id)).orderBy(desc(schema.personalRecords.e1rm)).all();
  const bestByEx = new Map<string, (typeof prRows)[number]>();
  for (const r of prRows) if (!bestByEx.has(r.ex.id)) bestByEx.set(r.ex.id, r);
  const prs = [...bestByEx.values()].sort((a, b) => b.pr.achievedAt.getTime() - a.pr.achievedAt.getTime()).slice(0, 8);

  const sessionIds = history.map((h) => h.id);
  const prCounts = sessionIds.length
    ? db.select({ sessionId: schema.setLogs.sessionId }).from(schema.setLogs).where(and(inArray(schema.setLogs.sessionId, sessionIds), eq(schema.setLogs.isPr, true))).all()
    : [];

  return (
    <div className="space-y-6">
      <PageHeader kicker="Entrenamiento" title="Puerta de la mazmorra" subtitle="Crea rutinas, entrena con seguimiento en directo y registra cardio y movilidad. Cada serie completada alimenta tus músculos, atributos y XP."
        action={<div className="flex gap-2"><ButtonLink href="/training/library" variant="secondary"><BookOpen size={16} /> Biblioteca de ejercicios</ButtonLink><StartWorkoutButton routineId={null} label="Libre" variant="secondary" /></div>} />

      {active && (
        <Panel glow className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="label-mono text-violet-soft">◆ Sesión activa</div>
            <div className="font-display text-lg font-semibold">{active.name}</div>
          </div>
          <ButtonLink href={`/training/workout/${active.id}`}><Play size={16} /> Continuar</ButtonLink>
        </Panel>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section>
            <SectionTitle kicker="Tus rutinas" title="Rutinas" action={
              <div className="flex gap-2">
                <ButtonLink href="/ai?tab=plan" variant="ghost" size="sm"><Bot size={14} /> Plan con IA</ButtonLink>
                <ButtonLink href="/training/routines/new" size="sm"><Plus size={14} /> Nueva rutina</ButtonLink>
              </div>
            } />
            {routines.length === 0 ? (
              <EmptyState icon={<Dumbbell size={28} />} title="Aún no tienes rutinas" body="Añade abajo una plantilla probada, genera una con SYSTEM AI o crea la tuya." action={<ButtonLink href="/training/routines/new"><Plus size={16} /> Crear una rutina</ButtonLink>} />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {routines.map((r) => (
                  <Panel key={r.id} className="flex flex-col !p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate font-display text-base font-semibold">{r.name}</h3>
                          {r.source === "ai" && <Pill color="#a78bfa"><Sparkles size={10} /> IA</Pill>}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-dim">
                          {r.items.length} ejercicios · {r.items.reduce((a, i) => a + i.re.sets, 0)} series
                          {r.scheduledDays.length > 0 && ` · ${r.scheduledDays.map((d) => DAY_NAMES[d]).join(" ")}`}
                        </div>
                      </div>
                      <RoutineActions id={r.id} />
                    </div>
                    <div className="mt-3 flex flex-1 flex-wrap content-start gap-1.5">
                      {r.items.slice(0, 6).map((i) => <Pill key={i.re.id}>{i.ex.name}</Pill>)}
                      {r.items.length > 6 && <Pill>+{r.items.length - 6} más</Pill>}
                    </div>
                    <StartWorkoutButton routineId={r.id} size="sm" className="mt-4 w-full" />
                  </Panel>
                ))}
              </div>
            )}
          </section>

          <section>
            <SectionTitle kicker="Plantillas predefinidas" title="Plantillas de entrenamiento" />
            <div className="grid gap-3 sm:grid-cols-2">
              {SPLITS.map((s) => (
                <div key={s.key} className="rounded-2xl border border-line bg-surface/50 p-4">
                  <div className="flex items-center justify-between">
                    <div className="font-display font-semibold">{s.name}</div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted">{s.daysPerWeek}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted">{s.description}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="font-mono text-[10px] text-dim">{s.days.map((d) => d.name).join(" · ")}</div>
                    <TemplateButton splitKey={s.key} />
                  </div>
                </div>
              ))}
              <Link href="/training/routines/new" className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong p-4 text-sm text-muted transition hover:border-violet/40 hover:text-fg">
                <Plus size={16} /> Plantilla propia: créala desde cero
              </Link>
            </div>
          </section>

          <section>
            <SectionTitle kicker="Registro de entrenamiento" title="Historial de entrenamientos" action={history.length > 0 ? <ButtonLink href="/training/history" variant="ghost" size="sm">Calendario y todas las sesiones</ButtonLink> : undefined} />
            {history.length === 0 ? (
              <EmptyState icon={<Clock size={28} />} title="Ningún entrenamiento completado" body="Aquí aparecerán tus sesiones terminadas con volumen, duración y XP." />
            ) : (
              <div className="space-y-2">
                {history.map((h) => {
                  const prsIn = prCounts.filter((p) => p.sessionId === h.id).length;
                  return (
                    <Link key={h.id} href={`/training/history/${h.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface/50 px-4 py-3 transition hover:border-line-strong">
                      <div className="min-w-0">
                        <div className="truncate font-medium">{h.name}</div>
                        <div className="font-mono text-[10px] uppercase tracking-wider text-dim">
                          {h.startedAt.toLocaleDateString("es-ES", { weekday: "short", month: "short", day: "numeric" })} · {formatDuration(h.durationSec ?? 0)} · {h.completedSets} series · {fmt(h.totalVolume)} kg
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {prsIn > 0 && <Pill color="#f472b6"><Flame size={10} /> {prsIn} récord{prsIn > 1 ? "s" : ""}</Pill>}
                        <span className="font-display text-sm font-semibold text-violet-soft">+{h.xpAwarded} XP</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <Panel>
            <SectionTitle kicker="Registro rápido" title="Cardio · movilidad · pasos" />
            <ActivityLogger today={activities.map((a) => ({ id: a.id, type: a.type, subtype: a.subtype, durationMin: a.durationMin, distanceKm: a.distanceKm, steps: a.steps }))} />
          </Panel>
          <Panel>
            <SectionTitle kicker="Salón de récords" title="Récords personales" action={prs.length > 0 ? <ButtonLink href="/training/records" variant="ghost" size="sm">Todos los récords</ButtonLink> : undefined} />
            {prs.length === 0 ? (
              <p className="text-sm text-muted">Tu primera sesión en cada ejercicio fija una marca base. Supérala para registrar un récord.</p>
            ) : (
              <ul className="space-y-2">
                {prs.map(({ pr, ex }) => (
                  <li key={pr.id} className="flex items-center justify-between gap-2 border-b border-line pb-2 last:border-0">
                    <div className="min-w-0">
                      <Link href={`/training/library/${ex.slug}`} className="block truncate text-sm font-medium hover:text-violet-soft">{ex.name}</Link>
                      <div className="font-mono text-[10px] text-dim">{pr.achievedAt.toLocaleDateString("es-ES", { month: "short", day: "numeric" })}</div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-1 font-display text-sm font-semibold"><Trophy size={12} className="text-gold" /> {pr.weightKg > 0 ? `${pr.weightKg} kg × ${pr.reps}` : `${pr.reps} reps`}</div>
                      {pr.weightKg > 0 && <div className="font-mono text-[10px] text-dim">1RM est. {pr.e1rm.toFixed(1)} kg</div>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
