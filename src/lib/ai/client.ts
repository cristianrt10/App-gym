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
    super("SYSTEM AI está desconectada. Añade ANTHROPIC_API_KEY a tu entorno para activar las funciones de IA.");
  }
}

export function aiErrorMessage(e: unknown): string {
  if (e instanceof AIOfflineError) return e.message;
  if (e instanceof Anthropic.AuthenticationError) return "SYSTEM AI no se pudo autenticar. Revisa ANTHROPIC_API_KEY.";
  if (e instanceof Anthropic.RateLimitError) return "SYSTEM AI ha alcanzado su límite de peticiones. Inténtalo de nuevo en un minuto.";
  if (e instanceof Anthropic.BadRequestError) return `SYSTEM AI rechazó la petición: ${e.message}`;
  if (e instanceof Anthropic.APIError) return `Error de SYSTEM AI (${e.status ?? "red"}). Inténtalo de nuevo en breve.`;
  return e instanceof Error ? e.message : "La petición a SYSTEM AI ha fallado.";
}

/** The app is in Spanish: every AI answer and every text field of structured output must be too. */
export const LANGUAGE_RULE = `Language: the user speaks Spanish (Spain). Write ALL user-facing text in natural Spanish from Spain (es-ES, "tú" form, metric units), including every text field of structured/JSON output (names, notes, explanations, overviews). Keep exercise slugs, codes and enum values exactly as given. In this app the attributes are shown as FUE (fuerza), VIT (vitalidad), RES (resistencia), AGI (agilidad) and DIS (disciplina); the SYSTEM voice may use short uppercase lines in Spanish such as "ANÁLISIS COMPLETADO."`;

export const SAFETY_RULES = `${LANGUAGE_RULE}
Safety rules you always follow:
- You are a fitness coach, not a doctor. For pain, injury, medical conditions, eating disorders or medication questions, recommend a qualified professional.
- Always respect the user's stated injuries and limitations: never program exercises that load an injured area; suggest pain-free alternatives.
- Never encourage training through sharp pain, extreme calorie restriction (below ~1200 kcal/day for women or ~1500 for men without medical supervision), dehydration, or excessive daily training volume.
- Rest and recovery are part of progress. Recommend deloads and rest days when recovery data is poor.
- Be honest about uncertainty. RPG stats in this app (FUE, VIT, RES, AGI, DIS, muscle levels) are gamified indicators, not clinical measurements.`;
