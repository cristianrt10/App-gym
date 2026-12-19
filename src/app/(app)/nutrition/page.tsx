import Link from "next/link";
import { and, eq, gte, sql } from "drizzle-orm";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getDayNutrition, userToday } from "@/lib/queries";
import { isAIConfigured } from "@/lib/ai/client";
import { addDays, formatDay, lastNDays } from "@/lib/utils/date";
import { PageHeader, Panel, ProgressBar, SectionTitle } from "@/components/ui";
import { BarSeries, Ring } from "@/components/charts";
import { MealSections } from "./meal-sections";
import { fmt } from "@/lib/utils/cn";

export const metadata = { title: "Nutrition" };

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

  return (
    <div className="space-y-6">
      <PageHeader kicker="Nutrition" title="Fuel log" subtitle="Log meals by photo, description, food search or manual entry. Estimates are always editable." />

      <div className="flex items-center justify-between">
        <Link href={`/nutrition?day=${addDays(day, -1)}`} className={`rounded-lg p-2 text-muted hover:bg-white/5 ${day <= addDays(today, -14) ? "pointer-events-none opacity-30" : ""}`} aria-label="Previous day"><ChevronLeft size={18} /></Link>
        <div className="text-center">
          <div className="font-display text-lg font-semibold">{day === today ? "Today" : formatDay(day, { weekday: "long" })}</div>
          <div className="font-mono text-[11px] text-dim">{formatDay(day, { month: "long", day: "numeric", year: "numeric" })}</div>
        </div>
        <Link href={`/nutrition?day=${addDays(day, 1)}`} className={`rounded-lg p-2 text-muted hover:bg-white/5 ${day >= today ? "pointer-events-none opacity-30" : ""}`} aria-label="Next day"><ChevronRight size={18} /></Link>
      </div>

      <Panel glow className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
        <div className="flex justify-center">
          <Ring value={kcalTarget ? totals.calories / kcalTarget : 0} size={168} stroke={13} color={remaining < 0 ? "#f97316" : "#8b5cf6"}>
            <div className="font-display text-3xl font-bold tabular-nums">{fmt(Math.abs(remaining))}</div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-dim">{remaining < 0 ? "kcal over" : "kcal remaining"}</div>
          </Ring>
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div><div className="label-mono">Target</div><div className="font-display text-xl">{fmt(kcalTarget)}</div></div>
            <div><div className="label-mono">Consumed</div><div className="font-display text-xl">{fmt(totals.calories)}</div></div>
            <div><div className="label-mono">Fiber</div><div className="font-display text-xl">{fmt(totals.fiber)} g</div></div>
          </div>
          {[
            { k: "Protein", v: totals.protein, t: p.proteinTarget, c: "#34d399" },
            { k: "Carbohydrates", v: totals.carbs, t: p.carbTarget, c: "#60a5fa" },
            { k: "Fat", v: totals.fat, t: p.fatTarget, c: "#fbbf24" },
          ].map((m) => (
            <div key={m.k}>
              <div className="mb-1 flex justify-between text-sm"><span className="text-muted">{m.k}</span><span className="font-mono tabular-nums">{fmt(m.v)} / {m.t ?? "—"} g</span></div>
              <ProgressBar value={m.t ? m.v / m.t : 0} height={6} color={m.c} />
            </div>
          ))}
        </div>
      </Panel>

      <MealSections day={day} aiOnline={isAIConfigured()} entries={entries.map((e) => ({ id: e.id, mealType: e.mealType, name: e.name, calories: e.calories, protein: e.protein, carbs: e.carbs, fat: e.fat, source: e.source, items: e.items ?? [], aiNotes: e.aiNotes }))} />

      <Panel>
        <SectionTitle kicker="Last 7 days" title="Calories" action={kcalTarget ? <span className="font-mono text-xs text-muted">target {fmt(kcalTarget)} kcal</span> : undefined} />
        <BarSeries data={days.map((d) => ({ label: formatDay(d, { weekday: "short" }), value: Math.round(week.find((w) => w.day === d)?.kcal ?? 0) }))} unit="kcal" />
      </Panel>
    </div>
  );
}
