import { requireUser } from "@/lib/auth/session";
import { visibleExercises } from "@/lib/training";
import { PageHeader } from "@/components/ui";
import { RoutineBuilder } from "../builder";
import { toLite } from "@/lib/exercise-lite";

export const metadata = { title: "New routine" };

export default async function NewRoutinePage() {
  const user = await requireUser();
  const exercises = visibleExercises(user.id);
  return (
    <div>
      <PageHeader kicker="Workout builder" title="New routine" subtitle="Add exercises, then configure sets, reps, weight and rest." />
      <RoutineBuilder exercises={exercises.map(toLite)} initial={null} />
    </div>
  );
}
