import { rankDef } from "@/lib/game/levels";
import { cn } from "@/lib/utils/cn";

const TIER: Record<string, number> = { E: 0, D: 1, C: 2, B: 3, A: 4, S: 5, SS: 6, NATIONAL: 7 };

/**
 * Hexagonal rank emblem. Each rank has its own colour and glow, and higher ranks gain
 * extra ornament: inner circuitry (C+), an orbiting dashed ring (S+, the "animated badge" reward) and crown spikes (S+).
 */
export function RankBadge({ rank, size = 56, className, locked }: { rank: string; size?: number; className?: string; locked?: boolean }) {
  const def = rankDef(rank);
  const tier = locked ? 0 : TIER[def.rank] ?? 0;
  const color = locked ? "#3f3f4a" : def.color;
  const id = `rk-${def.rank}-${size}${locked ? "-l" : ""}`;
  const label = def.label;
  const big = size >= 56;
  return (
    <div className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }}>
      {!locked && <div className="absolute inset-[8%] rounded-full blur-xl animate-pulse-glow" style={{ background: def.glow }} />}

      {/* Orbiting ring for A-rank and above */}
      {tier >= 5 && big && (
        <svg viewBox="0 0 100 100" width={size} height={size} className="absolute inset-0 animate-spin-slow" aria-hidden>
          <circle cx="50" cy="50" r="48" fill="none" stroke={color} strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="2 5" />
        </svg>
      )}
      {tier >= 6 && big && (
        <svg viewBox="0 0 100 100" width={size} height={size} className="absolute inset-0 animate-spin-rev" aria-hidden>
          <circle cx="50" cy="50" r="45" fill="none" stroke={color} strokeOpacity="0.3" strokeWidth="0.6" strokeDasharray="14 8 2 8" />
        </svg>
      )}

      <svg viewBox="0 0 100 100" width={size} height={size} className="relative" role="img" aria-label={`Rango ${def.label}`}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.95" />
            <stop offset="100%" stopColor={color} stopOpacity="0.35" />
          </linearGradient>
          <radialGradient id={`${id}-core`} cx="50%" cy="35%" r="70%">
            <stop offset="0%" stopColor={color} stopOpacity={locked ? 0 : 0.18} />
            <stop offset="100%" stopColor="#0b0b12" stopOpacity="1" />
          </radialGradient>
        </defs>

        {/* Crown spikes for S-rank and above */}
        {tier >= 5 && (
          <g fill={color} fillOpacity="0.85">
            <polygon points="50,0 54,8 46,8" />
            <polygon points="92,22 90,31 84,26" />
            <polygon points="8,22 16,26 10,31" />
            {tier >= 7 && (
              <>
                <polygon points="50,100 46,92 54,92" />
                <polygon points="92,78 84,74 90,69" />
                <polygon points="8,78 10,69 16,74" />
              </>
            )}
          </g>
        )}

        <polygon points="50,6 90,29 90,71 50,94 10,71 10,29" fill={`url(#${id}-core)`} stroke={`url(#${id})`} strokeWidth="3.5" strokeLinejoin="round" />
        <polygon points="50,16 81,34 81,66 50,84 19,66 19,34" fill="none" stroke={color} strokeOpacity="0.25" strokeWidth="1.2" />

        {/* Circuit ticks for C-rank and above */}
        {tier >= 2 && (
          <g stroke={color} strokeOpacity="0.55" strokeWidth="1.4" strokeLinecap="round">
            <line x1="50" y1="16" x2="50" y2="22" />
            <line x1="50" y1="78" x2="50" y2="84" />
            {tier >= 3 && (
              <>
                <line x1="19" y1="50" x2="25" y2="50" />
                <line x1="75" y1="50" x2="81" y2="50" />
              </>
            )}
          </g>
        )}

        <text
          x="50"
          y="52"
          textAnchor="middle"
          dominantBaseline="middle"
          fill={color}
          style={{
            fontFamily: "var(--font-chakra)",
            fontWeight: 700,
            fontSize: label.length > 2 ? 22 : label.length > 1 ? 30 : 40,
            filter: locked ? undefined : `drop-shadow(0 0 4px ${def.glow})`,
          }}
        >
          {label}
        </text>
      </svg>
    </div>
  );
}
