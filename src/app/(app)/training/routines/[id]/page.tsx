import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getRoutineWithExercises, visibleExercises } from "@/lib/training";
import { toLite } from "@/lib/exercise-lite";
import { Notice, PageHeader } from "@/components/ui";
import { RoutineBuilder } from "../builder";

export const metadata = { title: "Editar rutina" };

export default async function EditRoutinePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const data = getRoutineWithExercises(user.id, id);
  if (!data) notFound();
  const { routine, items } = data;
  return (
    <div>
      <PageHeader kicker="Constructor de entrenamientos" title={routine.name} subtitle="Edita ejercicios, series, repeticiones, pesos y descansos." />
      {routine.aiRationale && <Notice tone="demo" title="Explicación de SYSTEM AI" className="mb-5 whitespace-pre-line">{routine.aiRationale}</Notice>}
      <RoutineBuilder
        exercises={visibleExercises(user.id).map(toLite)}
        initial={{
          id: routine.id, name: routine.name, split: routine.split, description: routine.description, scheduledDays: routine.scheduledDays,
          items: items.map(({ re }) => ({ exerciseId: re.exerciseId, sets: re.sets, repsMin: re.repsMin, repsMax: re.repsMax, weightKg: re.weightKg, restSec: re.restSec, notes: re.notes ?? "" })),
        }}
      />
    </div>
  );
}
