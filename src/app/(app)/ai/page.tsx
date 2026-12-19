import { eq } from "drizzle-orm";
import { Bot } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { isAIConfigured, AI_MODEL } from "@/lib/ai/client";
import { db, schema } from "@/lib/db";
import { listRoutines } from "@/lib/training";
import { Notice, PageHeader } from "@/components/ui";
import { AIWorkspace } from "./workspace";

export const metadata = { title: "SYSTEM AI" };

export default async function AIPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  const { tab } = await searchParams;
  const online = isAIConfigured();
  const history = db.select().from(schema.aiMessages).where(eq(schema.aiMessages.userId, user.id)).orderBy(schema.aiMessages.createdAt).all().slice(-50);
  const routines = listRoutines(user.id).map((r) => ({ id: r.id, name: r.name }));
  return (
    <div>
      <PageHeader kicker="Entrenador personal" title={<span className="flex items-center gap-3"><Bot className="text-violet-soft" size={32} /> SYSTEM AI</span>}
        subtitle="Pregunta sobre entrenamiento, nutrición, recuperación y progresión. SYSTEM AI ve tus datos reales de perfil, entrenamientos, recuperación y nutrición." />
      {!online && (
        <Notice tone="warn" title="SYSTEM AI desconectada" className="mb-6">
          Las funciones de IA necesitan una clave de API de Anthropic. Añade <code className="text-amber-100">ANTHROPIC_API_KEY=…</code> a tu archivo <code>.env</code> y reinicia el servidor (ver README). Todo lo demás funciona sin ella: no se simulan respuestas de IA.
        </Notice>
      )}
      <AIWorkspace online={online} model={AI_MODEL} initialTab={tab === "plan" ? "plan" : tab === "adapt" ? "adapt" : "chat"}
        history={history.map((h) => ({ role: h.role as "user" | "assistant", content: h.content }))} routines={routines}
        injuries={user.profile.injuries} sessionMinutes={user.profile.sessionMinutes ?? 60} />
    </div>
  );
}
