"use client";

import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { saveMeasurementAction, deleteMeasurementAction } from "@/app/actions/body";
import { useGameAction } from "@/components/system/notifications";
import { Button, inputCls } from "@/components/ui";

const FIELDS = [
  ["weightKg", "Peso (kg)"], ["bodyFatPct", "Grasa corporal %"], ["waistCm", "Cintura (cm)"], ["chestCm", "Pecho (cm)"],
  ["armCm", "Brazo (cm)"], ["thighCm", "Muslo (cm)"], ["hipsCm", "Cadera (cm)"],
] as const;
type K = (typeof FIELDS)[number][0];

export function MeasurementForm() {
  const { run, pending } = useGameAction();
  const [v, setV] = useState<Record<K, string>>({ weightKg: "", bodyFatPct: "", waistCm: "", chestCm: "", armCm: "", thighCm: "", hipsCm: "" });
  return (
    <form className="space-y-3" onSubmit={(e) => {
      e.preventDefault();
      const num = (s: string) => (s ? Number(s) : null);
      run(() => saveMeasurementAction({ weightKg: num(v.weightKg), bodyFatPct: num(v.bodyFatPct), waistCm: num(v.waistCm), chestCm: num(v.chestCm), armCm: num(v.armCm), thighCm: num(v.thighCm), hipsCm: num(v.hipsCm) }),
        { onSuccess: () => setV({ weightKg: "", bodyFatPct: "", waistCm: "", chestCm: "", armCm: "", thighCm: "", hipsCm: "" }) });
    }}>
      <div className="grid grid-cols-2 gap-2">
        {FIELDS.map(([k, label]) => (
          <label key={k} className={k === "weightKg" ? "col-span-2" : ""}>
            <span className="label-mono mb-1 block !text-[9.5px]">{label}</span>
            <input className={inputCls} inputMode="decimal" value={v[k]} onChange={(e) => setV((s) => ({ ...s, [k]: e.target.value.replace(/[^\d.]/g, "") }))} />
          </label>
        ))}
      </div>
      <Button type="submit" className="w-full" disabled={pending}>{pending && <Loader2 size={14} className="animate-spin" />} Save entry</Button>
    </form>
  );
}

export function MeasurementRowDelete({ id }: { id: string }) {
  const { run, pending } = useGameAction();
  return <button disabled={pending} onClick={() => run(() => deleteMeasurementAction(id))} className="p-1 text-dim hover:text-danger" aria-label="Borrar registro"><Trash2 size={13} /></button>;
}
