import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
import { AlertTriangle, ArrowLeft, CheckCircle2, Repeat, Trophy } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { EQUIPMENT, MUSCLE_LABEL, type Equipment, type MuscleKey } from "@/lib/game/constants";
import { Panel, Pill, SectionTitle } from "@/components/ui";
import { ExerciseVideo } from "@/components/training/exercise-video";
import { LineSeries } from "@/components/charts";

export default async function ExercisePage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser();
  const { slug } = await params;
  const ex = db.select().from(schema.exercises)
    .where(and(eq(schema.exercises.slug, slug), or(isNull(schema.exercises.ownerId), eq(schema.exercises.ownerId, user.id)))).get();
  if (!ex) notFound();
  const media = db.select().from(schema.exerciseMedia).where(and(eq(schema.exerciseMedia.userId, user.id), eq(schema.exerciseMedia.exerciseId, ex.id))).get();
  const alts = ex.alternatives.length
    ? db.select().from(schema.exercises).where(and(inArray(schema.exercises.slug, ex.alternatives), isNull(schema.exercises.ownerId))).all()
    : [];
  const prs = db.select().from(schema.personalRecords)
    .where(and(eq(schema.personalRecords.userId, user.id), eq(schema.personalRecords.exerciseId, ex.id))).orderBy(asc(schema.personalRecords.achievedAt)).all();
  const best = prs.reduce<(typeof prs)[number] | null>((a, p) => (!a || p.e1rm > a.e1rm ? p : a), null);

  return (
    <div className="space-y-6">
      <Link href="/training/library" className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted hover:text-fg"><ArrowLeft size={14} /> Library</Link>
      <header className="animate-fade-up">
        <div className="label-mono mb-2 text-violet-soft">◆ {ex.category}{ex.ownerId ? " · custom" : ""}</div>
        <h1 className="font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">{ex.name}</h1>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {ex.primaryMuscles.map((m) => <Pill key={m} color="#a78bfa">Primary · {MUSCLE_LABEL[m as MuscleKey]}</Pill>)}
          {ex.secondaryMuscles.map((m) => <Pill key={m}>Secondary · {MUSCLE_LABEL[m as MuscleKey]}</Pill>)}
          <Pill color="#60a5fa">{EQUIPMENT[ex.equipment as Equipment] ?? ex.equipment}</Pill>
          <Pill color="#34d399">{ex.difficulty}</Pill>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Panel>
            <SectionTitle kicker="Demonstration" title="Video guide" />
            <ExerciseVideo exerciseId={ex.id} name={ex.name} videoUrl={ex.videoUrl} userVideoUrl={media?.videoUrl ?? null} />
          </Panel>
          <Panel>
            <SectionTitle kicker="Execution" title="How to perform it" />
            <ol className="space-y-3">
              {ex.instructions.map((s, i) => (
                <li key={i} className="flex gap-3 text-sm leading-relaxed">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-violet/15 font-mono text-[11px] text-violet-soft">{i + 1}</span>
                  <span className="text-fg/90">{s}</span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="space-y-6 lg:col-span-2">
          {ex.mistakes.length > 0 && (
            <Panel>
              <SectionTitle kicker="Avoid" title="Common mistakes" />
              <ul className="space-y-2">
                {ex.mistakes.map((m) => <li key={m} className="flex gap-2 text-sm text-muted"><AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-300" />{m}</li>)}
              </ul>
            </Panel>
          )}
          {alts.length > 0 && (
            <Panel>
              <SectionTitle kicker="Substitutes" title="Alternative exercises" />
              <ul className="space-y-1.5">
                {alts.map((a) => (
                  <li key={a.id}><Link href={`/training/library/${a.slug}`} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm hover:border-violet/40"><Repeat size={13} className="text-dim" />{a.name}<span className="ml-auto font-mono text-[10px] uppercase text-dim">{EQUIPMENT[a.equipment as Equipment]}</span></Link></li>
                ))}
              </ul>
            </Panel>
          )}
          <Panel>
            <SectionTitle kicker="Your records" title="Strength progression" />
            {best ? (
              <>
                <div className="mb-3 flex items-center gap-2 text-sm"><Trophy size={15} className="text-gold" /> Best: <b>{best.weightKg > 0 ? `${best.weightKg} kg × ${best.reps} (e1RM ${best.e1rm.toFixed(1)} kg)` : `${best.reps} reps`}</b></div>
                {prs.length > 1 && <LineSeries data={prs.map((p) => ({ label: p.achievedAt.toLocaleDateString("en-US", { month: "short", day: "numeric" }), value: Math.round(p.e1rm * 10) / 10 }))} unit={best.weightKg > 0 ? "kg e1RM" : "reps"} height={160} />}
              </>
            ) : (
              <p className="flex gap-2 text-sm text-muted"><CheckCircle2 size={15} className="mt-0.5 text-dim" />Log this exercise in a workout to start tracking progression.</p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
