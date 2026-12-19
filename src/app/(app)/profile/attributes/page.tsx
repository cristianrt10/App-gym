import { and, eq, gte, sql, desc } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getAttributes, userToday } from "@/lib/queries";
import { ATTRIBUTE_META, type AttributeKey } from "@/lib/game/constants";
import { addDays, formatDay, lastNDays } from "@/lib/utils/date";
import { statXpToNext } from "@/lib/game/levels";
import { Notice, PageHeader, Panel, ProgressBar } from "@/components/ui";
import { AttributeRadar, LineSeries } from "@/components/charts";
import { fmt } from "@/lib/utils/cn";

export const metadata = { title: "Attributes" };

const TIPS: Record<AttributeKey, string[]> = {
  STR: ["Add a small amount of weight or one rep versus last session (progressive overload).", "Keep compound lifts in the 5–10 rep range for most working sets.", "Personal records grant bonus STR — but never grind reps with broken form."],
  VIT: ["Log a recovery check-in every day — it takes 20 seconds.", "Aim for sleep within an hour of your target.", "Plan at least one or two true rest days per week."],
  END: ["Accumulate 150+ minutes of moderate cardio per week.", "Walking counts — log your daily steps.", "Build distance gradually (roughly ≤10% per week)."],
  AGI: ["10 minutes of mobility after training is enough to progress.", "Prioritise hips, thoracic spine and shoulders.", "Try yoga or a mobility flow on rest days."],
  DISC: ["Claim your daily missions — each one adds DISC.", "Complete workouts on your scheduled days.", "Log every meal, even imperfect ones."],
};

export default async function AttributesPage() {
  const user = await requireUser();
  const today = userToday(user.profile);
  const attrs = getAttributes(user.id);
  const from = addDays(today, -59);
  const days = lastNDays(today, 60);

  const daily = db.select({ target: schema.xpTransactions.target, day: schema.xpTransactions.day, xp: sql<number>`sum(${schema.xpTransactions.amount})` })
    .from(schema.xpTransactions).where(and(eq(schema.xpTransactions.userId, user.id), gte(schema.xpTransactions.day, from), sql`${schema.xpTransactions.target} in ('STR','VIT','END','AGI','DISC')`))
    .groupBy(schema.xpTransactions.target, schema.xpTransactions.day).all();
  const before = db.select({ target: schema.xpTransactions.target, xp: sql<number>`sum(${schema.xpTransactions.amount})` })
    .from(schema.xpTransactions).where(and(eq(schema.xpTransactions.userId, user.id), sql`${schema.xpTransactions.day} < ${from}`)).groupBy(schema.xpTransactions.target).all();
  const sources = db.select({ target: schema.xpTransactions.target, description: schema.xpTransactions.description, xp: sql<number>`sum(${schema.xpTransactions.amount})`, n: sql<number>`count(*)` })
    .from(schema.xpTransactions).where(and(eq(schema.xpTransactions.userId, user.id), sql`${schema.xpTransactions.target} in ('STR','VIT','END','AGI','DISC')`))
    .groupBy(schema.xpTransactions.target, schema.xpTransactions.description).orderBy(desc(sql`sum(${schema.xpTransactions.amount})`)).all();

  return (
    <div className="space-y-6">
      <PageHeader kicker="Status window" title="Attributes" subtitle="Five independent attributes grow from real habits. Each has its own level, XP and history." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel glow className="lg:col-span-1">
          <AttributeRadar data={attrs.map((a) => ({ key: a.key, level: a.info.level }))} height={280} />
        </Panel>
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
          {attrs.map((a) => (
            <a key={a.key} href={`#${a.key}`} className="panel block p-4 transition hover:border-violet/40">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-2xl font-bold" style={{ color: ATTRIBUTE_META[a.key].color }}>{a.key}</span>
                <span className="font-display text-3xl font-bold">{a.info.level}</span>
              </div>
              <div className="text-xs text-muted">{ATTRIBUTE_META[a.key].name}</div>
              <ProgressBar value={a.info.progress} height={5} color={ATTRIBUTE_META[a.key].color} className="mt-3" />
              <div className="mt-1 font-mono text-[10px] text-dim">{fmt(a.info.xpIntoLevel)} / {fmt(a.info.xpForNext)} XP · total {fmt(a.xp)}</div>
            </a>
          ))}
        </div>
      </div>

      {attrs.map((a) => {
        const meta = ATTRIBUTE_META[a.key];
        let cum = before.find((b) => b.target === a.key)?.xp ?? 0;
        const series = days.map((d) => { cum += daily.find((x) => x.target === a.key && x.day === d)?.xp ?? 0; return { label: formatDay(d), value: cum }; });
        const top = sources.filter((s) => s.target === a.key && s.xp > 0).slice(0, 5);
        return (
          <Panel key={a.key} id={a.key} className="scroll-mt-24">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="label-mono" style={{ color: meta.color }}>◆ {a.key}</div>
                <h2 className="font-display text-2xl font-bold">{meta.name} · Lv. {a.info.level}</h2>
                <p className="text-sm text-muted">{meta.description}</p>
              </div>
              <div className="text-right font-mono text-xs text-muted">Next level in {fmt(a.info.xpForNext - a.info.xpIntoLevel)} XP<br />Lv. {a.info.level + 1} → {a.info.level + 2}: {fmt(statXpToNext(a.info.level + 1))} XP</div>
            </div>
            <div className="mt-4 grid gap-6 lg:grid-cols-5">
              <div className="lg:col-span-3">
                <div className="label-mono mb-2">Total XP · last 60 days</div>
                <LineSeries data={series} unit="XP" color={meta.color} height={180} />
              </div>
              <div className="space-y-4 lg:col-span-2">
                <div>
                  <div className="label-mono mb-2">Contributing activities</div>
                  {top.length === 0 ? <p className="text-xs text-muted">Nothing yet. Sources: {meta.sources.join(", ").toLowerCase()}.</p> : (
                    <ul className="space-y-1">{top.map((s) => <li key={s.description} className="flex justify-between text-xs"><span className="truncate text-muted">{s.description}</span><span className="font-mono">+{fmt(s.xp)}</span></li>)}</ul>
                  )}
                </div>
                <div>
                  <div className="label-mono mb-2">Recommendations</div>
                  <ul className="space-y-1.5">{TIPS[a.key].map((t) => <li key={t} className="text-xs leading-relaxed text-muted">▸ {t}</li>)}</ul>
                </div>
              </div>
            </div>
          </Panel>
        );
      })}

      <Notice tone="info" title="Important">These attributes are gamified indicators of your habits and training, not clinical or scientifically validated measurements of physical ability.</Notice>
    </div>
  );
}
