import { requireUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui";
import { CustomExerciseForm } from "./form";

export const metadata = { title: "Custom exercise" };

export default async function NewExercisePage() {
  await requireUser();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader kicker="Library" title="Custom exercise" subtitle="Add any movement you do. Muscles you tag here receive progression when you complete sets." />
      <CustomExerciseForm />
    </div>
  );
}
