/**
 * Pure, client-safe training math: progression targets, plate loading, rep-max estimates and
 * weekly volume guidance. Deterministic rules, not AI, and labelled as such in the UI.
 */

export type SetPerf = { weightKg: number; reps: number };

export type Suggestion = {
  weightKg: number;
  reps: number;
  kind: "add_weight" | "add_reps" | "consolidate" | "beat_reps";
  reason: string;
};

/** Smallest sensible load jump by equipment (total load, kg). */
export function loadIncrement(equipment: string): number {
  switch (equipment) {
    case "barbell": return 2.5;
    case "dumbbell": return 2;
    case "kettlebell": return 4;
    case "machine":
    case "cable": return 2.5;
    default: return 2.5;
  }
}

const round = (n: number, step = 0.25) => Math.round(n / step) * step;

/**
 * Double progression: stay at a weight until every working set reaches the top of the rep range,
 * then add the smallest load jump and restart at the bottom of the range.
 * Bodyweight work (weight 0) simply aims for one more rep than the best previous set.
 */
export function suggestNext(prev: SetPerf[], repsMin: number, repsMax: number, equipment: string): Suggestion | null {
  const sets = prev.filter((s) => s.reps > 0);
  if (!sets.length) return null;
  const lo = Math.max(1, Math.min(repsMin, repsMax));
  const hi = Math.max(lo, repsMax);
  const top = Math.max(...sets.map((s) => s.weightKg));

  if (top <= 0) {
    const best = Math.max(...sets.map((s) => s.reps));
    return { weightKg: 0, reps: best + 1, kind: "beat_reps", reason: `Tu mejor serie la última vez fue de ${best} reps. Intenta ${best + 1}.` };
  }

  const atTop = sets.filter((s) => s.weightKg === top);
  const minReps = Math.min(...atTop.map((s) => s.reps));
  if (minReps >= hi) {
    const next = round(top + loadIncrement(equipment));
    return { weightKg: next, reps: lo, kind: "add_weight", reason: `Hiciste ${hi}+ reps en todas las series con ${top} kg. Sube peso y vuelve a empezar en ${lo} reps.` };
  }
  if (minReps < lo) {
    return { weightKg: top, reps: lo, kind: "consolidate", reason: `Algunas series con ${top} kg se quedaron por debajo de ${lo} reps. Mantén el peso y llega primero a ${lo} en todas.` };
  }
  const reps = Math.min(hi, minReps + 1);
  return { weightKg: top, reps, kind: "add_reps", reason: `Mismo peso, una rep más por serie. Cuando llegues a ${hi} reps en todas, subirás.` };
}

export const DEFAULT_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25] as const;

/** Plates needed on each side of the bar for a target total. */
export function platesPerSide(totalKg: number, barKg = 20, plates: readonly number[] = DEFAULT_PLATES): { perSide: number[]; loadedKg: number; remainderKg: number } {
  if (!(totalKg > barKg)) return { perSide: [], loadedKg: barKg, remainderKg: 0 };
  let side = (totalKg - barKg) / 2;
  const perSide: number[] = [];
  for (const p of [...plates].sort((a, b) => b - a)) {
    while (side + 1e-9 >= p) { perSide.push(p); side -= p; }
  }
  const loaded = barKg + perSide.reduce((a, b) => a + b, 0) * 2;
  return { perSide, loadedKg: round(loaded, 0.05), remainderKg: round(totalKg - loaded, 0.05) };
}

/** Inverse Epley: estimated weight for N reps given an estimated 1RM. */
export function estimateRepMax(e1rm: number, reps: number): number {
  if (e1rm <= 0 || reps <= 0) return 0;
  if (reps === 1) return e1rm;
  return e1rm / (1 + reps / 30);
}

/** Weekly hard sets per muscle. 10–20 is a common evidence-based starting range, not a rule. */
export function weeklyVolumeStatus(sets: number): { label: "Nada" | "Bajo" | "Productivo" | "Alto"; color: string } {
  if (sets <= 0) return { label: "Nada", color: "#5b5b6b" };
  if (sets < 10) return { label: "Bajo", color: "#fbbf24" };
  if (sets <= 20) return { label: "Productivo", color: "#34d399" };
  return { label: "Alto", color: "#f472b6" };
}

/** Rough session length: ~40 s per working set plus the planned rest between sets. */
export function estimateMinutes(items: { sets: number; restSec: number }[]): number {
  const sec = items.reduce((a, i) => a + i.sets * 40 + Math.max(0, i.sets - 1) * i.restSec + 60, 0);
  return Math.round(sec / 60);
}
