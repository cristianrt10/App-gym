import { asc, desc, eq } from "drizzle-orm";
import type Anthropic from "@anthropic-ai/sdk";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { AI_MODEL, FALLBACK_PARAMS, SAFETY_RULES, aiErrorMessage, getAI, isAIConfigured } from "@/lib/ai/client";
import { buildUserContext } from "@/lib/ai/context";

export const runtime = "nodejs";

const SYSTEM = `You are SYSTEM AI — the personal trainer built into "Hunter System", a fitness app that turns real training into an RPG (levels, ranks, missions, attributes FUE/VIT/RES/AGI/DIS, muscle levels).
Voice: calm, concise, encouraging, with a light "system interface" flavour (you may open with a short line like "ANÁLISIS COMPLETADO." when it fits) — but substance first. Use short paragraphs and bullet lists. Use metric units unless asked otherwise.
You can answer questions about training, nutrition, recovery and progression, explain why exercises are recommended, suggest substitutions, evaluate progress from the data provided, and adjust plans for limited time or poor recovery.
You only know what's in the user snapshot below; say so when data is missing rather than guessing. You cannot modify the user's routines directly — tell them where in the app to do it (Entrenamiento → editor de rutinas, or the "Plan con IA" generator in SYSTEM AI).
${SAFETY_RULES}`;

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "No autorizado" }, { status: 401 });
  if (!isAIConfigured()) return Response.json({ error: "SYSTEM AI está desconectada. Añade ANTHROPIC_API_KEY para activarla." }, { status: 503 });

  let message = "";
  try {
    const body = await req.json();
    message = String(body?.message ?? "").trim().slice(0, 4000);
  } catch {}
  if (!message) return Response.json({ error: "Mensaje vacío." }, { status: 400 });

  const history = db.select().from(schema.aiMessages).where(eq(schema.aiMessages.userId, user.id))
    .orderBy(desc(schema.aiMessages.createdAt)).limit(20).all().reverse();
  db.insert(schema.aiMessages).values({ userId: user.id, role: "user", content: message }).run();

  const messages: Anthropic.Beta.BetaMessageParam[] = [
    ...history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
    { role: "user", content: message },
  ];
  // The API requires the first message to be from the user.
  while (messages.length && messages[0].role !== "user") messages.shift();

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let full = "";
      try {
        const s = getAI().beta.messages.stream({
          model: AI_MODEL,
          max_tokens: 16000,
          ...FALLBACK_PARAMS,
          output_config: { effort: "low" },
          system: [
            { type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } },
            { type: "text", text: `## User snapshot (live data)\n${buildUserContext(user.profile)}` },
          ],
          messages,
        });
        for await (const event of s) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            full += event.delta.text;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await s.finalMessage();
        if (final.stop_reason === "refusal" && !full) {
          full = "SYSTEM AI no puede ayudarte con esa petición. Si se trata de dolor, una lesión o un problema médico, consulta con un profesional cualificado.";
          controller.enqueue(encoder.encode(full));
        }
      } catch (e) {
        const msg = `\n\n[ERROR DEL SISTEMA] ${aiErrorMessage(e)}`;
        controller.enqueue(encoder.encode(msg));
      } finally {
        if (full.trim()) db.insert(schema.aiMessages).values({ userId: user.id, role: "assistant", content: full }).run();
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "No autorizado" }, { status: 401 });
  const rows = db.select().from(schema.aiMessages).where(eq(schema.aiMessages.userId, user.id)).orderBy(asc(schema.aiMessages.createdAt)).all();
  return Response.json(rows.slice(-50).map((r) => ({ role: r.role, content: r.content })));
}
