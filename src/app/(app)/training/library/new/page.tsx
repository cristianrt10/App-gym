import { requireUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui";
import { CustomExerciseForm } from "./form";

export const metadata = { title: "Ejercicio personalizado" };

export default async function NewExercisePage() {
  await requireUser();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader kicker="Biblioteca" title="Ejercicio personalizado" subtitle="Añade cualquier movimiento que hagas. Los músculos que marques aquí progresarán cuando completes series." />
      <CustomExerciseForm />
    </div>
  );
}
