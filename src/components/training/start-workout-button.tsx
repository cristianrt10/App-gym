"use client";

import { useRouter } from "next/navigation";
import { Loader2, Play } from "lucide-react";
import { startWorkoutAction } from "@/app/actions/training";
import { useGameAction } from "@/components/system/notifications";
import { Button, type ButtonProps } from "@/components/ui";

export function StartWorkoutButton({ routineId, label = "Empezar entrenamiento", ...rest }: { routineId: string | null; label?: string } & Omit<ButtonProps, "onClick">) {
  const router = useRouter();
  const { run, pending } = useGameAction();
  return (
    <Button
      {...rest}
      disabled={pending || rest.disabled}
      onClick={() => run(() => startWorkoutAction(routineId), { refresh: false, onSuccess: (id) => id && router.push(`/training/workout/${id}`) })}
    >
      {pending ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />} {label}
    </Button>
  );
}
