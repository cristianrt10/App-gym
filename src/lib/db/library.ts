import { eq, isNull, and } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import { EXERCISES } from "../data/exercises";

/** Upserts the built-in exercise library (idempotent; preserves ids and any linked videos). */
export function syncExerciseLibrary(db: BetterSQLite3Database<typeof schema>) {
  for (const e of EXERCISES) {
    const values = {
      slug: e.slug,
      name: e.name,
      category: e.category,
      primaryMuscles: e.primary,
      secondaryMuscles: e.secondary,
      equipment: e.equipment,
      difficulty: e.difficulty,
      instructions: e.instructions,
      mistakes: e.mistakes,
      alternatives: e.alternatives,
      isBodyweight: !!e.bodyweight,
    };
    const existing = db.select({ id: schema.exercises.id }).from(schema.exercises)
      .where(and(eq(schema.exercises.slug, e.slug), isNull(schema.exercises.ownerId))).get();
    if (existing) db.update(schema.exercises).set(values).where(eq(schema.exercises.id, existing.id)).run();
    else db.insert(schema.exercises).values(values).run();
  }
}
