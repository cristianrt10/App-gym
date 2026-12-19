import { notFound, redirect } from "next/navigation";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { visibleExercises } from "@/lib/training";
import { toLite } from "@/lib/exercise-lite";
import { ActiveWorkout } from "./active-workout";

export const metadata = { title: "Entrenamiento activo" };

export default async function WorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const session = db.select().from(schema.workoutSessions).where(and(eq(schema.workoutSessions.id, id), eq(schema.workoutSessions.userId, user.id))).get();
  if (!session) notFound();
  if (session.status !== "active") redirect(`/training/history/${id}`);

  const exIds = session.plan.map((p) => p.exerciseId);
  const exRows = exIds.length ? db.select().from(schema.exercises).where(inArray(schema.exercises.id, exIds)).all() : [];
  const media = exIds.length ? db.select().from(schema.exerciseMedia).where(and(eq(schema.exerciseMedia.userId, user.id), inArray(schema.exerciseMedia.exerciseId, exIds))).all() : [];
  const logs = db.select().from(schema.setLogs).where(eq(schema.setLogs.sessionId, id)).all();

  // Previous performance: last completed session containing each exercise
  const previous: Record<string, { weightKg: number; reps: number }[]> = {};
  for (const exId of exIds) {
    const last = db.select({ id: schema.workoutSessions.id }).from(schema.workoutSessions)
      .innerJoin(schema.setLogs, eq(schema.setLogs.sessionId, schema.workoutSessions.id))
      .where(and(eq(schema.workoutSessions.userId, user.id), eq(schema.workoutSessions.status, "completed"), eq(schema.setLogs.exerciseId, exId)))
      .orderBy(desc(schema.workoutSessions.startedAt)).limit(1).get();
    if (last) {
      previous[exId] = db.select({ weightKg: schema.setLogs.weightKg, reps: schema.setLogs.reps }).from(schema.setLogs)
        .where(and(eq(schema.setLogs.sessionId, last.id), eq(schema.setLogs.exerciseId, exId), eq(schema.setLogs.completed, true))).orderBy(asc(schema.setLogs.setIndex)).all();
    }
  }

  // Best recorded result per exercise, used for live "PR pace" feedback (the PR itself is validated on finish).
  const best: Record<string, { e1rm: number; weightKg: number; reps: number }> = {};
  if (exIds.length) {
    for (const pr of db.select().from(schema.personalRecords).where(and(eq(schema.personalRecords.userId, user.id), inArray(schema.personalRecords.exerciseId, exIds))).all()) {
      if (!best[pr.exerciseId] || pr.e1rm > best[pr.exerciseId].e1rm) best[pr.exerciseId] = { e1rm: pr.e1rm, weightKg: pr.weightKg, reps: pr.reps };
    }
  }

  const all = visibleExercises(user.id);
  return (
    <ActiveWorkout
      session={{ id: session.id, name: session.name, startedAt: session.startedAt.getTime(), plan: session.plan }}
      exercises={exRows.map((e) => ({ ...toLite(e), instructions: e.instructions, alternatives: e.alternatives, videoUrl: e.videoUrl, userVideoUrl: media.find((m) => m.exerciseId === e.id)?.videoUrl ?? null }))}
      logs={logs.map((l) => ({ exerciseId: l.exerciseId, setIndex: l.setIndex, reps: l.reps, weightKg: l.weightKg, completed: l.completed }))}
      previous={previous}
      best={best}
      library={all.map(toLite)}
    />
  );
}
