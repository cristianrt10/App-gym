import Link from "next/link";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { ArrowLeft, ChevronLeft, ChevronRight, Clock, Flame } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { userToday } from "@/lib/queries";
import { sessionsSince } from "@/lib/training-stats";
import { addDays, formatDay, formatDuration, weekStart } from "@/lib/utils/date";
import { BarSeries } from "@/components/charts";
import { ButtonLink, EmptyState, PageHeader, Panel, Pill, SectionTitle, Stat } from "@/components/ui";
import { cn, fmt } from "@/lib/utils/cn";

export const metadata = { title: "Historial de entrenamientos" };

const PAGE_SIZE = 20;
const WEEKS = 12;

export default async function WorkoutHistoryPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await requireUser();
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Math.floor(Number(pageParam) || 1));
  const today = userToday(user.profile);

  const where = and(eq(schema.workoutSessions.userId, user.id), eq(schema.workoutSessions.status, "completed"));
  const total = Number(db.select({ c: sql<number>`count(*)` }).from(schema.workoutSessions).where(where).get()?.c ?? 0);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const list = db.select().from(schema.workoutSessions).where(where).orderBy(desc(schema.workoutSessions.startedAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE).all();
  const prRows = list.length
    ? db.select({ sessionId: schema.setLogs.sessionId }).from(schema.setLogs).where(and(inArray(schema.setLogs.sessionId, list.map((h) => h.id)), eq(schema.setLogs.isPr, true))).all()
    : [];

  // Last 12 weeks (Monday-based) for the calendar and weekly charts.
  const firstMonday = addDays(weekStart(today), -7 * (WEEKS - 1));
  const recent = sessionsSince(user.id, firstMonday);
  const byDay = new Map<string, number>();
  for (const s of recent) byDay.set(s.day, (byDay.get(s.day) ?? 0) + 1);
  const weeks = Array.from({ length: WEEKS }, (_, w) => {
    const start = addDays(firstMonday, w * 7);
    const end = addDays(start, 6);
    const inWeek = recent.filter((s) => s.day >= start && s.day <= end);
    return { start, days: Array.from({ length: 7 }, (_, d) => addDays(start, d)), sessions: inWeek.length, volume: inWeek.reduce((a, s) => a + s.totalVolume, 0), sets: inWeek.reduce((a, s) => a + s.completedSets, 0) };
  });
  const last4 = weeks.slice(-4);
  const avgPerWeek = last4.reduce((a, w) => a + w.sessions, 0) / 4;
  const totalTime = recent.reduce((a, s) => a + (s.durationSec ?? 0), 0);

  // Group the page by month.
  const groups = new Map<string, typeof list>();
  for (const h of list) {
    const key = h.startedAt.toLocaleDateString("es-ES", { month: "long", year: "numeric" });
    groups.set(key, [...(groups.get(key) ?? []), h]);
  }

  return (
    <div className="space-y-6">
      <Link href="/training" className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted hover:text-fg"><ArrowLeft size={14} /> Entreno</Link>
      <PageHeader kicker="Registro de entrenamiento" title="Historial de entrenamientos" subtitle="Todas las sesiones completadas, tu calendario de entrenamiento y el volumen semanal." />

      {total === 0 ? (
        <EmptyState icon={<Clock size={28} />} title="Ningún entrenamiento completado" body="Termina un entrenamiento y aparecerá aquí con volumen, duración y XP." action={<ButtonLink href="/training">Ir a entreno</ButtonLink>} />
      ) : (
        <>
          <Panel className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Entrenamientos totales" value={fmt(total)} />
            <Stat label="Por semana · últimas 4" value={avgPerWeek.toFixed(1)} />
            <Stat label={`Series · ${WEEKS} semanas`} value={fmt(recent.reduce((a, s) => a + s.completedSets, 0))} />
            <Stat label={`Tiempo · ${WEEKS} semanas`} value={formatDuration(totalTime)} />
          </Panel>

          <div className="grid gap-6 lg:grid-cols-5">
            <Panel className="self-start lg:col-span-2">
              <SectionTitle kicker={`Últimas ${WEEKS} semanas`} title="Calendario de entrenamiento" />
              <div className="flex gap-2">
                <div className="grid grid-rows-7 gap-1 pt-0 font-mono text-[9px] text-dim">
                  {["L", "M", "X", "J", "V", "S", "D"].map((d, i) => <span key={i} className="flex h-4 items-center">{d}</span>)}
                </div>
                <div className="grid flex-1 grid-flow-col grid-rows-7 gap-1" role="grid" aria-label="Días de entrenamiento">
                  {weeks.flatMap((w) => w.days).map((d) => {
                    const n = byDay.get(d) ?? 0;
                    const future = d > today;
                    return (
                      <span key={d} title={`${formatDay(d, { weekday: "short", month: "short", day: "numeric" })}${n ? ` · ${n} entrenamiento${n > 1 ? "s" : ""}` : ""}`}
                        className={cn("h-4 rounded-[4px] border", future ? "border-transparent bg-transparent" : n ? "border-violet/60 bg-violet/70 shadow-[0_0_8px_rgba(139,92,246,0.45)]" : "border-line bg-white/[0.03]", d === today && "ring-1 ring-cyan")} />
                    );
                  })}
                </div>
              </div>
              <div className="mt-2 flex justify-between font-mono text-[9px] uppercase text-dim">
                <span>{formatDay(firstMonday)}</span><span>Hoy</span>
              </div>
            </Panel>
            <Panel className="lg:col-span-3">
              <SectionTitle kicker="Semanal" title="Volumen levantado" />
              <BarSeries data={weeks.map((w) => ({ label: formatDay(w.start), value: Math.round(w.volume) }))} unit="kg" />
              <div className="mt-4 label-mono mb-1">Entrenamientos por semana</div>
              <BarSeries data={weeks.map((w) => ({ label: formatDay(w.start), value: w.sessions }))} unit="entrenos" height={110} color="#22d3ee" />
            </Panel>
          </div>

          <section className="space-y-5">
            {[...groups.entries()].map(([month, rows]) => (
              <div key={month}>
                <div className="label-mono mb-2">{month}</div>
                <div className="space-y-2">
                  {rows.map((h) => {
                    const prsIn = prRows.filter((p) => p.sessionId === h.id).length;
                    return (
                      <Link key={h.id} href={`/training/history/${h.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface/50 px-4 py-3 transition hover:border-line-strong">
                        <div className="min-w-0">
                          <div className="truncate font-medium">{h.name}</div>
                          <div className="font-mono text-[10px] uppercase tracking-wider text-dim">
                            {h.startedAt.toLocaleDateString("es-ES", { weekday: "short", month: "short", day: "numeric" })} · {formatDuration(h.durationSec ?? 0)} · {h.completedSets} series · {fmt(h.totalVolume)} kg{h.perceivedEffort ? ` · RPE ${h.perceivedEffort}` : ""}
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
              </div>
            ))}
          </section>

          {pages > 1 && (
            <nav className="flex items-center justify-center gap-3" aria-label="Paginación">
              {page > 1 ? <ButtonLink href={`/training/history?page=${page - 1}`} variant="secondary" size="sm"><ChevronLeft size={14} /> Más recientes</ButtonLink> : <span className="w-[86px]" />}
              <span className="font-mono text-xs text-dim">Página {page} de {pages}</span>
              {page < pages ? <ButtonLink href={`/training/history?page=${page + 1}`} variant="secondary" size="sm">Anteriores <ChevronRight size={14} /></ButtonLink> : <span className="w-[86px]" />}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
