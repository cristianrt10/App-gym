import Link from "next/link";
import { and, eq, gte, lte } from "drizzle-orm";
import { ArrowRight, Bot, Flame, Moon, Play, Sparkles, Zap, Info, CheckCircle2, AlertTriangle } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getAttributes, getDayNutrition, getHunter, getMuscles, getRecentEvents, getActiveSession, userToday, xpByDay, readyMissionCount } from "@/lib/queries";
import { listMissions } from "@/lib/game/missions";
import { buildRecommendations } from "@/lib/recommendations";
import { listRoutines } from "@/lib/training";
import { isAIConfigured } from "@/lib/ai/client";
import { ATTRIBUTE_META, MUSCLE_LABEL } from "@/lib/game/constants";
import { addDays, formatDay, lastNDays, weekStart, weekday } from "@/lib/utils/date";
import { Panel, ProgressBar, SectionTitle, ButtonLink, Pill } from "@/components/ui";
import { RankBadge } from "@/components/game/rank-badge";
import { SystemGreeting } from "@/components/game/system-greeting";
import { MissionCard } from "@/components/game/mission-card";
import { BarSeries, Ring } from "@/components/charts";
import { MuscleMapLink } from "./muscle-map-link";
import { StartWorkoutButton } from "@/components/training/start-workout-button";
import { fmt } from "@/lib/utils/cn";

export const metadata = { title: "System" };

export default async function HomePage() {
  const user = await requireUser();
  const p = user.profile;
  const today = userToday(p);
  const hunter = getHunter(user.id);
  const missions = listMissions(p, today);
  const daily = missions.filter((m) => m.period === "daily");
  const attrs = getAttributes(user.id);
  const muscles = getMuscles(user.id);
  const nutrition = getDayNutrition(user.id, today);
  const recs = buildRecommendations(p, today);
  const events = getRecentEvents(user.id, 6);
  const active = getActiveSession(user.id);
  const isTrainingDay = p.trainingDays.includes(weekday(today));
  const routines = listRoutines(user.id);
  const todaysRoutine = routines.find((r) => r.scheduledDays.includes(weekday(today))) ?? null;

  const days = lastNDays(today, 7);
  const xp = xpByDay(user.id, days[0]);
  const weekData = days.map((d) => ({ label: formatDay(d, { weekday: "short" }), value: Math.max(0, xp.find((x) => x.day === d)?.xp ?? 0) }));
  const ws = weekStart(today);
  const weekWorkouts = db.select({ id: schema.workoutSessions.id }).from(schema.workoutSessions)
    .where(and(eq(schema.workoutSessions.userId, user.id), eq(schema.workoutSessions.status, "completed"), gte(schema.workoutSessions.day, ws), lte(schema.workoutSessions.day, addDays(ws, 6)))).all().length;
  const todayDone = db.select({ id: schema.workoutSessions.id }).from(schema.workoutSessions)
    .where(and(eq(schema.workoutSessions.userId, user.id), eq(schema.workoutSessions.status, "completed"), eq(schema.workoutSessions.day, today))).all().length > 0;

  const readyCount = readyMissionCount(p);
  const claimed = daily.filter((m) => m.status === "claimed").length;
  const ai = isAIConfigured();

  return (
    <div className="space-y-5">
      {/* ── SYSTEM header ── */}
      <Panel glow brackets className="relative overflow-hidden p-5 sm:p-7 animate-fade-up">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-violet/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <div className="label-mono mb-3 text-violet-soft">◆ System · {formatDay(today, { weekday: "long", month: "long", day: "numeric" })}</div>
            <SystemGreeting lines={[`HELLO, ${p.hunterName.toUpperCase()}.`, readyCount ? `${readyCount} mission reward${readyCount > 1 ? "s" : ""} ready to claim.` : "Your daily missions are ready.", "Your evolution continues."]} />
          </div>
          <div className="flex items-center gap-5">
            <RankBadge rank={hunter.stats.rank} size={76} />
            <div>
              <div className="label-mono">Level</div>
              <div className="font-display text-6xl font-bold leading-none tabular-nums">{hunter.level.level}</div>
              <div className="mt-1 font-mono text-[11px] uppercase tracking-wider" style={{ color: hunter.rank.color }}>{hunter.rank.title}</div>
            </div>
          </div>
        </div>
        <div className="relative mt-6">
          <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] text-muted">
            <span className="flex items-center gap-1.5"><Zap size={12} className="text-violet-soft" /> {fmt(hunter.level.xpIntoLevel)} / {fmt(hunter.level.xpForNext)} XP</span>
            <span>{fmt(hunter.level.xpForNext - hunter.level.xpIntoLevel)} XP to Lv. {hunter.level.level + 1}</span>
          </div>
          <ProgressBar value={hunter.level.progress} height={10} />
          <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
            <MiniStat label="Total XP" value={fmt(hunter.stats.totalXp)} />
            <MiniStat label="Streak" value={<span className="flex items-center gap-1"><Flame size={18} className="text-orange-400" />{hunter.stats.streak}d</span>} />
            <MiniStat label="This week" value={`${weekWorkouts}/${p.trainingDays.length || "—"}`} sub="workouts" />
            <MiniStat label="Missions" value={`${claimed}/${daily.length}`} sub="claimed today" className="hidden sm:block" />
          </div>
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* ── Left column: today ── */}
        <div className="space-y-5 lg:col-span-2">
          {/* Training status */}
          <Panel className="animate-fade-up">
            <SectionTitle kicker="Training status" title={active ? "Workout in progress" : todayDone ? "Today's training complete" : isTrainingDay ? "Training day" : "Rest day"} />
            {active ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm text-muted"><span className="font-semibold text-fg">{active.name}</span> · started {active.startedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
                <ButtonLink href={`/training/workout/${active.id}`}><Play size={16} /> Resume workout</ButtonLink>
              </div>
            ) : todayDone ? (
              <div className="flex items-center gap-3 text-sm text-muted"><CheckCircle2 className="text-success" size={20} /> Session logged. Refuel, hydrate and log your recovery tonight.</div>
            ) : isTrainingDay ? (
              todaysRoutine ? (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="font-display text-lg font-semibold">{todaysRoutine.name}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {todaysRoutine.items.slice(0, 5).map((i) => <Pill key={i.re.id}>{i.ex.name}</Pill>)}
                      {todaysRoutine.items.length > 5 && <Pill>+{todaysRoutine.items.length - 5}</Pill>}
                    </div>
                  </div>
                  <StartWorkoutButton routineId={todaysRoutine.id} />
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
                  No routine is scheduled for today.
                  <ButtonLink href="/training" variant="secondary">Choose a routine <ArrowRight size={14} /></ButtonLink>
                </div>
              )
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-sm text-muted"><Moon size={20} className="text-teal-300" /> Recovery is part of progression. Light cardio, mobility and a check-in keep your streak alive.</div>
                <ButtonLink href="/profile/recovery" variant="secondary">Log recovery</ButtonLink>
              </div>
            )}
          </Panel>

          {/* Daily missions */}
          <div className="animate-fade-up">
            <SectionTitle kicker="Quest log" title="Daily missions" action={<Link href="/missions" className="font-mono text-[11px] uppercase tracking-wider text-violet-soft hover:underline">All missions →</Link>} />
            <div className="grid gap-3 sm:grid-cols-2">
              {daily.slice(0, 6).map((m, i) => <MissionCard key={m.id} m={m} index={i} />)}
            </div>
          </div>

          {/* Weekly XP */}
          <Panel className="animate-fade-up">
            <SectionTitle kicker="Weekly progress" title="XP earned · last 7 days" action={<span className="font-display text-lg font-semibold text-violet-soft">{fmt(weekData.reduce((a, d) => a + d.value, 0))} XP</span>} />
            <BarSeries data={weekData} />
          </Panel>
        </div>

        {/* ── Right column ── */}
        <div className="space-y-5">
          {/* Nutrition */}
          <Panel className="animate-fade-up">
            <SectionTitle kicker="Nutrition" title="Today's fuel" action={<Link href="/nutrition" className="font-mono text-[11px] uppercase tracking-wider text-violet-soft hover:underline">Log →</Link>} />
            {p.calorieTarget ? (
              <div className="flex items-center gap-5">
                <Ring value={nutrition.totals.calories / p.calorieTarget} size={112} color="#8b5cf6">
                  <div className="font-display text-xl font-bold tabular-nums">{fmt(Math.max(0, p.calorieTarget - nutrition.totals.calories))}</div>
                  <div className="font-mono text-[9px] uppercase tracking-wider text-dim">kcal left</div>
                </Ring>
                <div className="flex-1 space-y-2.5">
                  <Macro label="Protein" v={nutrition.totals.protein} t={p.proteinTarget} color="#34d399" />
                  <Macro label="Carbs" v={nutrition.totals.carbs} t={p.carbTarget} color="#60a5fa" />
                  <Macro label="Fat" v={nutrition.totals.fat} t={p.fatTarget} color="#fbbf24" />
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted">Set your targets in <Link className="text-violet-soft" href="/profile/settings">settings</Link>.</p>
            )}
          </Panel>

          {/* Attributes */}
          <Panel className="animate-fade-up">
            <SectionTitle kicker="Status window" title="Attributes" action={<Link href="/profile/attributes" className="font-mono text-[11px] uppercase tracking-wider text-violet-soft hover:underline">Details →</Link>} />
            <div className="space-y-3">
              {attrs.map((a) => (
                <div key={a.key}>
                  <div className="mb-1 flex items-baseline justify-between">
                    <span className="font-display text-sm font-semibold tracking-wider" style={{ color: ATTRIBUTE_META[a.key].color }}>{a.key} <span className="ml-1 font-sans text-xs font-normal text-dim">{ATTRIBUTE_META[a.key].name}</span></span>
                    <span className="font-mono text-xs tabular-nums text-muted">Lv. {a.info.level}</span>
                  </div>
                  <ProgressBar value={a.info.progress} height={5} color={ATTRIBUTE_META[a.key].color} />
                </div>
              ))}
            </div>
          </Panel>

          {/* Muscles */}
          <Panel className="animate-fade-up">
            <SectionTitle kicker="Muscle development" title="Body map" action={<Link href="/profile/muscles" className="font-mono text-[11px] uppercase tracking-wider text-violet-soft hover:underline">Details →</Link>} />
            <MuscleMapLink data={muscles.map((m) => ({ muscle: m.muscle, level: m.info.level, stale: m.sessions > 0 && (!m.lastTrainedAt || Date.now() - m.lastTrainedAt.getTime() > 8 * 86400000) }))} />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {[...muscles].sort((a, b) => b.xp - a.xp).slice(0, 3).map((m) => <Pill key={m.muscle} color="#a78bfa">{MUSCLE_LABEL[m.muscle]} {m.info.level}</Pill>)}
            </div>
          </Panel>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Recommendations */}
        <Panel className="animate-fade-up">
          <SectionTitle kicker="System analysis · rule-based" title="Recommendations" action={
            <Link href="/ai" className="flex items-center gap-1.5 rounded-full border border-violet/30 bg-violet/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-violet-soft hover:bg-violet/20">
              <Bot size={12} /> {ai ? "Ask SYSTEM AI" : "AI offline"}
            </Link>
          } />
          <div className="space-y-2">
            {recs.length === 0 && <p className="text-sm text-muted">Log a workout, meal or recovery check-in to unlock personalized analysis.</p>}
            {recs.map((r) => {
              const Icon = r.tone === "warn" ? AlertTriangle : r.tone === "good" ? Sparkles : Info;
              const color = r.tone === "warn" ? "text-amber-300" : r.tone === "good" ? "text-success" : "text-azure-soft";
              const inner = (
                <div className="flex gap-3 rounded-xl border border-line bg-white/[0.015] p-3 transition hover:border-line-strong">
                  <Icon size={16} className={`mt-0.5 shrink-0 ${color}`} />
                  <div>
                    <div className="text-sm font-semibold">{r.title}</div>
                    <div className="mt-0.5 text-xs leading-relaxed text-muted">{r.body}</div>
                  </div>
                </div>
              );
              return r.href ? <Link key={r.id} href={r.href} className="block">{inner}</Link> : <div key={r.id}>{inner}</div>;
            })}
          </div>
        </Panel>

        {/* System log */}
        <Panel className="animate-fade-up">
          <SectionTitle kicker="System log" title="Recent events" action={<Link href="/profile" className="font-mono text-[11px] uppercase tracking-wider text-violet-soft hover:underline">History →</Link>} />
          {events.length === 0 ? (
            <p className="text-sm text-muted">No events yet. Complete your first mission to write history.</p>
          ) : (
            <ol className="relative space-y-3 border-l border-line pl-4">
              {events.map((e) => (
                <li key={e.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-violet shadow-[0_0_8px_#8b5cf6]" />
                  <div className="text-sm font-medium">{e.title}</div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-dim">{e.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {e.body}</div>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </div>
  );
}

function MiniStat({ label, value, sub, className }: { label: string; value: React.ReactNode; sub?: string; className?: string }) {
  return (
    <div className={`rounded-xl border border-line bg-black/20 px-3 py-2.5 ${className ?? ""}`}>
      <div className="label-mono !text-[9.5px]">{label}</div>
      <div className="mt-0.5 font-display text-xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="text-[10px] text-dim">{sub}</div>}
    </div>
  );
}

function Macro({ label, v, t, color }: { label: string; v: number; t: number | null; color: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs"><span className="text-muted">{label}</span><span className="font-mono tabular-nums">{Math.round(v)}{t ? ` / ${t}` : ""} g</span></div>
      <ProgressBar value={t ? v / t : 0} height={4} color={color} />
    </div>
  );
}
