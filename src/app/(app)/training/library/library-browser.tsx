"use client";
import { DIFFICULTY_LABEL } from "@/lib/game/constants";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search, Trophy, Video } from "lucide-react";
import { MUSCLES, MUSCLE_LABEL, EQUIPMENT, type Equipment } from "@/lib/game/constants";
import { inputCls, Pill } from "@/components/ui";
import { cn } from "@/lib/utils/cn";

type Ex = { slug: string; name: string; category: string; primary: string[]; secondary: string[]; equipment: string; difficulty: string; custom: boolean; hasVideo?: boolean; best?: string | null };
const DIFF_COLOR: Record<string, string> = { beginner: "#34d399", intermediate: "#60a5fa", advanced: "#f472b6" };

export function LibraryBrowser({ exercises, onPick, compact }: { exercises: Ex[]; onPick?: (slug: string) => void; compact?: boolean }) {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<string>("all");
  const [cat, setCat] = useState<string>("all");
  const [equip, setEquip] = useState<string>("all");
  const [diff, setDiff] = useState<string>("all");
  const [videoOnly, setVideoOnly] = useState(false);
  const showsVideo = exercises.some((e) => e.hasVideo !== undefined);

  const filtered = useMemo(() => {
    const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const terms = norm(q.trim()).split(/\s+/).filter(Boolean);
    const haystack = (e: Ex) => [e.name, e.equipment, EQUIPMENT[e.equipment as Equipment] ?? "", ...[...e.primary, ...e.secondary].map((m) => MUSCLE_LABEL[m as keyof typeof MUSCLE_LABEL] ?? m)].map(norm).join(" ");
    return exercises.filter((e) =>
      (!terms.length || terms.every((t) => haystack(e).includes(t))) &&
      (diff === "all" || e.difficulty === diff) &&
      (!videoOnly || !!e.hasVideo) &&
      (muscle === "all" || e.primary.includes(muscle) || e.secondary.includes(muscle)) &&
      (cat === "all" || e.category === cat) &&
      (equip === "all" || e.equipment === equip));
  }, [exercises, q, muscle, cat, equip, diff, videoOnly]);

  const grouped = useMemo(() => {
    if (muscle !== "all") return [[MUSCLE_LABEL[muscle as keyof typeof MUSCLE_LABEL] ?? muscle, filtered] as const];
    const groups = new Map<string, Ex[]>();
    for (const e of filtered) {
      const key = e.category !== "strength" ? (e.category === "cardio" ? "Cardio" : "Movilidad") : MUSCLE_LABEL[e.primary[0] as keyof typeof MUSCLE_LABEL] ?? "Otros";
      groups.set(key, [...(groups.get(key) ?? []), e]);
    }
    return [...groups.entries()];
  }, [filtered, muscle]);

  return (
    <div>
      <div className="mb-4 space-y-3">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" />
          <input className={cn(inputCls, "pl-10")} placeholder="Busca por nombre, músculo o material…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <Chip active={muscle === "all"} onClick={() => setMuscle("all")}>Todos los músculos</Chip>
          {MUSCLES.map((m) => <Chip key={m} active={muscle === m} onClick={() => setMuscle(m)}>{MUSCLE_LABEL[m]}</Chip>)}
        </div>
        <div className="flex flex-wrap gap-2">
          <select className={cn(inputCls, "w-auto py-1.5 text-xs")} value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="all">Todas las categorías</option><option value="strength">Fuerza</option><option value="cardio">Cardio</option><option value="mobility">Movilidad</option>
          </select>
          <select className={cn(inputCls, "w-auto py-1.5 text-xs")} value={equip} onChange={(e) => setEquip(e.target.value)}>
            <option value="all">Todo el material</option>
            {Object.entries(EQUIPMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select className={cn(inputCls, "w-auto py-1.5 text-xs")} value={diff} onChange={(e) => setDiff(e.target.value)}>
            <option value="all">Cualquier dificultad</option><option value="beginner">Principiante</option><option value="intermediate">Intermedio</option><option value="advanced">Avanzado</option>
          </select>
          {showsVideo && (
            <button type="button" onClick={() => setVideoOnly((v) => !v)} className={cn("flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs transition", videoOnly ? "border-violet/50 bg-violet/15 text-fg" : "border-line-strong text-muted hover:text-fg")} aria-pressed={videoOnly}>
              <Video size={12} /> Con vídeo
            </button>
          )}
          {(q || muscle !== "all" || cat !== "all" || equip !== "all" || diff !== "all" || videoOnly) && (
            <button type="button" onClick={() => { setQ(""); setMuscle("all"); setCat("all"); setEquip("all"); setDiff("all"); setVideoOnly(false); }} className="self-center font-mono text-[11px] text-violet-soft hover:underline">Quitar filtros</button>
          )}
          <span className="self-center font-mono text-[11px] text-dim">{filtered.length} resultados</span>
        </div>
      </div>

      <div className="space-y-6">
        {grouped.map(([group, list]) => (
          <section key={group}>
            <div className="label-mono mb-2">{group}</div>
            <div className={cn("grid gap-2", compact ? "grid-cols-1" : "sm:grid-cols-2 lg:grid-cols-3")}>
              {list.map((e) => {
                const inner = (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-medium leading-snug">{e.name}</div>
                      <div className="flex shrink-0 items-center gap-1">
                        {e.hasVideo && <Video size={13} className="text-violet-soft" aria-label="Tiene vídeo" />}
                        {e.custom && <Pill color="#22d3ee">Propio</Pill>}
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {e.primary.map((m) => <Pill key={m} color="#a78bfa">{MUSCLE_LABEL[m as keyof typeof MUSCLE_LABEL]}</Pill>)}
                      <Pill>{EQUIPMENT[e.equipment as Equipment] ?? e.equipment}</Pill>
                      <Pill color={DIFF_COLOR[e.difficulty]}>{DIFFICULTY_LABEL[e.difficulty] ?? e.difficulty}</Pill>
                    </div>
                    {e.best && <div className="mt-2 flex items-center gap-1 font-mono text-[10px] text-dim"><Trophy size={10} className="text-gold" /> Mejor: {e.best}</div>}
                  </>
                );
                const cls = "block rounded-xl border border-line bg-surface/60 p-3.5 text-left transition hover:border-violet/40 hover:bg-surface-2";
                return onPick ? (
                  <button key={e.slug} type="button" onClick={() => onPick(e.slug)} className={cls}>{inner}</button>
                ) : (
                  <Link key={e.slug} href={`/training/library/${e.slug}`} className={cls}>{inner}</Link>
                );
              })}
            </div>
          </section>
        ))}
        {filtered.length === 0 && <p className="py-10 text-center text-sm text-muted">Ningún ejercicio coincide con estos filtros.</p>}
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cn("shrink-0 rounded-full border px-3 py-1 text-xs transition", active ? "border-violet/50 bg-violet/15 text-fg" : "border-line-strong text-muted hover:text-fg")}>
      {children}
    </button>
  );
}
