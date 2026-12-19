import { requireUser } from "@/lib/auth/session";
import { visibleExercises } from "@/lib/training";
import { PageHeader } from "@/components/ui";
import { RoutineBuilder } from "../builder";
import { toLite } from "@/lib/exercise-lite";

export const metadata = { title: "Nueva rutina" };

export default async function NewRoutinePage() {
  const user = await requireUser();
  const exercises = visibleExercises(user.id);
  return (
    <div>
      <PageHeader kicker="Constructor de entrenamientos" title="Nueva rutina" subtitle="Añade ejercicios y configura series, repeticiones, peso y descanso." />
      <RoutineBuilder exercises={exercises.map(toLite)} initial={null} />
    </div>
  );
}
