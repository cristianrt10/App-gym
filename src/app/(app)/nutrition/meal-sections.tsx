"use client";

import { useMemo, useRef, useState } from "react";
import { Camera, Coffee, Cookie, Loader2, Moon, Plus, Search, Sparkles, Sun, Trash2, PenLine, X, ImageIcon } from "lucide-react";
import { addMealAction, deleteMealAction, type MealInput } from "@/app/actions/nutrition";
import { analyzeMealAction } from "@/app/actions/ai";
import { useGameAction, useSystem } from "@/components/system/notifications";
import { Button, Field, inputCls, Notice, Panel, Pill } from "@/components/ui";
import { Modal } from "@/components/modal";
import { searchFoods, scaleFood, type FoodRef } from "@/lib/data/foods";
import { MEAL_TYPES, type MealType } from "@/lib/game/constants";
import { cn, fmt } from "@/lib/utils/cn";

type Item = MealInput["items"][number];
type Entry = { id: string; mealType: string; name: string; calories: number; protein: number; carbs: number; fat: number; source: string; items: { name: string; quantity: string; grams: number | null; calories: number; protein: number; carbs: number; fat: number; fiber: number }[]; aiNotes: string | null };

const META: Record<MealType, { label: string; icon: React.ComponentType<{ size?: number }> }> = {
  breakfast: { label: "Breakfast", icon: Coffee }, lunch: { label: "Lunch", icon: Sun }, dinner: { label: "Dinner", icon: Moon }, snack: { label: "Snacks", icon: Cookie },
};
const SOURCE_LABEL: Record<string, string> = { manual: "Manual", food_db: "Food DB", ai_photo: "AI photo", ai_text: "AI estimate" };

export function MealSections({ day, entries, aiOnline }: { day: string; entries: Entry[]; aiOnline: boolean }) {
  const { run } = useGameAction();
  const [open, setOpen] = useState<MealType | null>(null);
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        {MEAL_TYPES.map((mt) => {
          const list = entries.filter((e) => e.mealType === mt);
          const kcal = list.reduce((a, e) => a + e.calories, 0);
          const Icon = META[mt].icon;
          return (
            <Panel key={mt} className="!p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2"><Icon size={16} /><span className="font-display font-semibold">{META[mt].label}</span><span className="font-mono text-xs text-dim">{fmt(kcal)} kcal</span></div>
                <Button size="sm" variant="secondary" onClick={() => setOpen(mt)}><Plus size={14} /> Add</Button>
              </div>
              {list.length === 0 ? <p className="mt-3 text-xs text-dim">Nothing logged.</p> : (
                <ul className="mt-3 space-y-2">
                  {list.map((e) => (
                    <li key={e.id} className="group rounded-xl border border-line bg-black/20 px-3 py-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{e.name}</div>
                          <div className="font-mono text-[10px] text-dim">{fmt(e.calories)} kcal · P {fmt(e.protein)} · C {fmt(e.carbs)} · F {fmt(e.fat)}</div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Pill>{SOURCE_LABEL[e.source] ?? e.source}</Pill>
                          <button onClick={() => run(() => deleteMealAction(e.id))} className="p-1 text-dim hover:text-danger" aria-label="Delete entry"><Trash2 size={13} /></button>
                        </div>
                      </div>
                      {e.items.length > 1 && <div className="mt-1 text-[11px] text-dim">{e.items.map((i) => i.name).join(" · ")}</div>}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          );
        })}
      </div>
      <Modal open={open !== null} onClose={() => setOpen(null)} title={open ? `Add to ${META[open].label.toLowerCase()}` : "Add food"} wide>
        {open && <AddFood day={day} mealType={open} aiOnline={aiOnline} onDone={() => setOpen(null)} />}
      </Modal>
    </>
  );
}

type Mode = "ai" | "search" | "manual";

function AddFood({ day, mealType, aiOnline, onDone }: { day: string; mealType: MealType; aiOnline: boolean; onDone: () => void }) {
  const [mode, setMode] = useState<Mode>(aiOnline ? "ai" : "search");
  const tabs: { k: Mode; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { k: "ai", label: "AI analysis", icon: Sparkles }, { k: "search", label: "Food search", icon: Search }, { k: "manual", label: "Manual", icon: PenLine },
  ];
  return (
    <div>
      <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl border border-line bg-black/20 p-1">
        {tabs.map(({ k, label, icon: Icon }) => (
          <button key={k} onClick={() => setMode(k)} className={cn("flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition", mode === k ? "bg-white/[0.07] text-fg" : "text-dim hover:text-muted")}><Icon size={14} /> {label}</button>
        ))}
      </div>
      {mode === "ai" && <AIAnalyze day={day} mealType={mealType} online={aiOnline} onDone={onDone} />}
      {mode === "search" && <FoodSearch day={day} mealType={mealType} onDone={onDone} />}
      {mode === "manual" && <ItemsEditor day={day} mealType={mealType} source="manual" initialName="" initialItems={[{ name: "", quantity: "1 serving", grams: null, calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }]} onDone={onDone} />}
    </div>
  );
}

function AIAnalyze({ day, mealType, online, onDone }: { day: string; mealType: MealType; online: boolean; onDone: () => void }) {
  const sys = useSystem();
  const { run, pending } = useGameAction();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [desc, setDesc] = useState("");
  const [result, setResult] = useState<{ mealName: string; confidence: string; notes: string; items: Item[] } | null>(null);

  if (!online) return <Notice tone="warn" title="SYSTEM AI offline">Photo and description analysis needs ANTHROPIC_API_KEY. Use food search or manual entry meanwhile.</Notice>;

  if (result) {
    return (
      <div>
        <div className="mb-3 rounded-xl border border-violet/30 bg-violet/[0.07] p-3">
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-violet-soft">◆ Meal analysis complete</div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm"><span className="font-semibold">{result.mealName}</span><Pill color={result.confidence === "high" ? "#34d399" : result.confidence === "medium" ? "#fbbf24" : "#f87171"}>{result.confidence} confidence</Pill></div>
          {result.notes && <p className="mt-1 text-xs text-muted">{result.notes}</p>}
          <p className="mt-1 text-[11px] text-dim">AI estimates from images are not exact. Correct ingredients and portions below before saving.</p>
        </div>
        <ItemsEditor day={day} mealType={mealType} source={file ? "ai_photo" : "ai_text"} initialName={result.mealName} initialItems={result.items} aiNotes={result.notes} onDone={onDone} onBack={() => setResult(null)} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => fileRef.current?.click()} className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-line-strong bg-black/20 transition hover:border-violet/40">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Meal preview" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="text-center text-muted"><Camera size={28} className="mx-auto mb-2" /><div className="text-sm">Take or upload a meal photo</div><div className="text-[11px] text-dim">JPEG · PNG · WebP, up to 5 MB</div></div>
        )}
        {preview && <span onClick={(e) => { e.stopPropagation(); setFile(null); setPreview(null); }} className="absolute right-2 top-2 rounded-full bg-black/70 p-1.5"><X size={14} /></span>}
      </button>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={(e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        if (f.size > 5 * 1024 * 1024) return sys.error("Photo must be under 5 MB.");
        setFile(f); setPreview(URL.createObjectURL(f));
      }} />
      <Field label="Describe the meal (optional with a photo)"><textarea className={inputCls} rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="e.g. Grilled chicken burrito bowl with rice, black beans, salsa and guacamole" /></Field>
      <Button className="w-full" disabled={pending || (!file && !desc.trim())} onClick={() => {
        const fd = new FormData();
        if (file) fd.set("image", file);
        fd.set("description", desc);
        run(() => analyzeMealAction(fd), { refresh: false, onSuccess: (d) => d && setResult({ ...d, items: d.items.map((i) => ({ ...i, grams: i.grams || null })) }) });
      }}>
        {pending ? <><Loader2 size={16} className="animate-spin" /> Analyzing meal…</> : <><ImageIcon size={16} /> Analyze with SYSTEM AI</>}
      </Button>
    </div>
  );
}

function FoodSearch({ day, mealType, onDone }: { day: string; mealType: MealType; onDone: () => void }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<{ food: FoodRef; grams: string }[]>([]);
  const results = useMemo(() => searchFoods(q, 10), [q]);
  const items: Item[] = picked.map(({ food, grams }) => {
    const g = Number(grams) || 0;
    return { name: food.name, quantity: food.unitGrams && g % food.unitGrams === 0 ? `${g / food.unitGrams} ${food.unit}` : `${g} g`, grams: g, ...scaleFood(food, g) };
  });
  return (
    <div className="space-y-4">
      <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-dim" /><input className={cn(inputCls, "pl-9")} placeholder="Search foods (e.g. chicken, rice, banana)" value={q} onChange={(e) => setQ(e.target.value)} autoFocus /></div>
      <ul className="max-h-56 space-y-1 overflow-y-auto">
        {results.map((f) => (
          <li key={f.name}>
            <button onClick={() => setPicked((p) => [...p, { food: f, grams: String(f.unitGrams ?? 100) }])} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-white/[0.04]">
              <span>{f.name}</span><span className="font-mono text-[10px] text-dim">{f.kcal} kcal · P{f.protein} / 100 g</span>
            </button>
          </li>
        ))}
        {results.length === 0 && <li className="px-3 py-2 text-xs text-dim">No match — use manual entry or AI analysis.</li>}
      </ul>
      {picked.length > 0 && (
        <div className="space-y-2 border-t border-line pt-3">
          {picked.map((p, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="flex-1 truncate text-sm">{p.food.name}</span>
              <input className={cn(inputCls, "w-24 py-1.5 text-center")} inputMode="decimal" value={p.grams} onChange={(e) => setPicked((l) => l.map((x, j) => (j === i ? { ...x, grams: e.target.value.replace(/[^\d.]/g, "") } : x)))} />
              <span className="w-4 text-xs text-dim">g</span>
              <span className="w-16 text-right font-mono text-xs">{items[i].calories} kcal</span>
              <button onClick={() => setPicked((l) => l.filter((_, j) => j !== i))} className="text-dim hover:text-danger"><X size={14} /></button>
            </div>
          ))}
          <SaveBar day={day} mealType={mealType} source="food_db" name={picked.length === 1 ? picked[0].food.name : picked.map((p) => p.food.name.split(",")[0]).join(", ").slice(0, 80)} items={items} onDone={onDone} />
        </div>
      )}
    </div>
  );
}

function ItemsEditor({ day, mealType, source, initialName, initialItems, aiNotes, onDone, onBack }: {
  day: string; mealType: MealType; source: MealInput["source"]; initialName: string; initialItems: Item[]; aiNotes?: string; onDone: () => void; onBack?: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [items, setItems] = useState<Item[]>(initialItems);
  const [scale, setScale] = useState(1);
  const upd = (i: number, k: keyof Item, v: string) => setItems((l) => l.map((x, j) => (j === i ? { ...x, [k]: k === "name" || k === "quantity" ? v : v === "" ? (k === "grams" ? null : 0) : Number(v) } : x)));
  const scaled = items.map((i) => ({ ...i, calories: Math.round(i.calories * scale), protein: r1(i.protein * scale), carbs: r1(i.carbs * scale), fat: r1(i.fat * scale), fiber: r1(i.fiber * scale), grams: i.grams != null ? Math.round(i.grams * scale) : null }));

  return (
    <div className="space-y-3">
      <Field label="Meal name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Chicken rice bowl" maxLength={80} /></Field>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-xs">
          <thead className="font-mono text-[9.5px] uppercase tracking-wider text-dim"><tr><th className="pb-1 text-left">Ingredient</th><th>Portion</th><th>kcal</th><th>P</th><th>C</th><th>F</th><th>Fiber</th><th /></tr></thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={i}>
                <td className="pr-1 py-0.5"><input className={cn(inputCls, "px-2 py-1.5 text-xs")} value={it.name} onChange={(e) => upd(i, "name", e.target.value)} placeholder="Food" /></td>
                <td className="px-0.5"><input className={cn(inputCls, "w-24 px-2 py-1.5 text-xs")} value={it.quantity} onChange={(e) => upd(i, "quantity", e.target.value)} /></td>
                {(["calories", "protein", "carbs", "fat", "fiber"] as const).map((k) => (
                  <td key={k} className="px-0.5"><input className={cn(inputCls, "w-16 px-1.5 py-1.5 text-center text-xs tabular-nums")} inputMode="decimal" value={it[k] === 0 ? "" : String(it[k])} placeholder="0" onChange={(e) => upd(i, k, e.target.value.replace(/[^\d.]/g, ""))} /></td>
                ))}
                <td><button onClick={() => setItems((l) => l.filter((_, j) => j !== i))} className="p-1 text-dim hover:text-danger" aria-label="Remove"><X size={13} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button size="sm" variant="ghost" onClick={() => setItems((l) => [...l, { name: "", quantity: "", grams: null, calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }])}><Plus size={13} /> Add ingredient</Button>
        <div className="flex items-center gap-2 text-xs text-muted">Portion size
          {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => <button key={s} onClick={() => setScale(s)} className={cn("rounded-md border px-2 py-0.5 font-mono", scale === s ? "border-violet/60 bg-violet/15 text-fg" : "border-line-strong")}>{s}×</button>)}
        </div>
      </div>
      <SaveBar day={day} mealType={mealType} source={source} name={name} items={scaled.filter((i) => i.name.trim())} aiNotes={aiNotes} onDone={onDone} onBack={onBack} />
    </div>
  );
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function SaveBar({ day, mealType, source, name, items, aiNotes, onDone, onBack }: { day: string; mealType: MealType; source: MealInput["source"]; name: string; items: Item[]; aiNotes?: string; onDone: () => void; onBack?: () => void }) {
  const { run, pending } = useGameAction();
  const t = items.reduce((a, i) => ({ k: a.k + i.calories, p: a.p + i.protein, c: a.c + i.carbs, f: a.f + i.fat }), { k: 0, p: 0, c: 0, f: 0 });
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-black/25 px-4 py-3">
      <div className="font-mono text-xs"><span className="font-display text-lg font-bold text-fg">{fmt(t.k)}</span> kcal · P {fmt(t.p, 1)} g · C {fmt(t.c, 1)} g · F {fmt(t.f, 1)} g</div>
      <div className="flex gap-2">
        {onBack && <Button variant="ghost" size="sm" onClick={onBack}>Re-analyze</Button>}
        <Button size="sm" disabled={pending || !items.length || !name.trim()} onClick={() => run(() => addMealAction({ day, mealType, name: name.trim(), source, items, aiNotes: aiNotes ?? null }), { onSuccess: onDone })}>
          {pending && <Loader2 size={13} className="animate-spin" />} Save meal
        </Button>
      </div>
    </div>
  );
}
