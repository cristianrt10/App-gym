"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { saveRoutineAction, type RoutineInput } from "@/app/actions/training";
import { useGameAction } from "@/components/system/notifications";
import { Button, Field, inputCls, Panel, Pill, EmptyState } from "@/components/ui";
import { Modal } from "@/components/modal";
import { LibraryBrowser } from "../library/library-browser";
import { DAY_NAMES, MUSCLE_LABEL, type MuscleKey } from "@/lib/game/constants";
import type { ExerciseLite } from "@/lib/exercise-lite";
import { cn } from "@/lib/utils/cn";

type Item = { key: string; exerciseId: string; sets: number; repsMin: number; repsMax: number; weightKg: string; restSec: number; notes: string };

export function RoutineBuilder({ exercises, initial }: {
  exercises: ExerciseLite[];
  initial: { id: string; name: string; split: string; description: string | null; scheduledDays: number[]; items: (Omit<Item, "key" | "weightKg"> & { weightKg: number | null })[] } | null;
}) {
  const router = useRouter();
  const { run, pending } = useGameAction();
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const bySlug = useMemo(() => new Map(exercises.map((e) => [e.slug, e])), [exercises]);
  const [name, setName] = useState(initial?.name ?? "");
  const [split, setSplit] = useState(initial?.split ?? "custom");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [days, setDays] = useState<number[]>(initial?.scheduledDays ?? []);
  const [items, setItems] = useState<Item[]>(
    (initial?.items ?? []).map((i, idx) => ({ ...i, key: `${idx}-${i.exerciseId}`, weightKg: i.weightKg != null ? String(i.weightKg) : "", notes: i.notes ?? "" })),
  );
  const [picker, setPicker] = useState(false);
  const [grouped, setGrouped] = useState(false);

  const update = (key: string, patch: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  const move = (idx: number, dir: -1 | 1) => setItems((list) => {
    const j = idx + dir;
    if (j < 0 || j >= list.length) return list;
    const copy = [...list];
    [copy[idx], copy[j]] = [copy[j], copy[idx]];
    return copy;
  });

  function addExercise(slug: string) {
    const ex = bySlug.get(slug);
    if (!ex) return;
    const isCardio = ex.category !== "strength";
    setItems((l) => [...l, { key: `${Date.now()}-${ex.id}`, exerciseId: ex.id, sets: isCardio ? 1 : 3, repsMin: isCardio ? 10 : 8, repsMax: isCardio ? 20 : 12, weightKg: "", restSec: isCardio ? 0 : 90, notes: "" }]);
    setPicker(false);
  }

  function save() {
    const input: RoutineInput = {
      name, split, description: description || null, scheduledDays: days,
      items: items.map((i) => ({ exerciseId: i.exerciseId, sets: i.sets, repsMin: i.repsMin, repsMax: Math.max(i.repsMin, i.repsMax), weightKg: i.weightKg ? Number(i.weightKg) : null, restSec: i.restSec, notes: i.notes || null })),
    };
    run(() => saveRoutineAction(initial?.id ?? null, input), { onSuccess: () => router.push("/training") });
  }

  const displayed = grouped
    ? [...items].sort((a, b) => (byId.get(a.exerciseId)?.primary[0] ?? "zz").localeCompare(byId.get(b.exerciseId)?.primary[0] ?? "zz"))
    : items;
  const muscleSets = new Map<string, number>();
  for (const i of items) for (const m of byId.get(i.exerciseId)?.primary ?? []) muscleSets.set(m, (muscleSets.get(m) ?? 0) + i.sets);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <Panel className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Routine name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Push Day A" maxLength={60} /></Field>
            <Field label="Split">
              <select className={inputCls} value={split} onChange={(e) => setSplit(e.target.value)}>
                <option value="custom">Custom split</option><option value="ppl">Push / Pull / Legs</option><option value="upper_lower">Upper / Lower</option><option value="full_body">Full Body</option><option value="arnold">Arnold Split</option>
              </select>
            </Field>
          </div>
          <Field label="Notes (optional)"><input className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} /></Field>
          <div>
            <div className="label-mono mb-1.5">Scheduled days</div>
            <div className="grid grid-cols-7 gap-1.5">
              {DAY_NAMES.map((d, i) => (
                <button key={d} type="button" onClick={() => setDays((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))}
                  className={cn("rounded-lg border py-2 text-xs font-semibold transition", days.includes(i) ? "border-violet/60 bg-violet/15" : "border-line-strong text-dim")}>{d}</button>
              ))}
            </div>
          </div>
        </Panel>

        <div className="flex items-center justify-between">
          <div className="label-mono">Exercises · {items.length}</div>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setGrouped((g) => !g)}>{grouped ? "Custom order" : "Group by muscle"}</Button>
            <Button size="sm" variant="secondary" onClick={() => setPicker(true)}><Plus size={14} /> Add exercise</Button>
          </div>
        </div>

        {items.length === 0 ? (
          <EmptyState title="No exercises yet" body="Add exercises from the library to build this routine." action={<Button onClick={() => setPicker(true)}><Plus size={16} /> Add exercise</Button>} />
        ) : (
          <div className="space-y-3">
            {displayed.map((it) => {
              const ex = byId.get(it.exerciseId);
              const idx = items.findIndex((x) => x.key === it.key);
              return (
                <Panel key={it.key} className="!p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display font-semibold">{ex?.name ?? "Unknown"}</div>
                      <div className="mt-1 flex flex-wrap gap-1">{ex?.primary.map((m) => <Pill key={m} color="#a78bfa">{MUSCLE_LABEL[m as MuscleKey]}</Pill>)}</div>
                    </div>
                    <div className="flex items-center">
                      {!grouped && <>
                        <button onClick={() => move(idx, -1)} className="p-1.5 text-dim hover:text-fg" aria-label="Move up"><ArrowUp size={15} /></button>
                        <button onClick={() => move(idx, 1)} className="p-1.5 text-dim hover:text-fg" aria-label="Move down"><ArrowDown size={15} /></button>
                      </>}
                      <button onClick={() => setItems((l) => l.filter((x) => x.key !== it.key))} className="p-1.5 text-dim hover:text-danger" aria-label="Remove"><Trash2 size={15} /></button>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                    <Num label="Sets" value={it.sets} onChange={(v) => update(it.key, { sets: Math.max(1, Math.min(10, v)) })} />
                    <Num label={ex?.category === "strength" ? "Reps min" : "Min/target"} value={it.repsMin} onChange={(v) => update(it.key, { repsMin: Math.max(1, v) })} />
                    <Num label="Reps max" value={it.repsMax} onChange={(v) => update(it.key, { repsMax: Math.max(1, v) })} />
                    <label className="block"><span className="label-mono mb-1 block !text-[9px]">Weight kg</span><input className={cn(inputCls, "py-2")} inputMode="decimal" value={it.weightKg} placeholder="—" onChange={(e) => update(it.key, { weightKg: e.target.value })} /></label>
                    <Num label="Rest sec" value={it.restSec} step={15} onChange={(v) => update(it.key, { restSec: Math.max(0, Math.min(600, v)) })} />
                  </div>
                </Panel>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <Panel className="lg:sticky lg:top-6">
          <div className="label-mono mb-2">Weekly sets per muscle (this routine)</div>
          {muscleSets.size === 0 ? <p className="text-sm text-muted">Add exercises to see volume distribution.</p> : (
            <ul className="space-y-1.5">
              {[...muscleSets.entries()].sort((a, b) => b[1] - a[1]).map(([m, n]) => (
                <li key={m} className="flex items-center gap-2 text-sm">
                  <span className="w-24 text-muted">{MUSCLE_LABEL[m as MuscleKey]}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/5"><div className="xp-fill h-full rounded-full" style={{ width: `${Math.min(100, n * 10)}%` }} /></div>
                  <span className="w-6 text-right font-mono text-xs">{n}</span>
                </li>
              ))}
            </ul>
          )}
          <Button className="mt-5 w-full" onClick={save} disabled={pending || !name || items.length === 0}>
            {pending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save routine
          </Button>
        </Panel>
      </div>

      <Modal open={picker} onClose={() => setPicker(false)} title="Add exercise" wide>
        <LibraryBrowser exercises={exercises} onPick={addExercise} />
      </Modal>
    </div>
  );
}

function Num({ label, value, onChange, step = 1 }: { label: string; value: number; onChange: (v: number) => void; step?: number }) {
  return (
    <label className="block">
      <span className="label-mono mb-1 block !text-[9px]">{label}</span>
      <div className="flex items-center rounded-xl border border-line-strong bg-ink/80">
        <button type="button" className="px-2.5 py-2 text-dim hover:text-fg" onClick={() => onChange(value - step)}>−</button>
        <input className="w-full min-w-0 bg-transparent text-center text-sm tabular-nums outline-none" inputMode="numeric" value={value} onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "")) || 0)} />
        <button type="button" className="px-2.5 py-2 text-dim hover:text-fg" onClick={() => onChange(value + step)}>+</button>
      </div>
    </label>
  );
}
