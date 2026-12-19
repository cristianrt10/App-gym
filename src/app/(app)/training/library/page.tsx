import { requireUser } from "@/lib/auth/session";
import { visibleExercises } from "@/lib/training";
import { ButtonLink, PageHeader } from "@/components/ui";
import { LibraryBrowser } from "./library-browser";
import { Plus } from "lucide-react";

export const metadata = { title: "Exercise library" };

export default async function LibraryPage() {
  const user = await requireUser();
  const exercises = visibleExercises(user.id).map((e) => ({
    slug: e.slug, name: e.name, category: e.category, primary: e.primaryMuscles, secondary: e.secondaryMuscles, equipment: e.equipment, difficulty: e.difficulty, custom: !!e.ownerId,
  }));
  return (
    <div>
      <PageHeader kicker="Training · Library" title="Exercise codex" subtitle={`${exercises.length} exercises with instructions, common mistakes and alternatives.`}
        action={<ButtonLink href="/training/library/new" variant="secondary"><Plus size={16} /> Custom exercise</ButtonLink>} />
      <LibraryBrowser exercises={exercises} />
    </div>
  );
}
