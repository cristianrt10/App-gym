export const ATTRIBUTES = ["STR", "VIT", "END", "AGI", "DISC"] as const;
export type AttributeKey = (typeof ATTRIBUTES)[number];

export const ATTRIBUTE_META: Record<
  AttributeKey,
  { name: string; short: string; description: string; sources: string[]; color: string }
> = {
  STR: {
    name: "Fuerza",
    short: "FUE",
    description: "Desarrollo de la fuerza mediante entrenamiento de resistencia.",
    sources: ["Series de fuerza completadas", "Sobrecarga progresiva frente a tu última sesión", "Récords personales"],
    color: "#a78bfa",
  },
  VIT: {
    name: "Vitalidad",
    short: "VIT",
    description: "Hábitos de recuperación y resiliencia física.",
    sources: ["Controles diarios de recuperación", "Dormir dentro de tu rango objetivo", "Días de descanso planificados"],
    color: "#34d399",
  },
  END: {
    name: "Resistencia",
    short: "RES",
    description: "Capacidad cardiovascular.",
    sources: ["Minutos de cardio (correr, caminar, bici, remo, nadar)", "Objetivos de pasos", "Misiones de cardio"],
    color: "#60a5fa",
  },
  AGI: {
    name: "Agilidad",
    short: "AGI",
    description: "Movilidad, flexibilidad y calidad de movimiento.",
    sources: ["Sesiones de movilidad", "Estiramientos", "Yoga y trabajo de coordinación"],
    color: "#f472b6",
  },
  DISC: {
    name: "Disciplina",
    short: "DIS",
    description: "Constancia y compromiso.",
    sources: ["Completar los entrenamientos programados", "Reclamar misiones diarias", "Registrar comidas", "Mantener tu racha"],
    color: "#fbbf24",
  },
};

export const MUSCLES = [
  "chest",
  "back",
  "shoulders",
  "biceps",
  "triceps",
  "forearms",
  "quads",
  "hamstrings",
  "glutes",
  "calves",
  "abs",
] as const;
export type MuscleKey = (typeof MUSCLES)[number];

export const MUSCLE_LABEL: Record<MuscleKey, string> = {
  chest: "Pecho",
  back: "Espalda",
  shoulders: "Hombros",
  biceps: "Bíceps",
  triceps: "Tríceps",
  forearms: "Antebrazos",
  quads: "Cuádriceps",
  hamstrings: "Isquiotibiales",
  glutes: "Glúteos",
  calves: "Gemelos",
  abs: "Abdominales",
};

export const GOALS = {
  hypertrophy: "Hipertrofia",
  fat_loss: "Pérdida de grasa",
  recomposition: "Recomposición corporal",
  strength: "Fuerza",
  general: "Forma física general",
  athletic: "Rendimiento atlético",
} as const;
export type Goal = keyof typeof GOALS;

export const EXPERIENCE = {
  beginner: "Principiante (< 1 año)",
  intermediate: "Intermedio (1–3 años)",
  advanced: "Avanzado (3+ años)",
} as const;

export const EQUIPMENT = {
  barbell: "Barra",
  dumbbell: "Mancuernas",
  machine: "Máquinas",
  cable: "Poleas",
  kettlebell: "Kettlebell",
  bands: "Bandas elásticas",
  pullup_bar: "Barra de dominadas",
  bench: "Banco",
  bodyweight: "Solo peso corporal",
  cardio_machine: "Máquinas de cardio",
} as const;
export type Equipment = keyof typeof EQUIPMENT;

export const DAY_NAMES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;
export type MealType = (typeof MEAL_TYPES)[number];

/** Display names for cardio / mobility subtypes (stored as codes). */
export const ACTIVITY_SUBTYPE_LABEL: Record<string, string> = {
  walk: "Caminar", run: "Correr", cycle: "Bici", row: "Remo", swim: "Nadar", other: "Otro",
  stretching: "Estiramientos", yoga: "Yoga", mobility_flow: "Secuencia de movilidad", foam_rolling: "Foam roller",
};

export const DIFFICULTY_LABEL: Record<string, string> = { beginner: "Principiante", intermediate: "Intermedio", advanced: "Avanzado" };
export const CATEGORY_LABEL: Record<string, string> = { strength: "Fuerza", cardio: "Cardio", mobility: "Movilidad" };
