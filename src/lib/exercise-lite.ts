export type ExerciseLite = ReturnType<typeof toLite>;

export function toLite(e: { id: string; slug: string; name: string; category: string; primaryMuscles: string[]; secondaryMuscles: string[]; equipment: string; difficulty: string; ownerId: string | null }) {
  return { id: e.id, slug: e.slug, name: e.name, category: e.category, primary: e.primaryMuscles, secondary: e.secondaryMuscles, equipment: e.equipment, difficulty: e.difficulty, custom: !!e.ownerId };
}
