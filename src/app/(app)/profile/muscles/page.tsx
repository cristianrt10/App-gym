import { and, eq, gte, like, sql } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getMuscles, userToday } from "@/lib/queries";
import { visibleExercises } from "@/lib/training";
import { addDays, formatDay, lastNDays } from "@/lib/utils/date";
import { MUSCLES, type MuscleKey } from "@/lib/game/constants";
import { Notice, PageHeader } from "@/components/ui";
import { MuscleExplorer } from "./explorer";

export const metadata = { title: "Muscle progression" };

export default async function MusclesPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const user = await requireUser();
  const { m } = await searchParams;
  const today = userToday(user.profile);
  const muscles = getMuscles(user.id);
  const from = addDays(today, -55);
  const weekly = lastNDays(today, 56).filter((_, i) => i % 7 === 6);

  const xpRows = db.select({ target: schema.xpTransactions.target, day: schema.xpTransactions.day, xp: sql<number>`sum(${schema.xpTransactions.amount})` })
    .from(schema.xpTransactions).where(and(eq(schema.xpTransactions.userId, user.id), gte(schema.xpTransactions.day, from), like(schema.xpTransactions.target, "muscle:%")))
    .groupBy(schema.xpTransactions.target, schema.xpTransactions.day).all();

  const history: Record<string, { label: string; value: number }[]> = {};
  for (const mk of MUSCLES) {
    history[mk] = weekly.map((end) => {
      const start = addDays(end, -6);
      const v = xpRows.filter((r) => r.target === `muscle:${mk}` && r.day >= start && r.day <= end).reduce((a, r) => a + r.xp, 0);
      return { label: formatDay(start), value: v };
    });
  }

  const exercises = visibleExercises(user.id).filter((e) => e.category === "strength");
  const byMuscle: Record<string, { slug: string; name: string }[]> = {};
  for (const mk of MUSCLES) byMuscle[mk] = exercises.filter((e) => e.primaryMuscles.includes(mk)).slice(0, 6).map((e) => ({ slug: e.slug, name: e.name }));

  const initial = (MUSCLES as readonly string[]).includes(m ?? "") ? (m as MuscleKey) : null;

  return (
    <div className="space-y-6">
      <PageHeader kicker="Muscle development" title="Muscle progression" subtitle="Each muscle group levels up from completed working sets, consistency and strength gains. Tap a muscle on the map." />
      <MuscleExplorer
        initial={initial}
        muscles={muscles.map((x) => ({ ...x, lastTrainedAt: x.lastTrainedAt?.getTime() ?? null }))}
        history={history}
        exercises={byMuscle}
      />
      <Notice tone="info">Muscle levels represent training progression, consistency and performance — they do not measure actual muscle mass.</Notice>
    </div>
  );
}
