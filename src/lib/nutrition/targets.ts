/**
 * Nutrition target estimates (Mifflin-St Jeor BMR × activity factor, goal-adjusted).
 * These are starting estimates for healthy adults, not medical advice. Users can override them.
 */
export type TargetInput = {
  age: number | null;
  sex: string | null;
  heightCm: number | null;
  weightKg: number | null;
  goal: string | null;
  activityLevel: string | null;
};

const ACTIVITY: Record<string, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725 };

export function estimateTargets(p: TargetInput) {
  if (!p.age || !p.heightCm || !p.weightKg) return null;
  const s = p.sex === "male" ? 5 : p.sex === "female" ? -161 : -78;
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + s;
  const tdee = bmr * (ACTIVITY[p.activityLevel ?? "moderate"] ?? 1.55);

  // Moderate adjustments only — the SYSTEM never rewards crash dieting.
  const adjust: Record<string, number> = { fat_loss: -0.15, recomposition: -0.05, hypertrophy: 0.08, strength: 0.05, athletic: 0.05, general: 0 };
  const floor = p.sex === "male" ? 1500 : 1200;
  const calories = Math.max(floor, Math.round((tdee * (1 + (adjust[p.goal ?? "general"] ?? 0))) / 10) * 10);

  const proteinPerKg = p.goal === "fat_loss" || p.goal === "recomposition" ? 2.0 : p.goal === "general" ? 1.6 : 1.8;
  const protein = Math.round(p.weightKg * proteinPerKg);
  const fat = Math.round((calories * 0.27) / 9);
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  return { calories, protein, carbs, fat, tdee: Math.round(tdee) };
}
