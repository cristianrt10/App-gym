"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Clock, Copy, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { saveRoutineAction, type RoutineInput } from "@/app/actions/training";
import { useGameAction } from "@/components/system/notifications";
import { Button, Field, inputCls, Panel, Pill, EmptyState } from "@/components/ui";
import { Modal } from "@/components/modal";
import { LibraryBrowser } from "../library/library-browser";
import { DAY_NAMES, MUSCLE_LABEL, type MuscleKey } from "@/lib/game/constants";
import type { ExerciseLite } from "@/lib/exercise-lite";
import { cn } from "@/lib/utils/cn";
import { estimateMinutes, weeklyVolumeStatus } from "@/lib/utils/workout-math";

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
  const perWeek = Math.max(1, days.length);
  const totalSets = items.reduce((a, i) => a + i.sets, 0);
  const minutes = estimateMinutes(items);
  const duplicate = (key: string) => setItems((list) => {
    const i = list.findIndex((x) => x.key === key);
    if (i < 0) return list;
    const copy = [...list];
    copy.splice(i + 1, 0, { ...list[i], key: `${Date.now()}-dup-${list[i].exerciseId}` });
    return copy;
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <Panel className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nombre de la rutina"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="p. ej. Día de empuje A" maxLength={60} /></Field>
            <Field label="Plantilla">
              <select className={inputCls} value={split} onChange={(e) => setSplit(e.target.value)}>
                <option value="custom">Plantilla propia</option><option value="ppl">Empuje / Tirón / Pierna</option><option value="upper_lower">Torso / Pierna</option><option value="full_body">Cuerpo completo</option><option value="arnold">Rutina Arnold</option>
              </select>
            </Field>
          </div>
          <Field label="Notas (opcional)"><input className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} /></Field>
          <div>
            <div className="label-mono mb-1.5">Días programados</div>
            <div className="grid grid-cols-7 gap-1.5">
              {DAY_NAMES.map((d, i) => (
                <button key={d} type="button" onClick={() => setDays((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))}
                  className={cn("rounded-lg border py-2 text-xs font-semibold transition", days.includes(i) ? "border-violet/60 bg-violet/15" : "border-line-strong text-dim")}>{d}</button>
              ))}
            </div>
          </div>
        </Panel>

        <div className="flex items-center justify-between">
          <div className="label-mono">Ejercicios · {items.length}</div>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setGrouped((g) => !g)}>{grouped ? "Orden propio" : "Agrupar por músculo"}</Button>
            <Button size="sm" variant="secondary" onClick={() => setPicker(true)}><Plus size={14} /> Añadir ejercicio</Button>
          </div>
        </div>

        {items.length === 0 ? (
          <EmptyState title="Aún no hay ejercicios" body="Añade ejercicios de la biblioteca para crear esta rutina." action={<Button onClick={() => setPicker(true)}><Plus size={16} /> Añadir ejercicio</Button>} />
        ) : (
          <div className="space-y-3">
            {displayed.map((it) => {
              const ex = byId.get(it.exerciseId);
              const idx = items.findIndex((x) => x.key === it.key);
              return (
                <Panel key={it.key} className="!p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display font-semibold">{ex?.name ?? "Desconocido"}</div>
                      <div className="mt-1 flex flex-wrap gap-1">{ex?.primary.map((m) => <Pill key={m} color="#a78bfa">{MUSCLE_LABEL[m as MuscleKey]}</Pill>)}</div>
                    </div>
                    <div className="flex items-center">
                      {!grouped && <>
                        <button onClick={() => move(idx, -1)} className="p-1.5 text-dim hover:text-fg" aria-label="Subir"><ArrowUp size={15} /></button>
                        <button onClick={() => move(idx, 1)} className="p-1.5 text-dim hover:text-fg" aria-label="Bajar"><ArrowDown size={15} /></button>
                      </>}
                      <button onClick={() => duplicate(it.key)} className="p-1.5 text-dim hover:text-fg" aria-label="Duplicar"><Copy size={15} /></button>
                      <button onClick={() => setItems((l) => l.filter((x) => x.key !== it.key))} className="p-1.5 text-dim hover:text-danger" aria-label="Quitar"><Trash2 size={15} /></button>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                    <Num label="Series" value={it.sets} onChange={(v) => update(it.key, { sets: Math.max(1, Math.min(10, v)) })} />
                    <Num label={ex?.category === "strength" ? "Reps mín." : "Mín./objetivo"} value={it.repsMin} onChange={(v) => update(it.key, { repsMin: Math.max(1, v) })} />
                    <Num label="Reps máx." value={it.repsMax} onChange={(v) => update(it.key, { repsMax: Math.max(1, v) })} />
                    <label className="block"><span className="label-mono mb-1 block !text-[9px]">Peso kg</span><input className={cn(inputCls, "py-2")} inputMode="decimal" value={it.weightKg} placeholder="—" onChange={(e) => update(it.key, { weightKg: e.target.value })} /></label>
                    <Num label="Descanso s" value={it.restSec} step={15} onChange={(v) => update(it.key, { restSec: Math.max(0, Math.min(600, v)) })} />
                  </div>
                  <input className={cn(inputCls, "mt-2 py-1.5 text-xs")} value={it.notes} maxLength={300} placeholder="Indicación o nota para este ejercicio (se muestra durante el entrenamiento)" onChange={(e) => update(it.key, { notes: e.target.value })} />
                </Panel>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <Panel className="lg:sticky lg:top-6">
          <div className="mb-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-line bg-black/20 px-3 py-2"><div className="label-mono !text-[9px]">Series efectivas</div><div className="font-display text-lg font-semibold">{totalSets}</div></div>
            <div className="rounded-xl border border-line bg-black/20 px-3 py-2"><div className="label-mono !text-[9px]">Duración est.</div><div className="flex items-center gap-1 font-display text-lg font-semibold"><Clock size={14} className="text-dim" />{minutes} min</div></div>
          </div>
          <div className="label-mono mb-1">Series semanales por músculo</div>
          <p className="mb-3 text-[11px] text-dim">{days.length ? `Esta rutina × ${days.length} día${days.length > 1 ? "s" : ""} programado${days.length > 1 ? "s" : ""}.` : "Programa días para ver los totales semanales (contada una vez)."} Mucha gente progresa bien con unas 10–20 series duras por músculo a la semana, sumando todas las rutinas.</p>
          {muscleSets.size === 0 ? <p className="text-sm text-muted">Añade ejercicios para ver el reparto del volumen.</p> : (
            <ul className="space-y-1.5">
              {[...muscleSets.entries()].sort((a, b) => b[1] - a[1]).map(([m, n]) => {
                const weekly = n * perWeek;
                const st = weeklyVolumeStatus(weekly);
                return (
                  <li key={m} className="flex items-center gap-2 text-sm">
                    <span className="w-24 text-muted">{MUSCLE_LABEL[m as MuscleKey]}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/5"><div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (weekly / 20) * 100)}%`, background: st.color }} /></div>
                    <span className="w-7 text-right font-mono text-xs">{weekly}</span>
                    <span className="w-16 text-right font-mono text-[9px] uppercase tracking-wider" style={{ color: st.color }}>{st.label}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <Button className="mt-5 w-full" onClick={save} disabled={pending || !name || items.length === 0}>
            {pending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Guardar rutina
          </Button>
        </Panel>
      </div>

      <Modal open={picker} onClose={() => setPicker(false)} title="Añadir ejercicio" wide>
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
