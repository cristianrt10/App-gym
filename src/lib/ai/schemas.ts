import * as z from "zod/v4";

export const PlanSchema = z.object({
  planName: z.string().describe("Short name for the overall program"),
  split: z.enum(["ppl", "upper_lower", "full_body", "arnold", "custom"]),
  overview: z.string().describe("2-4 sentences explaining why this structure fits the user"),
  progression: z.string().describe("How to apply progressive overload week to week"),
  safetyNotes: z.string().describe("How the plan respects the user's injuries/limitations, or general safety notes"),
  days: z.array(
    z.object({
      name: z.string().describe("In Spanish, e.g. 'Empuje A' or 'Cuerpo completo 1'"),
      weekday: z.number().int().describe("0=Sunday … 6=Saturday, chosen from the user's training days"),
      focus: z.string(),
      exercises: z.array(
        z.object({
          slug: z.string().describe("Exact slug from the provided exercise library"),
          sets: z.number().int(),
          repsMin: z.number().int(),
          repsMax: z.number().int(),
          restSec: z.number().int(),
          why: z.string().describe("One sentence on why this exercise is included"),
        }),
      ),
    }),
  ),
});
export type AIPlan = z.infer<typeof PlanSchema>;

export const AdaptSchema = z.object({
  summary: z.string().describe("What changed and why, in 1-3 sentences"),
  intensityAdvice: z.string().describe("How hard to push today (e.g. RPE target, load change)"),
  exercises: z.array(
    z.object({
      slug: z.string(),
      sets: z.number().int(),
      repsMin: z.number().int(),
      repsMax: z.number().int(),
      restSec: z.number().int(),
      note: z.string().describe("Why kept, changed or substituted"),
    }),
  ),
});
export type AIAdapt = z.infer<typeof AdaptSchema>;

const MealItemSchema = z.object({
  name: z.string(),
  quantity: z.string().describe("Human-readable portion in Spanish, e.g. '1 taza', '150 g'"),
  grams: z.number().describe("Estimated grams, or 0 if unknown"),
  calories: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
  fiber: z.number(),
});

export const MealSchema = z.object({
  mealName: z.string(),
  confidence: z.enum(["low", "medium", "high"]),
  notes: z.string().describe("Assumptions made about portions, cooking oil, hidden ingredients"),
  items: z.array(MealItemSchema),
});
export type AIMeal = z.infer<typeof MealSchema>;

export const MealSuggestionSchema = z.object({
  summary: z.string().describe("One or two sentences on what the user still needs today and the idea behind the options"),
  suggestions: z.array(
    z.object({
      name: z.string(),
      why: z.string().describe("One sentence on how it fits the remaining targets and goal"),
      prepMinutes: z.number().int(),
      items: z.array(MealItemSchema),
    }),
  ),
});
export type AIMealSuggestions = z.infer<typeof MealSuggestionSchema>;
