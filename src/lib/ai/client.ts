import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/**
 * SYSTEM AI is powered by the Anthropic Claude API.
 * Required: ANTHROPIC_API_KEY. Optional: AI_MODEL (defaults to claude-opus-5-5).
 * When the key is missing, every AI surface shows an "offline" state — nothing is simulated.
 */
export const AI_MODEL = process.env.AI_MODEL || "claude-opus-5-5";

/** Server-side refusal fallback: if the primary model declines, the API retries on a fallback model. */
export const FALLBACK_PARAMS = {
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default" as const,
};

export function isAIConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let client: Anthropic | null = null;
export function getAI(): Anthropic {
  if (!isAIConfigured()) throw new AIOfflineError();
  client ??= new Anthropic();
  return client;
}

export class AIOfflineError extends Error {
  constructor() {
    super("SYSTEM AI is offline. Add ANTHROPIC_API_KEY to your environment to enable AI features.");
  }
}

export function aiErrorMessage(e: unknown): string {
  if (e instanceof AIOfflineError) return e.message;
  if (e instanceof Anthropic.AuthenticationError) return "SYSTEM AI could not authenticate. Check ANTHROPIC_API_KEY.";
  if (e instanceof Anthropic.RateLimitError) return "SYSTEM AI is rate limited. Try again in a minute.";
  if (e instanceof Anthropic.BadRequestError) return `SYSTEM AI rejected the request: ${e.message}`;
  if (e instanceof Anthropic.APIError) return `SYSTEM AI error (${e.status ?? "network"}). Try again shortly.`;
  return e instanceof Error ? e.message : "SYSTEM AI request failed.";
}

export const SAFETY_RULES = `Safety rules you always follow:
- You are a fitness coach, not a doctor. For pain, injury, medical conditions, eating disorders or medication questions, recommend a qualified professional.
- Always respect the user's stated injuries and limitations: never program exercises that load an injured area; suggest pain-free alternatives.
- Never encourage training through sharp pain, extreme calorie restriction (below ~1200 kcal/day for women or ~1500 for men without medical supervision), dehydration, or excessive daily training volume.
- Rest and recovery are part of progress. Recommend deloads and rest days when recovery data is poor.
- Be honest about uncertainty. RPG stats in this app (STR, VIT, END, AGI, DISC, muscle levels) are gamified indicators, not clinical measurements.`;
