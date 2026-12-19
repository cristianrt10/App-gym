"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { MUSCLES, MUSCLE_LABEL, EQUIPMENT, type Equipment } from "@/lib/game/constants";
import { inputCls, Pill } from "@/components/ui";
import { cn } from "@/lib/utils/cn";

type Ex = { slug: string; name: string; category: string; primary: string[]; secondary: string[]; equipment: string; difficulty: string; custom: boolean };
const DIFF_COLOR: Record<string, string> = { beginner: "#34d399", intermediate: "#60a5fa", advanced: "#f472b6" };

export function LibraryBrowser({ exercises, onPick, compact }: { exercises: Ex[]; onPick?: (slug: string) => void; compact?: boolean }) {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<string>("all");
  const [cat, setCat] = useState<string>("all");
  const [equip, setEquip] = useState<string>("all");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return exercises.filter((e) =>
      (!s || e.name.toLowerCase().includes(s)) &&
      (muscle === "all" || e.primary.includes(muscle) || e.secondary.includes(muscle)) &&
      (cat === "all" || e.category === cat) &&
      (equip === "all" || e.equipment === equip));
  }, [exercises, q, muscle, cat, equip]);

  const grouped = useMemo(() => {
    if (muscle !== "all") return [[MUSCLE_LABEL[muscle as keyof typeof MUSCLE_LABEL] ?? muscle, filtered] as const];
    const groups = new Map<string, Ex[]>();
    for (const e of filtered) {
      const key = e.category !== "strength" ? (e.category === "cardio" ? "Cardio" : "Mobility") : MUSCLE_LABEL[e.primary[0] as keyof typeof MUSCLE_LABEL] ?? "Other";
      groups.set(key, [...(groups.get(key) ?? []), e]);
    }
    return [...groups.entries()];
  }, [filtered, muscle]);

  return (
    <div>
      <div className="mb-4 space-y-3">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" />
          <input className={cn(inputCls, "pl-10")} placeholder="Search exercises…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <Chip active={muscle === "all"} onClick={() => setMuscle("all")}>All muscles</Chip>
          {MUSCLES.map((m) => <Chip key={m} active={muscle === m} onClick={() => setMuscle(m)}>{MUSCLE_LABEL[m]}</Chip>)}
        </div>
        <div className="flex flex-wrap gap-2">
          <select className={cn(inputCls, "w-auto py-1.5 text-xs")} value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="all">All categories</option><option value="strength">Strength</option><option value="cardio">Cardio</option><option value="mobility">Mobility</option>
          </select>
          <select className={cn(inputCls, "w-auto py-1.5 text-xs")} value={equip} onChange={(e) => setEquip(e.target.value)}>
            <option value="all">All equipment</option>
            {Object.entries(EQUIPMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <span className="self-center font-mono text-[11px] text-dim">{filtered.length} results</span>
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
                      {e.custom && <Pill color="#22d3ee">Custom</Pill>}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {e.primary.map((m) => <Pill key={m} color="#a78bfa">{MUSCLE_LABEL[m as keyof typeof MUSCLE_LABEL]}</Pill>)}
                      <Pill>{EQUIPMENT[e.equipment as Equipment] ?? e.equipment}</Pill>
                      <Pill color={DIFF_COLOR[e.difficulty]}>{e.difficulty}</Pill>
                    </div>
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
        {filtered.length === 0 && <p className="py-10 text-center text-sm text-muted">No exercises match these filters.</p>}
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
