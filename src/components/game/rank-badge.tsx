import { rankDef } from "@/lib/game/levels";
import { cn } from "@/lib/utils/cn";

/** Hexagonal rank emblem. Each rank has its own colour and glow. */
export function RankBadge({ rank, size = 56, className, locked }: { rank: string; size?: number; className?: string; locked?: boolean }) {
  const def = rankDef(rank);
  const color = locked ? "#3f3f4a" : def.color;
  const id = `rk-${def.rank}-${size}${locked ? "-l" : ""}`;
  const label = def.label;
  return (
    <div className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }}>
      {!locked && <div className="absolute inset-0 rounded-full blur-xl animate-pulse-glow" style={{ background: def.glow }} />}
      <svg viewBox="0 0 100 100" width={size} height={size} className="relative">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.95" />
            <stop offset="100%" stopColor={color} stopOpacity="0.35" />
          </linearGradient>
        </defs>
        <polygon points="50,3 93,27 93,73 50,97 7,73 7,27" fill="#0b0b12" stroke={`url(#${id})`} strokeWidth="4" />
        <polygon points="50,14 83,33 83,67 50,86 17,67 17,33" fill="none" stroke={color} strokeOpacity="0.25" strokeWidth="1.5" />
        <text
          x="50"
          y="52"
          textAnchor="middle"
          dominantBaseline="middle"
          fill={color}
          style={{ fontFamily: "var(--font-chakra)", fontWeight: 700, fontSize: label.length > 1 ? 30 : 40 }}
        >
          {label}
        </text>
      </svg>
    </div>
  );
}
