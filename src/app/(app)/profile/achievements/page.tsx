import Link from "next/link";
import { eq } from "drizzle-orm";
import { EyeOff, Lock, Sparkles, Trophy } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { ACHIEVEMENTS, ACHIEVEMENT_CATEGORIES, TIER_COLOR, TIER_LABEL, CATEGORY_LABEL_ES, TIER_ORDER, achievementProgress, type AchievementDef } from "@/lib/game/achievements";
import { collectStats, type HunterAggregate } from "@/lib/game/stats";
import { PageHeader, Panel, ProgressBar, SectionTitle } from "@/components/ui";
import { cn, fmt } from "@/lib/utils/cn";

export const metadata = { title: "Trophy room" };

const FILTERS = { all: "Todos", unlocked: "Desbloqueados", locked: "Bloqueados" } as const;
type Filter = keyof typeof FILTERS;

export default async function AchievementsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const filter: Filter = sp.filter === "unlocked" || sp.filter === "locked" ? sp.filter : "all";
  const stats = collectStats(user.id);
  const unlocked = new Map(db.select().from(schema.userAchievements).where(eq(schema.userAchievements.userId, user.id)).all().map((u) => [u.code, u.unlockedAt]));
  const total = ACHIEVEMENTS.length;
  const earned = ACHIEVEMENTS.filter((a) => unlocked.has(a.code));
  const titles = earned.filter((a) => a.titleReward).map((a) => a.titleReward!);
  const closest = ACHIEVEMENTS.filter((a) => !unlocked.has(a.code) && !a.secret)
    .map((a) => ({ a, p: achievementProgress(a, stats) }))
    .filter((x) => x.p.ratio > 0)
    .sort((x, y) => y.p.ratio - x.p.ratio)
    .slice(0, 3);
  const visible = (a: AchievementDef) => (filter === "all" ? true : filter === "unlocked" ? unlocked.has(a.code) : !unlocked.has(a.code));

  return (
    <div className="space-y-6">
      <PageHeader kicker="Sala de trofeos" title="Logros" subtitle={`${earned.length} de ${total} desbloqueados · ${fmt(earned.reduce((s, a) => s + a.xp, 0))} XP ganada con trofeos`} />
      <ProgressBar value={earned.length / total} height={6} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {TIER_ORDER.map((tier) => {
          const all = ACHIEVEMENTS.filter((a) => a.tier === tier);
          const got = all.filter((a) => unlocked.has(a.code)).length;
          const color = TIER_COLOR[tier];
          return (
            <Panel key={tier} className="!p-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em]" style={{ color }}>{TIER_LABEL[tier]}</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums">{got}<span className="text-sm text-muted"> / {all.length}</span></div>
              <ProgressBar value={all.length ? got / all.length : 0} height={3} color={color} className="mt-2" />
            </Panel>
          );
        })}
      </div>

      {titles.length > 0 && (
        <Panel className="!p-4">
          <div className="label-mono mb-2">Títulos de cazador obtenidos</div>
          <div className="flex flex-wrap gap-2">
            {titles.map((t) => (
              <span key={t} className="rounded-full border border-violet-400/40 bg-violet-500/10 px-3 py-1 font-display text-xs text-violet-200">「{t}」</span>
            ))}
          </div>
        </Panel>
      )}

      {closest.length > 0 && filter !== "unlocked" && (
        <section>
          <SectionTitle kicker="Casi lo tienes" title="Próximos trofeos" />
          <div className="grid gap-3 sm:grid-cols-3">
            {closest.map(({ a }) => <AchievementCard key={a.code} a={a} stats={stats} at={undefined} />)}
          </div>
        </section>
      )}

      <nav className="flex gap-2" aria-label="Filtrar logros">
        {(Object.keys(FILTERS) as Filter[]).map((f) => (
          <Link key={f} href={f === "all" ? "/profile/achievements" : `/profile/achievements?filter=${f}`}
            className={cn("rounded-lg border px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition", filter === f ? "border-violet-400/60 bg-violet-500/15 text-fg" : "border-line text-muted hover:text-fg")}>
            {FILTERS[f]}
          </Link>
        ))}
      </nav>

      {ACHIEVEMENT_CATEGORIES.map((cat) => {
        const list = ACHIEVEMENTS.filter((a) => a.category === cat && visible(a));
        if (!list.length) return null;
        return (
          <section key={cat}>
            <div className="label-mono mb-3">{CATEGORY_LABEL_ES[cat]}</div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((a) => <AchievementCard key={a.code} a={a} stats={stats} at={unlocked.get(a.code)} />)}
            </div>
          </section>
        );
      })}
      {!ACHIEVEMENTS.some(visible) && <p className="text-sm text-muted">Aún no hay nada aquí: tu primer trofeo está a un entrenamiento de distancia.</p>}
    </div>
  );
}

function AchievementCard({ a, stats, at }: { a: AchievementDef; stats: HunterAggregate; at: Date | undefined }) {
  const hidden = a.secret && !at;
  const p = achievementProgress(a, stats);
  const color = TIER_COLOR[a.tier];
  return (
    <Panel className={cn("relative overflow-hidden !p-4", !at && "opacity-70")} style={at ? { boxShadow: `0 0 0 1px ${color}55, 0 0 30px ${color}22` } : undefined}>
      {at && <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full blur-2xl" style={{ background: `${color}33` }} />}
      <div className="relative flex items-start gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border" style={{ borderColor: at ? `${color}88` : "rgba(255,255,255,0.1)", background: at ? `${color}18` : "transparent", color: at ? color : "#5b5b6b" }}>
          {at ? <Trophy size={20} /> : hidden ? <EyeOff size={18} /> : <Lock size={18} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="font-display font-semibold">{hidden ? "???" : a.title}</div>
            <span className="font-mono text-[9px] uppercase tracking-wider" style={{ color }}>{a.secret ? `secreto · ${TIER_LABEL[a.tier]}` : TIER_LABEL[a.tier]}</span>
          </div>
          <p className="text-xs text-muted">{hidden ? "Un trofeo oculto. Sigue evolucionando para revelarlo." : a.description}</p>
          {!hidden && (
            <div className="mt-2 flex items-center gap-2">
              <ProgressBar value={p.ratio} height={4} color={at ? color : undefined} />
              <span className="shrink-0 font-mono text-[10px] text-dim">{fmt(Math.min(p.current, p.target))}/{fmt(p.target)}</span>
            </div>
          )}
          <div className="mt-1.5 flex justify-between gap-2 font-mono text-[10px] text-dim">
            <span className="flex items-center gap-1">
              Recompensa +{a.xp} XP
              {a.titleReward && !hidden && <><Sparkles size={10} className="text-violet-300" /> título 「{a.titleReward}」</>}
            </span>
            {at && <span>{at.toLocaleDateString("es-ES", { month: "short", day: "numeric", year: "numeric" })}</span>}
          </div>
        </div>
      </div>
    </Panel>
  );
}
