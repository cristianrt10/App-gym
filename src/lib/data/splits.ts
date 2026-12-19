/** Predefined training splits. Each day lists exercise slugs with default prescriptions. */
export type SplitDay = {
  name: string;
  exercises: { slug: string; sets: number; repsMin: number; repsMax: number; restSec: number }[];
};
export type SplitTemplate = { key: string; name: string; description: string; daysPerWeek: string; days: SplitDay[] };

const e = (slug: string, sets: number, repsMin: number, repsMax: number, restSec = 90) => ({ slug, sets, repsMin, repsMax, restSec });

export const SPLITS: SplitTemplate[] = [
  {
    key: "ppl", name: "Empuje / Tirón / Pierna", daysPerWeek: "3 o 6 días",
    description: "Agrupa los músculos por patrón de movimiento. Hazlo una vez (3 días) o dos (6 días) por semana.",
    days: [
      { name: "Empuje", exercises: [e("barbell-bench-press", 4, 5, 8, 150), e("incline-dumbbell-press", 3, 8, 12, 120), e("dumbbell-shoulder-press", 3, 8, 12, 120), e("lateral-raise", 3, 12, 15, 60), e("triceps-pushdown", 3, 10, 15, 60)] },
      { name: "Tirón", exercises: [e("pull-up", 4, 6, 10, 150), e("barbell-row", 3, 6, 10, 120), e("seated-cable-row", 3, 10, 12, 90), e("face-pull", 3, 12, 15, 60), e("dumbbell-curl", 3, 10, 12, 60)] },
      { name: "Pierna", exercises: [e("back-squat", 4, 5, 8, 180), e("romanian-deadlift", 3, 8, 10, 150), e("leg-press", 3, 10, 12, 120), e("leg-curl", 3, 10, 15, 60), e("standing-calf-raise", 4, 10, 15, 60)] },
    ],
  },
  {
    key: "upper_lower", name: "Torso / Pierna", daysPerWeek: "4 días",
    description: "Alterna días de tren superior e inferior. Cada músculo se entrena dos veces por semana.",
    days: [
      { name: "Torso A", exercises: [e("barbell-bench-press", 4, 5, 8, 150), e("barbell-row", 4, 6, 10, 120), e("dumbbell-shoulder-press", 3, 8, 12, 90), e("lat-pulldown", 3, 10, 12, 90), e("hammer-curl", 2, 10, 12, 60), e("triceps-pushdown", 2, 10, 12, 60)] },
      { name: "Pierna A", exercises: [e("back-squat", 4, 5, 8, 180), e("romanian-deadlift", 3, 8, 10, 150), e("walking-lunge", 3, 10, 12, 90), e("standing-calf-raise", 4, 10, 15, 60), e("plank", 3, 30, 60, 60)] },
      { name: "Torso B", exercises: [e("overhead-press", 4, 5, 8, 150), e("pull-up", 4, 6, 10, 120), e("incline-dumbbell-press", 3, 8, 12, 90), e("seated-cable-row", 3, 10, 12, 90), e("lateral-raise", 3, 12, 15, 60)] },
      { name: "Pierna B", exercises: [e("deadlift", 3, 3, 5, 180), e("bulgarian-split-squat", 3, 8, 12, 90), e("leg-curl", 3, 10, 15, 60), e("hip-thrust", 3, 8, 12, 90), e("hanging-leg-raise", 3, 8, 15, 60)] },
    ],
  },
  {
    key: "full_body", name: "Cuerpo completo", daysPerWeek: "2–3 días",
    description: "Trabaja todos los grupos musculares principales en cada sesión. Ideal para principiantes y agendas apretadas.",
    days: [
      { name: "Cuerpo completo A", exercises: [e("back-squat", 3, 5, 8, 150), e("barbell-bench-press", 3, 5, 8, 150), e("barbell-row", 3, 8, 10, 120), e("lateral-raise", 2, 12, 15, 60), e("plank", 3, 30, 45, 60)] },
      { name: "Cuerpo completo B", exercises: [e("romanian-deadlift", 3, 8, 10, 150), e("overhead-press", 3, 6, 10, 120), e("lat-pulldown", 3, 8, 12, 90), e("goblet-squat", 2, 10, 12, 90), e("dumbbell-curl", 2, 10, 12, 60)] },
    ],
  },
  {
    key: "arnold", name: "Rutina Arnold", daysPerWeek: "6 días",
    description: "Pecho y espalda, hombros y brazos, pierna, dos veces por semana. Mucho volumen, para levantadores con experiencia.",
    days: [
      { name: "Pecho y espalda", exercises: [e("barbell-bench-press", 4, 6, 10, 120), e("pull-up", 4, 6, 10, 120), e("incline-dumbbell-press", 3, 8, 12, 90), e("barbell-row", 3, 8, 10, 90), e("cable-fly", 3, 12, 15, 60)] },
      { name: "Hombros y brazos", exercises: [e("overhead-press", 4, 6, 10, 120), e("lateral-raise", 4, 12, 15, 60), e("barbell-curl", 3, 8, 12, 60), e("close-grip-bench-press", 3, 8, 12, 90), e("hammer-curl", 3, 10, 12, 60), e("overhead-triceps-extension", 3, 10, 12, 60)] },
      { name: "Pierna", exercises: [e("back-squat", 4, 6, 10, 180), e("romanian-deadlift", 3, 8, 10, 150), e("leg-extension", 3, 12, 15, 60), e("leg-curl", 3, 12, 15, 60), e("standing-calf-raise", 4, 12, 15, 60), e("cable-crunch", 3, 12, 15, 60)] },
    ],
  },
];
