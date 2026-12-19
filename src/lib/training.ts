import "server-only";
import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { SPLITS } from "@/lib/data/splits";

export function exerciseIdsBySlug(slugs: string[]) {
  if (!slugs.length) return new Map<string, string>();
  const rows = db.select({ id: schema.exercises.id, slug: schema.exercises.slug }).from(schema.exercises)
    .where(and(inArray(schema.exercises.slug, slugs), isNull(schema.exercises.ownerId))).all();
  return new Map(rows.map((r) => [r.slug, r.id]));
}

/** Creates one routine per split day and distributes them across the user's training days. */
export function createRoutinesFromSplit(userId: string, key: string, trainingDays: number[]) {
  const split = SPLITS.find((s) => s.key === key);
  if (!split) throw new Error("Plantilla desconocida.");
  const ids = exerciseIdsBySlug(split.days.flatMap((d) => d.exercises.map((e) => e.slug)));
  const days = [...trainingDays].sort();
  const created: string[] = [];
  split.days.forEach((day, i) => {
    const scheduled = days.filter((_, j) => j % split.days.length === i);
    const r = db.insert(schema.routines).values({
      userId, name: day.name, split: split.key, source: "template",
      description: `${split.name} — ${day.name}`, scheduledDays: scheduled,
    }).returning().get();
    day.exercises.forEach((e, pos) => {
      const exerciseId = ids.get(e.slug);
      if (!exerciseId) return;
      db.insert(schema.routineExercises).values({ routineId: r.id, exerciseId, position: pos, sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax, restSec: e.restSec }).run();
    });
    created.push(r.id);
  });
  return created;
}

export function visibleExercises(userId: string) {
  return db.select().from(schema.exercises)
    .where(or(isNull(schema.exercises.ownerId), eq(schema.exercises.ownerId, userId)))
    .orderBy(asc(schema.exercises.name)).all();
}

export function getRoutineWithExercises(userId: string, routineId: string) {
  const routine = db.select().from(schema.routines).where(and(eq(schema.routines.id, routineId), eq(schema.routines.userId, userId))).get();
  if (!routine) return null;
  const items = db.select({ re: schema.routineExercises, ex: schema.exercises }).from(schema.routineExercises)
    .innerJoin(schema.exercises, eq(schema.routineExercises.exerciseId, schema.exercises.id))
    .where(eq(schema.routineExercises.routineId, routineId)).orderBy(asc(schema.routineExercises.position)).all();
  return { routine, items };
}

export function listRoutines(userId: string) {
  const routines = db.select().from(schema.routines).where(eq(schema.routines.userId, userId)).orderBy(asc(schema.routines.createdAt)).all();
  if (!routines.length) return [];
  const items = db.select({ re: schema.routineExercises, ex: schema.exercises }).from(schema.routineExercises)
    .innerJoin(schema.exercises, eq(schema.routineExercises.exerciseId, schema.exercises.id))
    .where(inArray(schema.routineExercises.routineId, routines.map((r) => r.id))).orderBy(asc(schema.routineExercises.position)).all();
  return routines.map((r) => ({ ...r, items: items.filter((i) => i.re.routineId === r.id) }));
}
