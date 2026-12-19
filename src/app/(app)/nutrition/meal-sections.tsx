"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  Camera, ChevronDown, Coffee, Cookie, Copy, Globe, History, ImageIcon, Lightbulb, Loader2, Moon, Pencil, PenLine, Plus, RotateCcw, ScanBarcode, Search, Sparkles, Sun, Trash2, Wand2, X,
} from "lucide-react";
import {
  addMealAction, copyDayAction, copyMealAction, deleteMealAction, lookupBarcodeAction, searchOnlineFoodsAction, updateMealAction, type MealInput, type OnlineFood,
} from "@/app/actions/nutrition";
import { analyzeMealAction, suggestMealsAction } from "@/app/actions/nutrition-ai";
import type { AIMealSuggestions } from "@/lib/ai/schemas";
import { useGameAction, useSystem } from "@/components/system/notifications";
import { Button, Field, inputCls, Notice, Panel, Pill } from "@/components/ui";
import { Modal } from "@/components/modal";
import { portionLabel, scaleFood, searchFoods, type FoodRef } from "@/lib/data/foods";
import { prepareMealPhoto } from "@/lib/utils/image";
import { MEAL_TYPES, type MealType } from "@/lib/game/constants";
import { cn, fmt } from "@/lib/utils/cn";
import { BarcodeScanner } from "./barcode-scanner";

type Item = MealInput["items"][number];
type Macro = "calories" | "protein" | "carbs" | "fat" | "fiber";
const MACROS: Macro[] = ["calories", "protein", "carbs", "fat", "fiber"];
export type Entry = { id: string; mealType: string; name: string; calories: number; protein: number; carbs: number; fat: number; fiber: number; source: string; items: Item[]; aiNotes: string | null };
export type RecentMeal = { id: string; name: string; calories: number; protein: number; mealType: string; times: number };

const META: Record<MealType, { label: string; icon: React.ComponentType<{ size?: number }> }> = {
  breakfast: { label: "Desayuno", icon: Coffee }, lunch: { label: "Comida", icon: Sun }, dinner: { label: "Cena", icon: Moon }, snack: { label: "Picoteo", icon: Cookie },
};
const SOURCE_LABEL: Record<string, string> = { manual: "Manual", food_db: "Base de datos", ai_photo: "Foto IA", ai_text: "Estimación IA" };
const r1 = (n: number) => Math.round(n * 10) / 10;
const emptyItem = (): Item => ({ name: "", quantity: "", grams: null, calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });

type ModalState = { kind: "add"; mealType: MealType } | { kind: "edit"; entry: Entry } | null;

export function MealSections({ day, today, entries, aiOnline, onlineDb, recent, yesterdayCount }: {
  day: string; today: string; entries: Entry[]; aiOnline: boolean; onlineDb: boolean; recent: RecentMeal[]; yesterdayCount: number;
}) {
  const { run, pending } = useGameAction();
  const [modal, setModal] = useState<ModalState>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const yesterday = shiftDay(today, -1);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold">Comidas</h2>
        {day !== today && entries.length > 0 && (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => copyDayAction({ from: day, to: today }))}><Copy size={13} /> Copiar este día a hoy</Button>
        )}
        {day === today && entries.length === 0 && yesterdayCount > 0 && (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => copyDayAction({ from: yesterday, to: today }))}><Copy size={13} /> Repetir ayer ({yesterdayCount} comidas)</Button>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {MEAL_TYPES.map((mt) => {
          const list = entries.filter((e) => e.mealType === mt);
          const kcal = list.reduce((a, e) => a + e.calories, 0);
          const protein = list.reduce((a, e) => a + e.protein, 0);
          const Icon = META[mt].icon;
          return (
            <Panel key={mt} className="!p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2"><Icon size={16} /><span className="font-display font-semibold">{META[mt].label}</span><span className="font-mono text-xs text-dim">{fmt(kcal)} kcal{protein > 0 ? ` · P ${fmt(protein)}` : ""}</span></div>
                <Button size="sm" variant="secondary" onClick={() => setModal({ kind: "add", mealType: mt })}><Plus size={14} /> Añadir</Button>
              </div>
              {list.length === 0 ? <p className="mt-3 text-xs text-dim">Nada registrado.</p> : (
                <ul className="mt-3 space-y-2">
                  {list.map((e) => {
                    const open = expanded === e.id;
                    return (
                      <li key={e.id} className="rounded-xl border border-line bg-black/20 px-3 py-2">
                        <div className="flex items-start justify-between gap-2">
                          <button className="min-w-0 flex-1 text-left" onClick={() => setExpanded(open ? null : e.id)} aria-expanded={open}>
                            <div className="flex items-center gap-1 truncate text-sm font-medium">{e.name}<ChevronDown size={13} className={cn("shrink-0 text-dim transition", open && "rotate-180")} /></div>
                            <div className="font-mono text-[10px] text-dim">{fmt(e.calories)} kcal · P {fmt(e.protein)} · C {fmt(e.carbs)} · G {fmt(e.fat)}</div>
                          </button>
                          <div className="flex items-center gap-0.5">
                            <Pill>{SOURCE_LABEL[e.source] ?? e.source}</Pill>
                            <button onClick={() => setModal({ kind: "edit", entry: e })} className="p-1.5 text-dim hover:text-fg" aria-label="Editar o corregir comida"><Pencil size={13} /></button>
                            <button disabled={pending} onClick={() => run(() => copyMealAction({ id: e.id, day: today, mealType: mt }))} className="p-1.5 text-dim hover:text-fg" aria-label={day === today ? "Registrar esta comida otra vez" : "Registrar esta comida hoy"} title={day === today ? "Registrar otra vez" : "Registrar hoy"}><RotateCcw size={13} /></button>
                            <button disabled={pending} onClick={() => run(() => deleteMealAction(e.id))} className="p-1.5 text-dim hover:text-danger" aria-label="Eliminar registro"><Trash2 size={13} /></button>
                          </div>
                        </div>
                        {open && (
                          <div className="mt-2 space-y-1 border-t border-line pt-2">
                            {e.items.map((i, k) => (
                              <div key={k} className="flex justify-between gap-2 text-[11px]"><span className="truncate text-muted">{i.name} <span className="text-dim">· {i.quantity || (i.grams ? `${i.grams} g` : "")}</span></span><span className="shrink-0 font-mono text-dim">{fmt(i.calories)} kcal · P {fmt(i.protein, 1)}</span></div>
                            ))}
                            {e.aiNotes && <p className="pt-1 text-[11px] italic text-dim">SYSTEM AI: {e.aiNotes}</p>}
                          </div>
                        )}
                        {!open && e.items.length > 1 && <div className="mt-1 truncate text-[11px] text-dim">{e.items.map((i) => i.name).join(" · ")}</div>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          );
        })}
      </div>
      <Modal
        open={modal !== null}
        onClose={() => setModal(null)}
        title={modal?.kind === "add" ? `Añadir a ${META[modal.mealType].label.toLowerCase()}` : modal?.kind === "edit" ? "Corregir comida" : "Añadir alimento"}
        wide
      >
        {modal?.kind === "add" && <AddFood day={day} mealType={modal.mealType} aiOnline={aiOnline} onlineDb={onlineDb} recent={recent} onDone={() => setModal(null)} />}
        {modal?.kind === "edit" && (
          <ItemsEditor
            key={modal.entry.id}
            mode={{ kind: "edit", id: modal.entry.id }}
            day={day}
            mealType={modal.entry.mealType as MealType}
            source={modal.entry.source as MealInput["source"]}
            initialName={modal.entry.name}
            initialItems={modal.entry.items.length ? modal.entry.items : [{ name: modal.entry.name, quantity: "1 ración", grams: null, calories: modal.entry.calories, protein: modal.entry.protein, carbs: modal.entry.carbs, fat: modal.entry.fat, fiber: modal.entry.fiber }]}
            onDone={() => setModal(null)}
          />
        )}
      </Modal>
    </>
  );
}

function shiftDay(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

type Mode = "ai" | "suggest" | "search" | "manual";

function AddFood({ day, mealType, aiOnline, onlineDb, recent, onDone }: { day: string; mealType: MealType; aiOnline: boolean; onlineDb: boolean; recent: RecentMeal[]; onDone: () => void }) {
  const [mode, setMode] = useState<Mode>(aiOnline ? "ai" : "search");
  const tabs: { k: Mode; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { k: "ai", label: "Escáner IA", icon: Sparkles }, { k: "search", label: "Buscar", icon: Search }, { k: "suggest", label: "Ideas", icon: Lightbulb }, { k: "manual", label: "Manual", icon: PenLine },
  ];
  return (
    <div>
      <div className="mb-4 grid grid-cols-4 gap-1 rounded-xl border border-line bg-black/20 p-1">
        {tabs.map(({ k, label, icon: Icon }) => (
          <button key={k} onClick={() => setMode(k)} className={cn("flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition", mode === k ? "bg-white/[0.07] text-fg" : "text-dim hover:text-muted")}><Icon size={14} /> {label}</button>
        ))}
      </div>
      {mode === "ai" && <AIAnalyze day={day} mealType={mealType} online={aiOnline} onDone={onDone} />}
      {mode === "suggest" && <AISuggest day={day} mealType={mealType} online={aiOnline} onDone={onDone} />}
      {mode === "search" && <FoodSearch day={day} mealType={mealType} onlineDb={onlineDb} recent={recent} onDone={onDone} />}
      {mode === "manual" && <ItemsEditor mode={{ kind: "add" }} day={day} mealType={mealType} source="manual" initialName="" initialItems={[{ ...emptyItem(), quantity: "1 ración" }]} onDone={onDone} />}
    </div>
  );
}

/* ───────────── AI photo / description analysis ───────────── */

type AIResult = { mealName: string; confidence: string; notes: string; items: Item[] };

function AIAnalyze({ day, mealType, online, onDone }: { day: string; mealType: MealType; online: boolean; onDone: () => void }) {
  const sys = useSystem();
  const { run, pending } = useGameAction();
  const fileRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [desc, setDesc] = useState("");
  const [correction, setCorrection] = useState("");
  const [result, setResult] = useState<AIResult | null>(null);
  const [version, setVersion] = useState(0);

  if (!online) return <Notice tone="warn" title="SYSTEM AI desconectada">El análisis por foto y descripción necesita ANTHROPIC_API_KEY en el servidor. Mientras tanto, usa el buscador, el código de barras o la entrada manual.</Notice>;

  const analyze = (withCorrection: boolean) => {
    const fd = new FormData();
    if (file) fd.set("image", file);
    fd.set("description", desc);
    if (withCorrection && result) {
      fd.set("correction", correction);
      fd.set("previous", JSON.stringify({ mealName: result.mealName, items: result.items }));
    }
    run(() => analyzeMealAction(fd), {
      refresh: false,
      onSuccess: (d) => {
        if (!d) return;
        setResult({ ...d, items: d.items.map((i) => ({ ...i, grams: i.grams || null })) });
        setVersion((v) => v + 1);
        setCorrection("");
      },
    });
  };

  const onPick = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) return sys.error("La foto debe pesar menos de 25 MB.");
    setPreparing(true);
    try {
      const prepared = await prepareMealPhoto(f);
      setFile(prepared);
      setPreview(URL.createObjectURL(prepared));
    } catch (e) {
      sys.error(e instanceof Error ? e.message : "No se ha podido leer esa foto.");
    } finally {
      setPreparing(false);
    }
  };

  if (result) {
    return (
      <div className="space-y-3">
        <div className="rounded-xl border border-violet/30 bg-violet/[0.07] p-3">
          <div className="flex gap-3">
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
            )}
            <div className="min-w-0">
              <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-violet-soft">◆ Análisis de la comida completado</div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm"><span className="font-semibold">{result.mealName}</span><Pill color={result.confidence === "high" ? "#34d399" : result.confidence === "medium" ? "#fbbf24" : "#f87171"}>confianza {result.confidence === "high" ? "alta" : result.confidence === "medium" ? "media" : "baja"}</Pill></div>
              {result.notes && <p className="mt-1 text-xs text-muted">{result.notes}</p>}
            </div>
          </div>
          <p className="mt-2 text-[11px] text-dim">Las estimaciones de la IA no son exactas. Corrige los gramos abajo (los macros se actualizan solos) o dile a SYSTEM AI en qué se ha equivocado.</p>
          <div className="mt-2 flex gap-2">
            <input className={cn(inputCls, "py-1.5 text-xs")} value={correction} onChange={(e) => setCorrection(e.target.value)} maxLength={600} placeholder="p. ej. eran 200 g de arroz y sin aceite; la bebida era cola zero" onKeyDown={(e) => { if (e.key === "Enter" && correction.trim() && !pending) analyze(true); }} />
            <Button size="sm" variant="secondary" disabled={pending || !correction.trim()} onClick={() => analyze(true)}>{pending ? <Loader2 size={13} className="animate-spin" /> : <Wand2 size={13} />} Corregir</Button>
          </div>
        </div>
        <ItemsEditor key={version} mode={{ kind: "add" }} day={day} mealType={mealType} source={file ? "ai_photo" : "ai_text"} initialName={result.mealName} initialItems={result.items} aiNotes={result.notes} onDone={onDone} onBack={() => setResult(null)} backLabel="Nuevo análisis" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-line-strong bg-black/20">
        {preview ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Vista previa de la comida" className="absolute inset-0 h-full w-full object-cover" />
            <button onClick={() => { setFile(null); setPreview(null); }} className="absolute right-2 top-2 rounded-full bg-black/70 p-1.5" aria-label="Quitar foto"><X size={14} /></button>
          </>
        ) : preparing ? (
          <Loader2 size={24} className="animate-spin text-muted" />
        ) : (
          <div className="flex flex-col items-center gap-3 text-center text-muted">
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => fileRef.current?.click()}><Camera size={16} /> Hacer foto</Button>
              <Button variant="ghost" onClick={() => galleryRef.current?.click()}><ImageIcon size={16} /> Galería</Button>
            </div>
            <div className="text-[11px] text-dim">Haz la foto desde arriba con el plato entero en el encuadre. Las fotos grandes se reducen automáticamente.</div>
          </div>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void onPick(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void onPick(e.target.files?.[0]); e.target.value = ""; }} />
      <Field label="Describe la comida (opcional si hay foto)" hint="Detalles como cantidades, aceite o salsas hacen la estimación mucho más precisa.">
        <textarea className={inputCls} rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={1000} placeholder="p. ej. 150 g de pollo a la plancha, una taza de arroz, alubias negras y medio aguacate" />
      </Field>
      <Button className="w-full" disabled={pending || preparing || (!file && !desc.trim())} onClick={() => analyze(false)}>
        {pending ? <><Loader2 size={16} className="animate-spin" /> Analizando comida…</> : <><Sparkles size={16} /> Analizar con SYSTEM AI</>}
      </Button>
    </div>
  );
}

/* ───────────── AI meal ideas for remaining macros ───────────── */

function AISuggest({ day, mealType, online, onDone }: { day: string; mealType: MealType; online: boolean; onDone: () => void }) {
  const { run, pending } = useGameAction();
  const [request, setRequest] = useState("");
  const [out, setOut] = useState<AIMealSuggestions | null>(null);
  const [picked, setPicked] = useState<AIMealSuggestions["suggestions"][number] | null>(null);

  if (!online) return <Notice tone="warn" title="SYSTEM AI desconectada">Las ideas de comidas necesitan ANTHROPIC_API_KEY en el servidor.</Notice>;

  if (picked) {
    return (
      <ItemsEditor mode={{ kind: "add" }} day={day} mealType={mealType} source="ai_text" initialName={picked.name} initialItems={picked.items.map((i) => ({ ...i, grams: i.grams || null }))} aiNotes={picked.why} onDone={onDone} onBack={() => setPicked(null)} backLabel="Volver a las ideas" />
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">SYSTEM AI mira lo que has comido hoy, las calorías y macros que te quedan, tu objetivo y tus preferencias, y te propone tres comidas.</p>
      <div className="flex gap-2">
        <input className={inputCls} value={request} onChange={(e) => setRequest(e.target.value)} maxLength={300} placeholder="Opcional: rápida, sin cocinar, vegetariana, lo que tengo: huevos, arroz…" />
        <Button disabled={pending} onClick={() => run(() => suggestMealsAction({ day, mealType, request: request.trim() || null }), { refresh: false, onSuccess: (d) => d && setOut(d) })}>
          {pending ? <Loader2 size={15} className="animate-spin" /> : <Lightbulb size={15} />} {out ? "Otra vez" : "Sugerir"}
        </Button>
      </div>
      {out && (
        <div className="space-y-2">
          <p className="text-xs text-muted">{out.summary}</p>
          {out.suggestions.map((s, i) => {
            const t = s.items.reduce((a, x) => ({ k: a.k + x.calories, p: a.p + x.protein, c: a.c + x.carbs, f: a.f + x.fat }), { k: 0, p: 0, c: 0, f: 0 });
            return (
              <div key={i} className="rounded-xl border border-line bg-black/20 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">{s.name}</div>
                    <div className="font-mono text-[10px] text-dim">{fmt(t.k)} kcal · P {fmt(t.p)} · C {fmt(t.c)} · G {fmt(t.f)} · ~{s.prepMinutes} min</div>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => setPicked(s)}>Usar</Button>
                </div>
                <p className="mt-1 text-[11px] text-muted">{s.why}</p>
                <p className="mt-1 text-[11px] text-dim">{s.items.map((x) => `${x.name} (${x.quantity})`).join(" · ")}</p>
              </div>
            );
          })}
          <p className="text-[11px] text-dim">Las sugerencias son estimaciones generadas por IA, no consejo médico.</p>
        </div>
      )}
    </div>
  );
}

/* ───────────── Food search: local table, recents, online DB, barcode ───────────── */

type Picked = { food: FoodRef; amount: string; byUnit: boolean };

function FoodSearch({ day, mealType, onlineDb, recent, onDone }: { day: string; mealType: MealType; onlineDb: boolean; recent: RecentMeal[]; onDone: () => void }) {
  const sys = useSystem();
  const { run, pending } = useGameAction();
  const online = useGameAction();
  const [q, setQ] = useState("");
  const [onlineResults, setOnlineResults] = useState<{ q: string; foods: OnlineFood[] } | null>(null);
  const [scan, setScan] = useState(false);
  const [picked, setPicked] = useState<Picked[]>([]);
  const results = useMemo(() => (q.trim() ? searchFoods(q, 12) : []), [q]);

  const add = useCallback((food: FoodRef) => {
    setPicked((p) => [...p, food.unit && food.unitGrams ? { food, amount: "1", byUnit: true } : { food, amount: "100", byUnit: false }]);
  }, []);
  const onCode = useCallback((code: string) => {
    online.run(() => lookupBarcodeAction(code), { refresh: false, onSuccess: (f) => { if (f) { add(f); setScan(false); sys.push([{ type: "info", title: "Producto encontrado", body: f.brand ? `${f.name} · ${f.brand}` : f.name }]); } } });
  }, [online, add, sys]);

  const items: Item[] = picked.map(({ food, amount, byUnit }) => {
    const n = Number(amount) || 0;
    const g = byUnit && food.unitGrams ? n * food.unitGrams : n;
    return { name: food.brand ? `${food.name} (${food.brand})` : food.name, quantity: portionLabel(food, g).slice(0, 40), grams: Math.round(g), ...scaleFood(food, g) };
  });
  const searchOnline = () => online.run(() => searchOnlineFoodsAction(q), { refresh: false, onSuccess: (foods) => setOnlineResults({ q, foods: foods ?? [] }) });

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-dim" /><input className={cn(inputCls, "pl-9")} placeholder="Busca alimentos (pollo, arroz, plátano…)" value={q} onChange={(e) => setQ(e.target.value)} autoFocus /></div>
        {onlineDb && <Button variant={scan ? "primary" : "secondary"} onClick={() => setScan((s) => !s)} aria-label="Escanear código de barras"><ScanBarcode size={16} /></Button>}
      </div>

      {scan && <BarcodeScanner onCode={onCode} pending={online.pending} />}

      {!q.trim() && !scan && recent.length > 0 && (
        <div>
          <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-dim"><History size={11} /> Tus comidas frecuentes · un toque para registrar</div>
          <ul className="max-h-56 space-y-1 overflow-y-auto">
            {recent.map((m) => (
              <li key={m.id}>
                <button disabled={pending} onClick={() => run(() => copyMealAction({ id: m.id, day, mealType }), { onSuccess: onDone })} className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-white/[0.04]">
                  <span className="truncate">{m.name}{m.times > 1 && <span className="ml-1.5 text-[10px] text-dim">×{m.times}</span>}</span>
                  <span className="shrink-0 font-mono text-[10px] text-dim">{fmt(m.calories)} kcal · P{fmt(m.protein)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {q.trim() && (
        <ul className="max-h-64 space-y-1 overflow-y-auto">
          {results.map((f) => <FoodRow key={f.name} f={f} onAdd={add} />)}
          {onlineResults?.q === q && onlineResults.foods.map((f) => <FoodRow key={`${f.code}-${f.name}`} f={f} onAdd={add} />)}
          {onlineResults?.q === q && !onlineResults.foods.length && <li className="px-3 py-2 text-xs text-dim">No se han encontrado productos online con datos nutricionales.</li>}
          {results.length === 0 && onlineResults?.q !== q && <li className="px-3 py-2 text-xs text-dim">No está en la tabla integrada.{onlineDb ? " Prueba la base de datos online de abajo," : ""} o usa el escáner IA o la entrada manual.</li>}
          {onlineDb && onlineResults?.q !== q && q.trim().length >= 2 && (
            <li>
              <button onClick={searchOnline} disabled={online.pending} className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-line-strong px-3 py-2 text-xs text-muted hover:border-violet/40 hover:text-fg">
                {online.pending ? <Loader2 size={13} className="animate-spin" /> : <Globe size={13} />} Buscar alimentos envasados online (Open Food Facts)
              </button>
            </li>
          )}
        </ul>
      )}

      {picked.length > 0 && (
        <div className="space-y-2 border-t border-line pt-3">
          {picked.map((p, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 basis-full truncate text-sm sm:basis-0 sm:flex-1">{p.food.name}{p.food.brand && <span className="text-dim"> · {p.food.brand}</span>}</span>
              <div className="flex items-center gap-1">
                <div className="w-20 shrink-0"><input className={cn(inputCls, "py-1.5 text-center")} inputMode="decimal" value={p.amount} aria-label="Cantidad" onChange={(e) => setPicked((l) => l.map((x, j) => (j === i ? { ...x, amount: e.target.value.replace(/[^\d.]/g, "") } : x)))} /></div>
                {p.food.unit && p.food.unitGrams ? (
                  <button onClick={() => setPicked((l) => l.map((x, j) => (j === i ? { ...x, byUnit: !x.byUnit, amount: x.byUnit ? String(Math.round((Number(x.amount) || 0) * x.food.unitGrams!)) : String(r1((Number(x.amount) || 0) / x.food.unitGrams!)) } : x)))} className="min-w-14 rounded-md border border-line-strong px-2 py-1 text-xs text-muted hover:text-fg" title="Cambiar entre gramos y unidades">
                    {p.byUnit ? p.food.unit : "g"}
                  </button>
                ) : <span className="w-14 text-xs text-dim">g</span>}
              </div>
              <span className="ml-auto w-16 text-right font-mono text-xs">{items[i].calories} kcal</span>
              <button onClick={() => setPicked((l) => l.filter((_, j) => j !== i))} className="text-dim hover:text-danger" aria-label="Quitar"><X size={14} /></button>
            </div>
          ))}
          {picked.some((p) => p.food.origin === "off") && <p className="text-[11px] text-dim">Los valores online vienen de Open Food Facts (colaborativo). Compruébalos con la etiqueta.</p>}
          <SaveBar mode={{ kind: "add" }} day={day} mealType={mealType} source="food_db" name={picked.length === 1 ? picked[0].food.name : picked.map((p) => p.food.name.split(",")[0]).join(", ").slice(0, 80)} items={items} onDone={onDone} />
        </div>
      )}
    </div>
  );
}

function FoodRow({ f, onAdd }: { f: FoodRef; onAdd: (f: FoodRef) => void }) {
  return (
    <li>
      <button onClick={() => onAdd(f)} className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-white/[0.04]">
        <span className="min-w-0 truncate">{f.name}{f.brand && <span className="text-dim"> · {f.brand}</span>}{f.origin === "off" && <span className="ml-1.5 rounded bg-white/5 px-1 font-mono text-[9px] text-dim">OFF</span>}</span>
        <span className="shrink-0 font-mono text-[10px] text-dim">{f.kcal} kcal · P{f.protein} / 100 g</span>
      </button>
    </li>
  );
}

/* ───────────── Ingredient editor (manual entry, AI review, corrections) ───────────── */

type EditorMode = { kind: "add" } | { kind: "edit"; id: string };
/** Per-gram macros, remembered so changing grams rescales the item without rounding drift. */
type Row = Item & { per: Record<Macro, number> | null };
const withPer = (i: Item): Row => ({ ...i, per: i.grams && i.grams > 0 ? Object.fromEntries(MACROS.map((k) => [k, i[k] / i.grams!])) as Record<Macro, number> : null });

function ItemsEditor({ mode, day, mealType, source, initialName, initialItems, aiNotes, onDone, onBack, backLabel }: {
  mode: EditorMode; day: string; mealType: MealType; source: MealInput["source"]; initialName: string; initialItems: Item[]; aiNotes?: string; onDone: () => void; onBack?: () => void; backLabel?: string;
}) {
  const [name, setName] = useState(initialName);
  const [slot, setSlot] = useState<MealType>(mealType);
  const [rows, setRows] = useState<Row[]>(() => initialItems.map(withPer));
  const [scale, setScale] = useState(1);

  const setGrams = (i: number, v: string) => setRows((l) => l.map((x, j) => {
    if (j !== i) return x;
    const g = v === "" ? null : Number(v);
    // No per-gram basis yet (item saved without grams): just record the grams. The basis is captured
    // on blur, so typing "300" doesn't rescale through 3 g and 30 g on the way.
    if (g == null || !x.per) return { ...x, grams: g };
    return { ...x, grams: g, quantity: x.quantity && !/^\d+(\.\d+)?\s*g$/.test(x.quantity.trim()) ? x.quantity : `${g} g`, calories: Math.round(x.per.calories * g), protein: r1(x.per.protein * g), carbs: r1(x.per.carbs * g), fat: r1(x.per.fat * g), fiber: r1(x.per.fiber * g) };
  }));
  const setMacro = (i: number, k: Macro, v: string) => setRows((l) => l.map((x, j) => {
    if (j !== i) return x;
    const next = { ...x, [k]: v === "" ? 0 : Number(v) };
    return { ...next, per: next.grams && next.grams > 0 ? withPer(next).per : null };
  }));
  const setText = (i: number, k: "name" | "quantity", v: string) => setRows((l) => l.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  const scaled: Item[] = rows.map(({ per: _per, ...i }) => ({ ...i, calories: Math.round(i.calories * scale), protein: r1(i.protein * scale), carbs: r1(i.carbs * scale), fat: r1(i.fat * scale), fiber: r1(i.fiber * scale), grams: i.grams != null ? Math.round(i.grams * scale) : null }));

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <Field label="Nombre de la comida"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="p. ej. Bol de arroz con pollo" maxLength={80} /></Field>
        <Field label="Comida">
          <select className={inputCls} value={slot} onChange={(e) => setSlot(e.target.value as MealType)}>
            {MEAL_TYPES.map((m) => <option key={m} value={m}>{META[m].label}</option>)}
          </select>
        </Field>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-xs">
          <thead className="font-mono text-[9.5px] uppercase tracking-wider text-dim"><tr><th className="pb-1 text-left">Ingrediente</th><th>Porción</th><th>Gramos</th><th>kcal</th><th>P</th><th>C</th><th>G</th><th>Fibra</th><th /></tr></thead>
          <tbody>
            {rows.map((it, i) => (
              <tr key={i}>
                <td className="py-0.5 pr-1"><input className={cn(inputCls, "px-2 py-1.5 text-xs")} value={it.name} onChange={(e) => setText(i, "name", e.target.value)} placeholder="Alimento" maxLength={80} /></td>
                <td className="px-0.5"><input className={cn(inputCls, "w-24 px-2 py-1.5 text-xs")} value={it.quantity} onChange={(e) => setText(i, "quantity", e.target.value)} maxLength={40} /></td>
                <td className="px-0.5"><input className={cn(inputCls, "w-16 border-violet/30 px-1.5 py-1.5 text-center text-xs tabular-nums")} inputMode="decimal" value={it.grams == null ? "" : String(it.grams)} placeholder="g" title={it.per ? "Cambiar los gramos reescala los macros de este ingrediente" : "Gramos"} onChange={(e) => setGrams(i, e.target.value.replace(/[^\d.]/g, ""))} onBlur={() => setRows((l) => l.map((x, j) => (j === i && !x.per && x.grams && x.grams > 0 && MACROS.some((k) => x[k] > 0) ? withPer(x) : x)))} /></td>
                {MACROS.map((k) => (
                  <td key={k} className="px-0.5"><input className={cn(inputCls, "w-16 px-1.5 py-1.5 text-center text-xs tabular-nums")} inputMode="decimal" value={it[k] === 0 ? "" : String(it[k])} placeholder="0" onChange={(e) => setMacro(i, k, e.target.value.replace(/[^\d.]/g, ""))} /></td>
                ))}
                <td><button onClick={() => setRows((l) => l.filter((_, j) => j !== i))} className="p-1 text-dim hover:text-danger" aria-label="Quitar"><X size={13} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-dim">Consejo: cambia los <span className="text-violet-soft">Gramos</span> para corregir una porción. Las calorías y macros de ese ingrediente se actualizan en proporción.</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button size="sm" variant="ghost" onClick={() => setRows((l) => [...l, { ...emptyItem(), per: null }])}><Plus size={13} /> Añadir ingrediente</Button>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">Comida entera
          {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => <button key={s} onClick={() => setScale(s)} className={cn("rounded-md border px-2 py-0.5 font-mono", scale === s ? "border-violet/60 bg-violet/15 text-fg" : "border-line-strong")}>{s}×</button>)}
        </div>
      </div>
      <SaveBar mode={mode} day={day} mealType={slot} source={source} name={name} items={scaled.filter((i) => i.name.trim())} aiNotes={aiNotes} onDone={onDone} onBack={onBack} backLabel={backLabel} />
    </div>
  );
}

function SaveBar({ mode, day, mealType, source, name, items, aiNotes, onDone, onBack, backLabel }: {
  mode: EditorMode; day: string; mealType: MealType; source: MealInput["source"]; name: string; items: Item[]; aiNotes?: string; onDone: () => void; onBack?: () => void; backLabel?: string;
}) {
  const { run, pending } = useGameAction();
  const t = items.reduce((a, i) => ({ k: a.k + i.calories, p: a.p + i.protein, c: a.c + i.carbs, f: a.f + i.fat }), { k: 0, p: 0, c: 0, f: 0 });
  const save = () => run(
    () => mode.kind === "edit"
      ? updateMealAction({ id: mode.id, mealType, name: name.trim(), items })
      : addMealAction({ day, mealType, name: name.trim(), source, items, aiNotes: aiNotes ?? null }),
    { onSuccess: onDone },
  );
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-black/25 px-4 py-3">
      <div className="font-mono text-xs"><span className="font-display text-lg font-bold text-fg">{fmt(t.k)}</span> kcal · P {fmt(t.p, 1)} g · C {fmt(t.c, 1)} g · G {fmt(t.f, 1)} g</div>
      <div className="flex gap-2">
        {onBack && <Button variant="ghost" size="sm" onClick={onBack}>{backLabel ?? "Volver"}</Button>}
        <Button size="sm" disabled={pending || !items.length || !name.trim()} onClick={save}>
          {pending && <Loader2 size={13} className="animate-spin" />} {mode.kind === "edit" ? "Guardar cambios" : "Guardar comida"}
        </Button>
      </div>
    </div>
  );
}
