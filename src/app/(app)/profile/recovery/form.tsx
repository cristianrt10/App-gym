"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { saveRecoveryAction } from "@/app/actions/body";
import { useGameAction } from "@/components/system/notifications";
import { Button, Field, inputCls } from "@/components/ui";
import { cn } from "@/lib/utils/cn";

type V = { sleepHours: number | null; energy: number | null; soreness: number | null; recovery: number | null; isRestDay: boolean; notes: string | null };

export function RecoveryForm({ initial, sleepTarget }: { initial: V | null; sleepTarget: number }) {
  const { run, pending } = useGameAction();
  const [sleep, setSleep] = useState(initial?.sleepHours != null ? String(initial.sleepHours) : "");
  const [energy, setEnergy] = useState<number | null>(initial?.energy ?? null);
  const [soreness, setSoreness] = useState<number | null>(initial?.soreness ?? null);
  const [recovery, setRecovery] = useState<number | null>(initial?.recovery ?? null);
  const [rest, setRest] = useState(initial?.isRestDay ?? false);
  const [notes, setNotes] = useState(initial?.notes ?? "");

  return (
    <form className="space-y-5" onSubmit={(e) => {
      e.preventDefault();
      run(() => saveRecoveryAction({ sleepHours: sleep ? Number(sleep) : null, energy, soreness, recovery, isRestDay: rest, notes: notes || null }));
    }}>
      <Field label={`Sleep last night (hours) · target ${sleepTarget} h`}>
        <input className={inputCls} inputMode="decimal" value={sleep} onChange={(e) => setSleep(e.target.value.replace(/[^\d.]/g, ""))} placeholder="7.5" />
      </Field>
      <Scale label="Energy" value={energy} onChange={setEnergy} low="Drained" high="Energized" />
      <Scale label="Muscle soreness" value={soreness} onChange={setSoreness} low="None" high="Very sore" />
      <Scale label="Perceived recovery" value={recovery} onChange={setRecovery} low="Poor" high="Fully recovered" />
      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line-strong px-4 py-3">
        <div><div className="text-sm font-medium">Planned rest day</div><div className="text-xs text-muted">Rest days count toward your streak and grant VIT.</div></div>
        <input type="checkbox" checked={rest} onChange={(e) => setRest(e.target.checked)} className="h-5 w-5 accent-violet-500" />
      </label>
      <Field label="Notes (optional)"><input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} /></Field>
      <Button type="submit" className="w-full" disabled={pending}>{pending && <Loader2 size={14} className="animate-spin" />} {initial ? "Update check-in" : "Submit check-in"}</Button>
    </form>
  );
}

function Scale({ label, value, onChange, low, high }: { label: string; value: number | null; onChange: (v: number) => void; low: string; high: string }) {
  return (
    <div>
      <div className="label-mono mb-1.5">{label}</div>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => onChange(n)} className={cn("rounded-lg border py-2 font-display font-semibold transition", value === n ? "border-violet/60 bg-violet/15" : "border-line-strong text-dim hover:text-fg")}>{n}</button>
        ))}
      </div>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-dim"><span>{low}</span><span>{high}</span></div>
    </div>
  );
}
