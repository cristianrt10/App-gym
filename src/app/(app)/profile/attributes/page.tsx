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
  STR: ["Añade un poco de peso o una repetición respecto a la última sesión (sobrecarga progresiva).", "Mantén los ejercicios compuestos entre 5 y 10 repeticiones en la mayoría de series efectivas.", "Los récords personales dan FUE extra, pero nunca fuerces repeticiones con mala técnica."],
  VIT: ["Registra tu chequeo de recuperación cada día: son 20 segundos.", "Intenta dormir a menos de una hora de tu objetivo.", "Planifica al menos uno o dos días de descanso real por semana."],
  END: ["Acumula más de 150 minutos de cardio moderado por semana.", "Caminar cuenta: registra tus pasos diarios.", "Aumenta la distancia poco a poco (≤10 % por semana, aprox.)."],
  AGI: ["10 minutos de movilidad tras entrenar bastan para progresar.", "Prioriza caderas, columna torácica y hombros.", "Prueba yoga o una rutina de movilidad en los días de descanso."],
  DISC: ["Reclama tus misiones diarias: cada una suma DIS.", "Completa los entrenamientos en tus días programados.", "Registra cada comida, aunque no sea perfecta."],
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
      <PageHeader kicker="Ventana de estado" title="Atributos" subtitle="Cinco atributos independientes que crecen con hábitos reales. Cada uno tiene su propio nivel, XP e historial." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel glow className="lg:col-span-1">
          <AttributeRadar data={attrs.map((a) => ({ key: a.key, level: a.info.level }))} height={280} />
        </Panel>
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
          {attrs.map((a) => (
            <a key={a.key} href={`#${a.key}`} className="panel block p-4 transition hover:border-violet/40">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-2xl font-bold" style={{ color: ATTRIBUTE_META[a.key].color }}>{ATTRIBUTE_META[a.key].short}</span>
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
                <div className="label-mono" style={{ color: meta.color }}>◆ {meta.short}</div>
                <h2 className="font-display text-2xl font-bold">{meta.name} · Lv. {a.info.level}</h2>
                <p className="text-sm text-muted">{meta.description}</p>
              </div>
              <div className="text-right font-mono text-xs text-muted">Next level in {fmt(a.info.xpForNext - a.info.xpIntoLevel)} XP<br />Lv. {a.info.level + 1} → {a.info.level + 2}: {fmt(statXpToNext(a.info.level + 1))} XP</div>
            </div>
            <div className="mt-4 grid gap-6 lg:grid-cols-5">
              <div className="lg:col-span-3">
                <div className="label-mono mb-2">XP total · últimos 60 días</div>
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

      <Notice tone="info" title="Importante">Estos atributos son indicadores gamificados de tus hábitos y entrenamiento, no mediciones clínicas ni científicamente validadas de tu capacidad física.</Notice>
    </div>
  );
}
