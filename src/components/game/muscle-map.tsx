"use client";

import { useState } from "react";
import type { MuscleKey } from "@/lib/game/constants";
import { MUSCLE_LABEL } from "@/lib/game/constants";
import { cn } from "@/lib/utils/cn";

type Region = { muscle: MuscleKey; d: string };

/** Left-half paths (viewer's left). The right half is mirrored. ViewBox 200×410. */
const FRONT: Region[] = [
  { muscle: "shoulders", d: "M58,76 Q64,66 80,69 L80,86 Q70,92 60,101 Q53,89 58,76 Z" },
  { muscle: "chest", d: "M83,73 L98.5,76 L98.5,114 Q86,121 73,113 Q65,105 64,97 L81,87 Z" },
  { muscle: "biceps", d: "M56,104 Q63,99 69,105 L67,141 Q61,147 54,141 Q51,121 56,104 Z" },
  { muscle: "forearms", d: "M53,148 Q60,145 66,148 L62,200 Q56,205 49,200 Q47,172 53,148 Z" },
  { muscle: "abs", d: "M86,121 L98.5,121 L98.5,201 L88,201 Q82,170 84,140 Z" },
  { muscle: "abs", d: "M73,117 L83,123 Q79,160 85,200 L77,196 Q70,160 73,117 Z" },
  { muscle: "quads", d: "M74,214 L98,217 L96,252 Q94,290 90,301 L78,301 Q69,270 70,241 Z" },
  { muscle: "calves", d: "M76,313 L92,313 Q95,342 90,381 L82,385 Q73,350 76,313 Z" },
];

const BACK: Region[] = [
  { muscle: "back", d: "M84,66 L98.5,61 L98.5,101 Q88,105 78,93 L70,77 Z" },
  { muscle: "back", d: "M70,97 Q80,101 98.5,105 L98.5,170 Q88,168 78,151 Q69,127 70,97 Z" },
  { muscle: "back", d: "M80,173 L98.5,173 L98.5,201 L84,201 Z" },
  { muscle: "shoulders", d: "M58,77 Q64,68 76,72 L74,90 Q66,96 59,101 Q53,89 58,77 Z" },
  { muscle: "triceps", d: "M56,104 Q63,99 69,105 L67,142 Q61,148 55,142 Q51,122 56,104 Z" },
  { muscle: "forearms", d: "M53,149 Q60,146 66,149 L62,200 Q56,205 49,200 Q47,172 53,149 Z" },
  { muscle: "glutes", d: "M76,205 L98.5,207 L98.5,246 Q86,253 76,245 Q69,226 76,205 Z" },
  { muscle: "hamstrings", d: "M74,251 Q86,257 98,253 L96,301 L80,303 Q71,280 74,251 Z" },
  { muscle: "calves", d: "M76,311 Q86,306 94,312 Q97,341 90,371 L82,373 Q71,346 76,311 Z" },
];

function Silhouette() {
  // Non-interactive base: head, neck, hands, knees, feet, torso outline.
  return (
    <g fill="#14141d" stroke="rgba(255,255,255,0.06)" strokeWidth="0.8">
      <ellipse cx="100" cy="36" rx="16" ry="20" />
      <path d="M92,54 L108,54 L110,66 L90,66 Z" />
      <path d="M58,72 Q100,58 142,72 L146,100 L138,210 Q100,218 62,210 L54,100 Z" fill="#0f0f17" />
      <path d="M70,212 L130,212 L128,305 L104,305 L100,240 L96,305 L72,305 Z" fill="#0f0f17" />
      <path d="M72,305 L96,305 L94,395 L78,395 Z M104,305 L128,305 L122,395 L106,395 Z" fill="#0f0f17" />
      <ellipse cx="54" cy="212" rx="6" ry="10" /><ellipse cx="146" cy="212" rx="6" ry="10" />
      <path d="M76,393 L94,393 L96,404 L70,404 Z M106,393 L124,393 L130,404 L104,404 Z" />
    </g>
  );
}

/** `display` replaces the "Nv. N" label (e.g. "6 series"); `muted` renders the region as inactive. */
export type MuscleDatum = { muscle: MuscleKey; level: number; stale?: boolean; display?: string; muted?: boolean };

function fillFor(level: number, stale?: boolean, muted?: boolean) {
  if (muted) return "rgba(255,255,255,0.035)";
  const t = Math.min(1, (level - 1) / 19);
  const alpha = 0.18 + t * 0.72;
  return stale ? `rgba(96,165,250,${0.12 + t * 0.3})` : `rgba(139,92,246,${alpha})`;
}

export function MuscleMap({
  data,
  selected,
  onSelect,
  className,
  showLabels = true,
}: {
  data: MuscleDatum[];
  selected?: MuscleKey | null;
  onSelect?: (m: MuscleKey) => void;
  className?: string;
  showLabels?: boolean;
}) {
  const [hover, setHover] = useState<MuscleKey | null>(null);
  const byMuscle = new Map(data.map((d) => [d.muscle, d]));
  const active = hover ?? selected ?? null;

  const renderRegions = (regions: Region[], side: "front" | "back") =>
    [false, true].map((mirror) => (
      <g key={`${side}-${mirror}`} transform={mirror ? "translate(200,0) scale(-1,1)" : undefined}>
        {regions.map((r, i) => {
          const d = byMuscle.get(r.muscle);
          const isActive = active === r.muscle;
          return (
            <path
              key={i}
              d={r.d}
              fill={fillFor(d?.level ?? 1, d?.stale, d?.muted)}
              stroke={isActive ? "#22d3ee" : "rgba(196,181,253,0.35)"}
              strokeWidth={isActive ? 1.6 : 0.7}
              className={cn("transition-[fill,stroke] duration-300", onSelect && "cursor-pointer")}
              style={isActive ? { filter: "drop-shadow(0 0 6px rgba(34,211,238,0.7))" } : undefined}
              onMouseEnter={() => setHover(r.muscle)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onSelect?.(r.muscle)}
            >
              <title>{`${MUSCLE_LABEL[r.muscle]} · ${d?.display ?? `Nv. ${d?.level ?? 1}`}`}</title>
            </path>
          );
        })}
      </g>
    ));

  return (
    <div className={cn("relative", className)}>
      <div className="grid grid-cols-2 gap-2">
        {(["front", "back"] as const).map((side) => (
          <div key={side} className="relative">
            <svg viewBox="0 0 200 410" className="mx-auto h-auto w-full max-w-[220px]" role="img" aria-label={`Mapa muscular ${side === "front" ? "frontal" : "posterior"}`}>
              <Silhouette />
              {renderRegions(side === "front" ? FRONT : BACK, side)}
            </svg>
            {showLabels && <div className="mt-1 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-dim">{side === "front" ? "frente" : "espalda"}</div>}
          </div>
        ))}
      </div>
      {showLabels && (
        <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 rounded-full border border-line-strong bg-void/80 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-muted backdrop-blur">
          {active ? `${MUSCLE_LABEL[active]} · ${byMuscle.get(active)?.display ?? `Nv. ${byMuscle.get(active)?.level ?? 1}`}` : "Toca un músculo"}
        </div>
      )}
    </div>
  );
}
