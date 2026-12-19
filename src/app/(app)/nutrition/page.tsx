import Link from "next/link";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { ChevronLeft, ChevronRight, Settings2 } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getDayNutrition, userToday } from "@/lib/queries";
import { isAIConfigured } from "@/lib/ai/client";
import { addDays, formatDay, lastNDays } from "@/lib/utils/date";
import { Notice, PageHeader, Panel, ProgressBar, SectionTitle } from "@/components/ui";
import { BarSeries, Ring } from "@/components/charts";
import { isOnlineFoodDbEnabled } from "@/lib/nutrition/openfoodfacts";
import { estimateTargets } from "@/lib/nutrition/targets";
import { MealSections, type RecentMeal } from "./meal-sections";
import { fmt } from "@/lib/utils/cn";

export const metadata = { title: "Nutrición" };

export default async function NutritionPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const user = await requireUser();
  const p = user.profile;
  const today = userToday(p);
  const { day: q } = await searchParams;
  const day = q && /^\d{4}-\d{2}-\d{2}$/.test(q) && q <= today && q >= addDays(today, -14) ? q : today;
  const { entries, totals } = getDayNutrition(user.id, day);
  const days = lastNDays(today, 7);
  const week = db.select({ day: schema.nutritionEntries.day, kcal: sql<number>`sum(${schema.nutritionEntries.calories})`, protein: sql<number>`sum(${schema.nutritionEntries.protein})` })
    .from(schema.nutritionEntries).where(and(eq(schema.nutritionEntries.userId, user.id), gte(schema.nutritionEntries.day, days[0]))).groupBy(schema.nutritionEntries.day).all();
  const kcalTarget = p.calorieTarget ?? 0;
  const remaining = kcalTarget - totals.calories;

  // Weekly summary (only days with something logged count toward averages).
  const logged = week.filter((w) => w.kcal > 0);
  const avgKcal = logged.length ? logged.reduce((a, w) => a + w.kcal, 0) / logged.length : 0;
  const avgProtein = logged.length ? logged.reduce((a, w) => a + w.protein, 0) / logged.length : 0;
  const proteinDays = p.proteinTarget ? week.filter((w) => w.protein >= p.proteinTarget!).length : 0;

  // Frequent meals from the last 30 days, for one-tap logging.
  const recentRows = db.select({ id: schema.nutritionEntries.id, name: schema.nutritionEntries.name, calories: schema.nutritionEntries.calories, protein: schema.nutritionEntries.protein, mealType: schema.nutritionEntries.mealType })
    .from(schema.nutritionEntries).where(and(eq(schema.nutritionEntries.userId, user.id), gte(schema.nutritionEntries.day, addDays(today, -30))))
    .orderBy(desc(schema.nutritionEntries.createdAt)).limit(300).all();
  const byName = new Map<string, RecentMeal>();
  for (const r of recentRows) {
    const k = r.name.trim().toLowerCase();
    const m = byName.get(k);
    if (m) m.times++;
    else byName.set(k, { ...r, times: 1 });
  }
  const recent = [...byName.values()].sort((a, b) => b.times - a.times).slice(0, 12);
  const yesterdayCount = getDayNutrition(user.id, addDays(today, -1)).entries.length;

  const est = estimateTargets(p);
  const macroKcal = { p: totals.protein * 4, c: totals.carbs * 4, f: totals.fat * 9 };
  const macroSum = macroKcal.p + macroKcal.c + macroKcal.f;

  return (
    <div className="space-y-6">
      <PageHeader kicker="Nutrición" title="Registro de comidas" subtitle="Registra comidas con foto, descripción, buscador de alimentos, código de barras o a mano. Todas las estimaciones se pueden editar." />

      <div className="flex items-center justify-between">
        <Link href={`/nutrition?day=${addDays(day, -1)}`} className={`rounded-lg p-2 text-muted hover:bg-white/5 ${day <= addDays(today, -14) ? "pointer-events-none opacity-30" : ""}`} aria-label="Día anterior"><ChevronLeft size={18} /></Link>
        <div className="text-center">
          <div className="font-display text-lg font-semibold">{day === today ? "Hoy" : formatDay(day, { weekday: "long" })}</div>
          <div className="font-mono text-[11px] text-dim">{formatDay(day, { month: "long", day: "numeric", year: "numeric" })}</div>
        </div>
        <Link href={`/nutrition?day=${addDays(day, 1)}`} className={`rounded-lg p-2 text-muted hover:bg-white/5 ${day >= today ? "pointer-events-none opacity-30" : ""}`} aria-label="Día siguiente"><ChevronRight size={18} /></Link>
      </div>

      <Panel glow className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
        <div className="flex justify-center">
          <Ring value={kcalTarget ? totals.calories / kcalTarget : 0} size={168} stroke={13} color={remaining < 0 ? "#f97316" : "#8b5cf6"}>
            <div className="font-display text-3xl font-bold tabular-nums">{fmt(Math.abs(remaining))}</div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-dim">{remaining < 0 ? "kcal de más" : "kcal restantes"}</div>
          </Ring>
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div><div className="label-mono">Objetivo</div><div className="font-display text-xl">{fmt(kcalTarget)}</div></div>
            <div><div className="label-mono">Consumidas</div><div className="font-display text-xl">{fmt(totals.calories)}</div></div>
            <div><div className="label-mono">Fibra</div><div className="font-display text-xl">{fmt(totals.fiber)} g</div></div>
          </div>
          {[
            { k: "Proteína", v: totals.protein, t: p.proteinTarget, c: "#34d399" },
            { k: "Carbohidratos", v: totals.carbs, t: p.carbTarget, c: "#60a5fa" },
            { k: "Grasa", v: totals.fat, t: p.fatTarget, c: "#fbbf24" },
          ].map((m) => (
            <div key={m.k}>
              <div className="mb-1 flex justify-between text-sm"><span className="text-muted">{m.k}</span><span className="font-mono tabular-nums">{fmt(m.v)} / {m.t ?? "—"} g</span></div>
              <ProgressBar value={m.t ? m.v / m.t : 0} height={6} color={m.c} />
            </div>
          ))}
          {macroSum > 0 && (
            <div>
              <div className="flex h-1.5 overflow-hidden rounded-full bg-white/5" aria-label="Calorías por macronutriente">
                <div style={{ width: `${(macroKcal.p / macroSum) * 100}%`, background: "#34d399" }} />
                <div style={{ width: `${(macroKcal.c / macroSum) * 100}%`, background: "#60a5fa" }} />
                <div style={{ width: `${(macroKcal.f / macroSum) * 100}%`, background: "#fbbf24" }} />
              </div>
              <div className="mt-1 font-mono text-[10px] text-dim">Calorías de proteína {Math.round((macroKcal.p / macroSum) * 100)} % · carbohidratos {Math.round((macroKcal.c / macroSum) * 100)} % · grasa {Math.round((macroKcal.f / macroSum) * 100)} %</div>
            </div>
          )}
        </div>
      </Panel>

      {!p.calorieTarget && (
        <Notice tone="warn" title="Aún no tienes objetivos nutricionales">
          Añade tu edad, altura y peso en <Link href="/profile/settings" className="text-violet-soft underline">Ajustes</Link> y pulsa Recalcular para obtener objetivos de calorías y macros para tu meta.
        </Notice>
      )}

      <MealSections
        day={day}
        today={today}
        aiOnline={isAIConfigured()}
        onlineDb={isOnlineFoodDbEnabled()}
        recent={recent}
        yesterdayCount={yesterdayCount}
        entries={entries.map((e) => ({ id: e.id, mealType: e.mealType, name: e.name, calories: e.calories, protein: e.protein, carbs: e.carbs, fat: e.fat, fiber: e.fiber, source: e.source, items: e.items ?? [], aiNotes: e.aiNotes }))}
      />

      <div className="grid grid-cols-3 gap-3">
        <Panel className="!p-4 text-center"><div className="label-mono">Media 7 días</div><div className="font-display text-xl tabular-nums">{fmt(avgKcal)}</div><div className="text-[10px] text-dim">kcal en {logged.length} días registrados</div></Panel>
        <Panel className="!p-4 text-center"><div className="label-mono">Proteína media</div><div className="font-display text-xl tabular-nums">{fmt(avgProtein)} g</div><div className="text-[10px] text-dim">objetivo {p.proteinTarget ?? "—"} g</div></Panel>
        <Panel className="!p-4 text-center"><div className="label-mono">Proteína cumplida</div><div className="font-display text-xl tabular-nums">{proteinDays}/7</div><div className="text-[10px] text-dim">de los últimos 7 días</div></Panel>
      </div>

      <Panel>
        <SectionTitle kicker="Últimos 7 días" title="Calorías" action={kcalTarget ? <span className="font-mono text-xs text-muted">objetivo {fmt(kcalTarget)} kcal</span> : undefined} />
        <BarSeries data={days.map((d) => ({ label: formatDay(d, { weekday: "short" }), value: Math.round(week.find((w) => w.day === d)?.kcal ?? 0) }))} unit="kcal" />
      </Panel>

      <Panel>
        <SectionTitle kicker="Cómo se calculan los objetivos" title="Tus objetivos" action={<Link href="/profile/settings" className="flex items-center gap-1 text-xs text-muted hover:text-fg"><Settings2 size={13} /> Editar</Link>} />
        <p className="text-sm text-muted">
          {est
            ? <>Tu mantenimiento estimado ronda las <span className="text-fg">{fmt(est.tdee)} kcal</span> (Mifflin-St Jeor × nivel de actividad). Para tu objetivo, el SISTEMA sugiere <span className="text-fg">{fmt(est.calories)} kcal</span>, {est.protein} g de proteína, {est.carbs} g de carbohidratos y {est.fat} g de grasa.{p.calorieTarget && Math.abs(p.calorieTarget - est.calories) > 50 ? " Tus objetivos guardados son distintos: puedes mantenerlos o recalcularlos en Ajustes." : ""}</>
            : "Añade edad, altura y peso en Ajustes para obtener una estimación."}
        </p>
        <p className="mt-2 text-[11px] text-dim">Los objetivos son estimaciones iniciales para adultos sanos, no consejo médico. El SISTEMA nunca fija menos de 1.200 kcal (mujeres) o 1.500 kcal (hombres) y nunca recompensa las dietas drásticas. Ajústalos según la tendencia semanal de tu peso.</p>
      </Panel>
    </div>
  );
}
