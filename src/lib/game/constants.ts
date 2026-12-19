export const ATTRIBUTES = ["STR", "VIT", "END", "AGI", "DISC"] as const;
export type AttributeKey = (typeof ATTRIBUTES)[number];

export const ATTRIBUTE_META: Record<
  AttributeKey,
  { name: string; description: string; sources: string[]; color: string }
> = {
  STR: {
    name: "Strength",
    description: "Strength development through resistance training.",
    sources: ["Completed strength sets", "Progressive overload vs. your last session", "Personal records"],
    color: "#a78bfa",
  },
  VIT: {
    name: "Vitality",
    description: "Recovery habits and physical resilience.",
    sources: ["Daily recovery check-ins", "Sleep within your target range", "Planned rest days"],
    color: "#34d399",
  },
  END: {
    name: "Endurance",
    description: "Cardiovascular capacity.",
    sources: ["Cardio minutes (run, walk, cycle, row, swim)", "Step targets", "Cardio missions"],
    color: "#60a5fa",
  },
  AGI: {
    name: "Agility",
    description: "Mobility, flexibility and movement quality.",
    sources: ["Mobility sessions", "Stretching", "Yoga and coordination work"],
    color: "#f472b6",
  },
  DISC: {
    name: "Discipline",
    description: "Consistency and commitment.",
    sources: ["Completing scheduled workouts", "Claiming daily missions", "Logging meals", "Keeping your streak"],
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
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  forearms: "Forearms",
  quads: "Quadriceps",
  hamstrings: "Hamstrings",
  glutes: "Glutes",
  calves: "Calves",
  abs: "Abs",
};

export const GOALS = {
  hypertrophy: "Hypertrophy",
  fat_loss: "Fat loss",
  recomposition: "Body recomposition",
  strength: "Strength",
  general: "General fitness",
  athletic: "Athletic performance",
} as const;
export type Goal = keyof typeof GOALS;

export const EXPERIENCE = {
  beginner: "Beginner (< 1 year)",
  intermediate: "Intermediate (1–3 years)",
  advanced: "Advanced (3+ years)",
} as const;

export const EQUIPMENT = {
  barbell: "Barbell",
  dumbbell: "Dumbbells",
  machine: "Machines",
  cable: "Cables",
  kettlebell: "Kettlebell",
  bands: "Resistance bands",
  pullup_bar: "Pull-up bar",
  bench: "Bench",
  bodyweight: "Bodyweight only",
  cardio_machine: "Cardio machines",
} as const;
export type Equipment = keyof typeof EQUIPMENT;

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;
export type MealType = (typeof MEAL_TYPES)[number];
