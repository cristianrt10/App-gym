/**
 * Pure progression math — shared by server and client. No I/O here.
 */

/**
 * XP required to go from `level` to `level + 1` (hunter level).
 * Exponent tuned (1.25 → 1.15) so that, for a hunter training ~4 days a week and clearing most
 * missions, the level requirement of each rank lands close to its workout requirement instead of
 * becoming a multi-year grind at A rank and above. See `balance.test.ts`.
 */
export const HUNTER_CURVE_EXPONENT = 1.15;
export function hunterXpToNext(level: number): number {
  return Math.round(100 * Math.pow(level, HUNTER_CURVE_EXPONENT));
}

/** XP required to go from `level` to `level + 1` (attributes and muscles). */
export function statXpToNext(level: number): number {
  return Math.round(40 * Math.pow(level, 1.2));
}

export type LevelInfo = {
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  progress: number; // 0..1
  totalXp: number;
};

function levelFrom(totalXp: number, curve: (l: number) => number, cap: number): LevelInfo {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  while (level < cap && remaining >= curve(level)) {
    remaining -= curve(level);
    level++;
  }
  const xpForNext = curve(level);
  return {
    level,
    xpIntoLevel: remaining,
    xpForNext,
    progress: level >= cap ? 1 : remaining / xpForNext,
    totalXp: Math.max(0, Math.floor(totalXp)),
  };
}

export const HUNTER_LEVEL_CAP = 150;
export const STAT_LEVEL_CAP = 100;

export function hunterLevel(totalXp: number): LevelInfo {
  return levelFrom(totalXp, hunterXpToNext, HUNTER_LEVEL_CAP);
}

export function statLevel(xp: number): LevelInfo {
  return levelFrom(xp, statXpToNext, STAT_LEVEL_CAP);
}

/** Cumulative XP needed to reach `level` from zero. */
export function totalXpForHunterLevel(level: number): number {
  let sum = 0;
  for (let l = 1; l < level; l++) sum += hunterXpToNext(l);
  return sum;
}

/* ───────────────────────── Ranks ───────────────────────── */

export const RANKS = ["E", "D", "C", "B", "A", "S", "SS", "NATIONAL"] as const;
export type Rank = (typeof RANKS)[number];

export type RankRequirement = {
  level: number;
  workouts: number;
  longestStreak: number;
  minAttributeLevel: number;
};

export type RankDef = {
  rank: Rank;
  title: string;
  label: string;
  color: string;
  glow: string;
  requirement: RankRequirement;
  reward: string;
};

export const RANK_DEFS: RankDef[] = [
  {
    rank: "E",
    title: "Cazador de rango E",
    label: "E",
    color: "#9ca3af",
    glow: "rgba(156,163,175,0.35)",
    requirement: { level: 1, workouts: 0, longestStreak: 0, minAttributeLevel: 1 },
    reward: "SISTEMA activado",
  },
  {
    rank: "D",
    title: "Cazador de rango D",
    label: "D",
    color: "#60a5fa",
    glow: "rgba(96,165,250,0.4)",
    requirement: { level: 8, workouts: 10, longestStreak: 5, minAttributeLevel: 2 },
    reward: "Marco de rango azul y desafíos semanales de fuerza",
  },
  {
    rank: "C",
    title: "Cazador de rango C",
    label: "C",
    color: "#34d399",
    glow: "rgba(52,211,153,0.4)",
    requirement: { level: 16, workouts: 30, longestStreak: 10, minAttributeLevel: 4 },
    reward: "Marco de rango esmeralda y misiones especiales",
  },
  {
    rank: "B",
    title: "Cazador de rango B",
    label: "B",
    color: "#a78bfa",
    glow: "rgba(167,139,250,0.45)",
    requirement: { level: 26, workouts: 70, longestStreak: 21, minAttributeLevel: 7 },
    reward: "Marco de rango violeta y aura de perfil",
  },
  {
    rank: "A",
    title: "Cazador de rango A",
    label: "A",
    color: "#f472b6",
    glow: "rgba(244,114,182,0.45)",
    requirement: { level: 38, workouts: 130, longestStreak: 30, minAttributeLevel: 10 },
    reward: "Marco de rango carmesí y desafíos de élite",
  },
  {
    rank: "S",
    title: "Cazador de rango S",
    label: "S",
    color: "#fbbf24",
    glow: "rgba(251,191,36,0.5)",
    requirement: { level: 52, workouts: 220, longestStreak: 45, minAttributeLevel: 14 },
    reward: "Marco de rango dorado e insignia animada",
  },
  {
    rank: "SS",
    title: "Cazador de rango SS",
    label: "SS",
    color: "#f97316",
    glow: "rgba(249,115,22,0.55)",
    requirement: { level: 68, workouts: 340, longestStreak: 60, minAttributeLevel: 18 },
    reward: "Marco Infierno y título legendario",
  },
  {
    rank: "NATIONAL",
    title: "Cazador de nivel nacional",
    label: "NAC",
    color: "#e0e7ff",
    glow: "rgba(129,140,248,0.7)",
    requirement: { level: 85, workouts: 500, longestStreak: 90, minAttributeLevel: 22 },
    reward: "Marco de Monarca: el mayor honor del SISTEMA",
  },
];

export function rankDef(rank: string): RankDef {
  return RANK_DEFS.find((r) => r.rank === rank) ?? RANK_DEFS[0];
}

export type RankInputs = {
  level: number;
  workouts: number;
  longestStreak: number;
  minAttributeLevel: number;
};

export function meetsRequirement(input: RankInputs, req: RankRequirement): boolean {
  return (
    input.level >= req.level &&
    input.workouts >= req.workouts &&
    input.longestStreak >= req.longestStreak &&
    input.minAttributeLevel >= req.minAttributeLevel
  );
}

/** Highest rank whose requirements are all met. Ranks are sequential. */
export function computeRank(input: RankInputs): Rank {
  let current: Rank = "E";
  for (const def of RANK_DEFS) {
    if (meetsRequirement(input, def.requirement)) current = def.rank;
    else break;
  }
  return current;
}

export function nextRank(rank: Rank): RankDef | null {
  const i = RANKS.indexOf(rank);
  return i >= 0 && i < RANKS.length - 1 ? RANK_DEFS[i + 1] : null;
}

/** Epley estimated one-rep max. Reps above 12 are clamped — estimates get unreliable. */
export function estimateOneRepMax(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  const r = Math.min(reps, 12);
  return r === 1 ? weightKg : weightKg * (1 + r / 30);
}
