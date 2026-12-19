import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { visibleExercises } from "@/lib/training";
import { ButtonLink, PageHeader } from "@/components/ui";
import { LibraryBrowser } from "./library-browser";
import { Plus, Trophy } from "lucide-react";

export const metadata = { title: "Biblioteca de ejercicios" };

export default async function LibraryPage() {
  const user = await requireUser();
  const media = new Set(db.select({ id: schema.exerciseMedia.exerciseId }).from(schema.exerciseMedia).where(eq(schema.exerciseMedia.userId, user.id)).all().map((m) => m.id));
  const best = new Map<string, { e1rm: number; weightKg: number; reps: number }>();
  for (const pr of db.select().from(schema.personalRecords).where(eq(schema.personalRecords.userId, user.id)).all()) {
    const b = best.get(pr.exerciseId);
    if (!b || pr.e1rm > b.e1rm) best.set(pr.exerciseId, pr);
  }
  const exercises = visibleExercises(user.id).map((e) => {
    const b = best.get(e.id);
    return {
      slug: e.slug, name: e.name, category: e.category, primary: e.primaryMuscles, secondary: e.secondaryMuscles, equipment: e.equipment, difficulty: e.difficulty, custom: !!e.ownerId,
      hasVideo: !!e.videoUrl || media.has(e.id),
      best: b ? (b.weightKg > 0 ? `${b.weightKg} kg × ${b.reps}` : `${b.reps} reps`) : null,
    };
  });
  return (
    <div>
      <PageHeader kicker="Entreno · Biblioteca" title="Códice de ejercicios" subtitle={`${exercises.length} ejercicios con instrucciones, errores comunes y alternativas.`}
        action={<div className="flex gap-2"><ButtonLink href="/training/records" variant="ghost"><Trophy size={16} /> Récords</ButtonLink><ButtonLink href="/training/library/new" variant="secondary"><Plus size={16} /> Ejercicio personalizado</ButtonLink></div>} />
      <LibraryBrowser exercises={exercises} />
    </div>
  );
}
