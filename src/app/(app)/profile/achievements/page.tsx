import { eq } from "drizzle-orm";
import { Lock, Trophy } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { ACHIEVEMENTS, TIER_COLOR } from "@/lib/game/achievements";
import { collectStats } from "@/lib/game/stats";
import { PageHeader, Panel, ProgressBar } from "@/components/ui";
import { cn, fmt } from "@/lib/utils/cn";

export const metadata = { title: "Trophy room" };

const CATS = ["training", "progression", "consistency", "nutrition", "cardio", "recovery", "transformation"] as const;

export default async function AchievementsPage() {
  const user = await requireUser();
  const stats = collectStats(user.id);
  const unlocked = new Map(db.select().from(schema.userAchievements).where(eq(schema.userAchievements.userId, user.id)).all().map((u) => [u.code, u.unlockedAt]));
  const total = ACHIEVEMENTS.length;
  const done = ACHIEVEMENTS.filter((a) => unlocked.has(a.code)).length;

  return (
    <div className="space-y-6">
      <PageHeader kicker="Trophy room" title="Achievements" subtitle={`${done} of ${total} unlocked · ${fmt(ACHIEVEMENTS.filter((a) => unlocked.has(a.code)).reduce((s, a) => s + a.xp, 0))} XP earned from trophies`} />
      <ProgressBar value={done / total} height={6} />
      {CATS.map((cat) => {
        const list = ACHIEVEMENTS.filter((a) => a.category === cat);
        if (!list.length) return null;
        return (
          <section key={cat}>
            <div className="label-mono mb-3">{cat}</div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((a) => {
                const at = unlocked.get(a.code);
                const p = a.progress(stats);
                const color = TIER_COLOR[a.tier];
                return (
                  <Panel key={a.code} className={cn("relative overflow-hidden !p-4", !at && "opacity-70")} style={at ? { boxShadow: `0 0 0 1px ${color}55, 0 0 30px ${color}22` } : undefined}>
                    {at && <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full blur-2xl" style={{ background: `${color}33` }} />}
                    <div className="relative flex items-start gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border" style={{ borderColor: at ? `${color}88` : "rgba(255,255,255,0.1)", background: at ? `${color}18` : "transparent", color: at ? color : "#5b5b6b" }}>
                        {at ? <Trophy size={20} /> : <Lock size={18} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-display font-semibold">{a.title}</div>
                          <span className="font-mono text-[9px] uppercase tracking-wider" style={{ color }}>{a.tier}</span>
                        </div>
                        <p className="text-xs text-muted">{a.description}</p>
                        <div className="mt-2 flex items-center gap-2">
                          <ProgressBar value={p.current / p.target} height={4} color={at ? color : undefined} />
                          <span className="shrink-0 font-mono text-[10px] text-dim">{fmt(Math.min(p.current, p.target))}/{fmt(p.target)}</span>
                        </div>
                        <div className="mt-1.5 flex justify-between font-mono text-[10px] text-dim">
                          <span>Reward +{a.xp} XP</span>
                          {at && <span>{at.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>}
                        </div>
                      </div>
                    </div>
                  </Panel>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
