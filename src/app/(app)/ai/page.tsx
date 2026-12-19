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
      <PageHeader kicker="Personal trainer" title={<span className="flex items-center gap-3"><Bot className="text-violet-soft" size={32} /> SYSTEM AI</span>}
        subtitle="Ask about training, nutrition, recovery and progression. SYSTEM AI sees your real profile, workouts, recovery and nutrition data." />
      {!online && (
        <Notice tone="warn" title="SYSTEM AI offline" className="mb-6">
          AI features need an Anthropic API key. Add <code className="text-amber-100">ANTHROPIC_API_KEY=…</code> to your <code>.env</code> file and restart the server (see README). Everything else in the app works without it — no AI responses are simulated.
        </Notice>
      )}
      <AIWorkspace online={online} model={AI_MODEL} initialTab={tab === "plan" ? "plan" : tab === "adapt" ? "adapt" : "chat"}
        history={history.map((h) => ({ role: h.role as "user" | "assistant", content: h.content }))} routines={routines}
        injuries={user.profile.injuries} sessionMinutes={user.profile.sessionMinutes ?? 60} />
    </div>
  );
}
