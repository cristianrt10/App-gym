"use client";

import Link from "next/link";
import { useState } from "react";
import { Copy, Pencil, Trash2, Loader2, Plus } from "lucide-react";
import { deleteRoutineAction, duplicateRoutineAction, createFromTemplateAction } from "@/app/actions/training";
import { useGameAction } from "@/components/system/notifications";
import { Button } from "@/components/ui";

export function RoutineActions({ id }: { id: string }) {
  const { run, pending } = useGameAction();
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="flex items-center gap-1">
      <Link href={`/training/routines/${id}`} className="rounded-lg p-2 text-dim transition hover:bg-white/5 hover:text-fg" aria-label="Editar rutina"><Pencil size={15} /></Link>
      <button disabled={pending} onClick={() => run(() => duplicateRoutineAction(id))} className="rounded-lg p-2 text-dim transition hover:bg-white/5 hover:text-fg" aria-label="Duplicar rutina">
        {pending ? <Loader2 size={15} className="animate-spin" /> : <Copy size={15} />}
      </button>
      {confirm ? (
        <button onClick={() => run(() => deleteRoutineAction(id))} onBlur={() => setConfirm(false)} autoFocus className="rounded-lg bg-danger/15 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-danger">
          Confirmar borrado
        </button>
      ) : (
        <button onClick={() => setConfirm(true)} className="rounded-lg p-2 text-dim transition hover:bg-danger/10 hover:text-danger" aria-label="Eliminar rutina"><Trash2 size={15} /></button>
      )}
    </div>
  );
}

export function TemplateButton({ splitKey }: { splitKey: string }) {
  const { run, pending } = useGameAction();
  return (
    <Button variant="secondary" size="sm" disabled={pending} onClick={() => run(() => createFromTemplateAction(splitKey))}>
      {pending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Añadir plantilla
    </Button>
  );
}
