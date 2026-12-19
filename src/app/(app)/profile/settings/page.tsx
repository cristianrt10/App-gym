import { requireUser } from "@/lib/auth/session";
import { isAIConfigured, AI_MODEL } from "@/lib/ai/client";
import { PageHeader, Panel, SectionTitle } from "@/components/ui";
import { SettingsForm } from "./form";
import { logoutAction } from "@/app/actions/auth";

export const metadata = { title: "Ajustes" };

export default async function SettingsPage() {
  const user = await requireUser();
  const p = user.profile;
  const ai = isAIConfigured();
  return (
    <div className="space-y-6">
      <PageHeader kicker="Perfil" title="Ajustes" subtitle="Actualiza tu identidad de cazador, objetivos, horario y metas de nutrición." />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SettingsForm initial={{
            hunterName: p.hunterName, age: p.age, heightCm: p.heightCm, weightKg: p.weightKg, experience: p.experience ?? "beginner", goal: p.goal ?? "general",
            activityLevel: (p.activityLevel as "moderate") ?? "moderate", trainingDays: p.trainingDays, sessionMinutes: p.sessionMinutes ?? 60, equipment: p.equipment,
            injuries: p.injuries, preferences: p.preferences, calorieTarget: p.calorieTarget, proteinTarget: p.proteinTarget, carbTarget: p.carbTarget, fatTarget: p.fatTarget,
            stepTarget: p.stepTarget, sleepTargetHours: p.sleepTargetHours, timezone: p.timezone,
          }} />
        </div>
        <div className="space-y-6">
          <Panel>
            <SectionTitle kicker="Integraciones" title="SYSTEM AI" />
            <div className="flex items-center gap-2 text-sm">
              <span className={`h-2 w-2 rounded-full ${ai ? "bg-success shadow-[0_0_8px_#34d399]" : "bg-dim"}`} /> {ai ? `Online · ${AI_MODEL}` : "Offline"}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Las funciones de IA (chat con el entrenador, generación de planes, adaptación de entrenos y análisis de comidas) usan la API de Claude de Anthropic. Define <code className="text-violet-soft">ANTHROPIC_API_KEY</code> en el archivo <code>.env</code> del servidor y reinicia. Si falta, no se simula nada.
            </p>
          </Panel>
          <Panel>
            <SectionTitle kicker="Cuenta" title={user.email} />
            <form action={logoutAction}><button className="text-sm text-danger hover:underline">Cerrar sesión</button></form>
          </Panel>
        </div>
      </div>
    </div>
  );
}
