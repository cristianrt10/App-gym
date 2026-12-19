import Link from "next/link";
import { and, asc, desc, eq } from "drizzle-orm";
import { ChevronRight, Flame, HeartPulse, Ruler, Settings, Swords, Trophy, Zap } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getAttributes, getHunter, getMuscles, getRecentEvents } from "@/lib/queries";
import { collectStats } from "@/lib/game/stats";
import { ACHIEVEMENTS, TIER_COLOR } from "@/lib/game/achievements";
import { RANK_DEFS, meetsRequirement } from "@/lib/game/levels";
import { ATTRIBUTE_META, EXPERIENCE, GOALS, MUSCLE_LABEL, type Goal } from "@/lib/game/constants";
import { Panel, ProgressBar, SectionTitle, Stat, Pill } from "@/components/ui";
import { RankBadge } from "@/components/game/rank-badge";
import { AvatarUpload } from "@/components/game/avatar-upload";
import { AttributeRadar } from "@/components/charts";
import { fmt } from "@/lib/utils/cn";

export const metadata = { title: "Perfil de cazador" };

export default async function ProfilePage() {
  const user = await requireUser();
  const p = user.profile;
  const hunter = getHunter(user.id);
  const stats = collectStats(user.id);
  const attrs = getAttributes(user.id);
  const muscles = getMuscles(user.id);
  const events = getRecentEvents(user.id, 15);
  const unlocked = db.select().from(schema.userAchievements).where(eq(schema.userAchievements.userId, user.id)).orderBy(desc(schema.userAchievements.unlockedAt)).all();
  const weights = db.select().from(schema.bodyMeasurements).where(and(eq(schema.bodyMeasurements.userId, user.id))).orderBy(asc(schema.bodyMeasurements.day)).all().filter((w) => w.weightKg != null);
  const next = hunter.next;
  const inputs = { level: hunter.level.level, workouts: stats.workouts, longestStreak: stats.longestStreak, minAttributeLevel: stats.minAttributeLevel };

  const links = [
    { href: "/profile/attributes", label: "Atributos", icon: Zap, sub: "FUE · VIT · RES · AGI · DIS" },
    { href: "/profile/muscles", label: "Progresión muscular", icon: Swords, sub: "Mapa anatómico y estadísticas" },
    { href: "/profile/achievements", label: "Sala de trofeos", icon: Trophy, sub: `${unlocked.length}/${ACHIEVEMENTS.length} desbloqueados` },
    { href: "/profile/body", label: "Transformación corporal", icon: Ruler, sub: "Peso, medidas, fotos" },
    { href: "/profile/recovery", label: "Recuperación", icon: HeartPulse, sub: "Sueño, energía, agujetas" },
    { href: "/profile/settings", label: "Ajustes", icon: Settings, sub: "Perfil, objetivos y metas" },
  ];

  return (
    <div className="space-y-6">
      {/* Identity card */}
      <Panel glow brackets className="relative overflow-hidden p-6 sm:p-8 animate-fade-up">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full blur-3xl" style={{ background: hunter.rank.glow }} />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <AvatarUpload path={p.avatarPath} name={p.hunterName} />
          <div className="min-w-0 flex-1">
            <div className="label-mono" style={{ color: hunter.rank.color }}>◆ {hunter.rank.title}</div>
            <h1 className="mt-1 truncate font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">{p.hunterName}</h1>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {p.goal && <Pill color="#a78bfa">{GOALS[p.goal as Goal]}</Pill>}
              {p.experience && <Pill>{EXPERIENCE[p.experience as keyof typeof EXPERIENCE] ?? p.experience}</Pill>}
              <Pill>{p.trainingDays.length} días / semana</Pill>
              {user.isDemo && <Pill color="#22d3ee">Demo</Pill>}
            </div>
            <div className="mt-4 flex items-center gap-3">
              <div className="font-display text-sm text-muted">NV. <span className="text-2xl font-bold text-fg">{hunter.level.level}</span></div>
              <ProgressBar value={hunter.level.progress} className="max-w-xs" />
              <span className="font-mono text-[11px] text-muted">{fmt(hunter.stats.totalXp)} XP</span>
            </div>
          </div>
          <RankBadge rank={hunter.stats.rank} size={110} />
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel className="grid grid-cols-2 gap-5 sm:grid-cols-4">
            <Stat label="Entrenos" value={stats.workouts} />
            <Stat label="Volumen" value={`${fmt(stats.totalVolume / 1000, 1)} t`} />
            <Stat label="Récords" value={stats.prs} />
            <Stat label="Mejor racha" value={<span className="flex items-center gap-1"><Flame size={18} className="text-orange-400" />{stats.longestStreak}d</span>} />
            <Stat label="Cardio" value={`${fmt(stats.cardioMinutes)} min`} />
            <Stat label="Movilidad" value={`${fmt(stats.mobilityMinutes)} min`} />
            <Stat label="Misiones" value={stats.missionsClaimed} />
            <Stat label="Peso" value={weights.length ? `${weights.at(-1)!.weightKg} kg` : "—"} sub={weights.length > 1 ? `${(weights.at(-1)!.weightKg! - weights[0].weightKg!).toFixed(1)} kg desde el inicio` : undefined} />
          </Panel>

          {/* Rank progression */}
          <Panel>
            <SectionTitle kicker="Asociación de cazadores" title="Progresión de rango" />
            <div className="mb-5 flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
              {RANK_DEFS.map((r) => {
                const achieved = meetsRequirement(inputs, r.requirement) || RANK_DEFS.findIndex((x) => x.rank === hunter.stats.rank) >= RANK_DEFS.indexOf(r);
                return (
                  <div key={r.rank} className="flex shrink-0 flex-col items-center gap-1">
                    <RankBadge rank={r.rank} size={44} locked={!achieved} />
                    <span className="font-mono text-[9px] uppercase text-dim">{r.label}</span>
                  </div>
                );
              })}
            </div>
            {next ? (
              <div>
                <div className="mb-3 text-sm text-muted">Requisitos para <span className="font-semibold" style={{ color: next.color }}>{next.title}</span> — recompensa: {next.reward}</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Req label="Nivel de cazador" cur={inputs.level} target={next.requirement.level} />
                  <Req label="Entrenamientos completados" cur={inputs.workouts} target={next.requirement.workouts} />
                  <Req label="Racha más larga (días)" cur={inputs.longestStreak} target={next.requirement.longestStreak} />
                  <Req label="Nivel del atributo más bajo" cur={inputs.minAttributeLevel} target={next.requirement.minAttributeLevel} />
                </div>
              </div>
            ) : <p className="text-sm text-muted">Has alcanzado el rango más alto. El SISTEMA te saluda.</p>}
          </Panel>

          {/* Progression history */}
          <Panel>
            <SectionTitle kicker="Crónica" title="Historial de progresión" />
            {events.length === 0 ? <p className="text-sm text-muted">Aquí quedarán registradas tus subidas de nivel, logros y récords.</p> : (
              <ol className="relative space-y-3 border-l border-line pl-4">
                {events.map((e) => (
                  <li key={e.id} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full" style={{ background: e.type === "rank_up" ? "#fbbf24" : e.type === "achievement" ? "#f472b6" : e.type === "pr" ? "#22d3ee" : "#8b5cf6" }} />
                    <div className="text-sm font-medium">{e.title}</div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-dim">{e.createdAt.toLocaleDateString("es-ES", { month: "short", day: "numeric", year: "numeric" })} · {e.body}</div>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel>
            <SectionTitle kicker="Estado" title="Atributos" />
            <AttributeRadar data={attrs.map((a) => ({ key: a.key, level: a.info.level }))} height={220} />
            <div className="mt-2 grid grid-cols-5 gap-1 text-center">
              {attrs.map((a) => <div key={a.key}><div className="font-display text-xs font-bold" style={{ color: ATTRIBUTE_META[a.key].color }}>{ATTRIBUTE_META[a.key].short}</div><div className="font-display text-lg">{a.info.level}</div></div>)}
            </div>
          </Panel>
          <Panel>
            <SectionTitle kicker="Grupos musculares top" title="Niveles musculares" />
            <ul className="space-y-2">
              {[...muscles].sort((a, b) => b.xp - a.xp).slice(0, 6).map((m) => (
                <li key={m.muscle} className="flex items-center gap-3 text-sm">
                  <span className="w-24 text-muted">{MUSCLE_LABEL[m.muscle]}</span>
                  <ProgressBar value={m.info.progress} height={4} />
                  <span className="w-10 text-right font-mono text-xs">Nv.{m.info.level}</span>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <SectionTitle kicker="Trofeos" title="Logros recientes" />
            {unlocked.length === 0 ? <p className="text-sm text-muted">Completa tu primer entrenamiento para ganar un trofeo.</p> : (
              <div className="flex flex-wrap gap-2">
                {unlocked.slice(0, 8).map((u) => {
                  const a = ACHIEVEMENTS.find((x) => x.code === u.code);
                  return a ? <Pill key={u.code} color={TIER_COLOR[a.tier]}><Trophy size={10} /> {a.title}</Pill> : null;
                })}
              </div>
            )}
          </Panel>
          <nav className="space-y-2">
            {links.map(({ href, label, icon: Icon, sub }) => (
              <Link key={href} href={href} className="panel flex items-center gap-3 !rounded-xl px-4 py-3 transition hover:border-violet/40">
                <Icon size={18} className="text-violet-soft" />
                <div className="flex-1"><div className="text-sm font-medium">{label}</div><div className="text-[11px] text-dim">{sub}</div></div>
                <ChevronRight size={16} className="text-dim" />
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}

function Req({ label, cur, target }: { label: string; cur: number; target: number }) {
  const ok = cur >= target;
  return (
    <div className="rounded-xl border border-line bg-black/20 p-3">
      <div className="flex justify-between text-xs"><span className="text-muted">{label}</span><span className={`font-mono ${ok ? "text-success" : ""}`}>{Math.min(cur, target)}/{target}</span></div>
      <ProgressBar value={target ? cur / target : 1} height={4} className="mt-2" color={ok ? "#34d399" : undefined} />
    </div>
  );
}
