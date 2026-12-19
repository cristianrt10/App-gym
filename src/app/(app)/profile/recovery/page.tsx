import { and, desc, eq, gte } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getRecovery, userToday } from "@/lib/queries";
import { addDays, formatDay, lastNDays } from "@/lib/utils/date";
import { PageHeader, Panel, SectionTitle, Notice } from "@/components/ui";
import { LineSeries } from "@/components/charts";
import { RecoveryForm } from "./form";

export const metadata = { title: "Recuperación" };

function suggestions(r: { sleepHours: number | null; energy: number | null; soreness: number | null; recovery: number | null } | undefined, target: number) {
  if (!r) return ["Registra el chequeo de hoy para recibir sugerencias de recuperación personalizadas."];
  const out: string[] = [];
  if (r.sleepHours != null && r.sleepHours < target - 1) out.push(`Dormiste ${r.sleepHours} h, por debajo de tu objetivo de ${target} h. Mantén una intensidad moderada y plantéate acostarte antes esta noche.`);
  if ((r.soreness ?? 0) >= 4) out.push("Agujetas fuertes: prioriza cardio suave, movilidad y los grupos musculares que no te duelan. Evita hoy el trabajo excéntrico pesado.");
  if ((r.recovery ?? 5) <= 2 || (r.energy ?? 5) <= 2) out.push("Poca recuperación o energía: buen día para descansar o hacer una sesión de descarga (≈60 % del volumen habitual).");
  if (out.length === 0) out.push("Tu recuperación es buena. Puedes hacer el entreno planificado: dale fuerte con buena técnica.");
  out.push("Hidrátate bien, come suficiente proteína y guarda al menos un día completo de descanso cada semana.");
  return out;
}

export default async function RecoveryPage() {
  const user = await requireUser();
  const today = userToday(user.profile);
  const current = getRecovery(user.id, today);
  const from = addDays(today, -27);
  const logs = db.select().from(schema.recoveryLogs).where(and(eq(schema.recoveryLogs.userId, user.id), gte(schema.recoveryLogs.day, from))).orderBy(desc(schema.recoveryLogs.day)).all();
  const days = lastNDays(today, 28);
  const sleep = days.map((d) => ({ label: formatDay(d), value: logs.find((l) => l.day === d)?.sleepHours ?? null }));
  const restDays = logs.filter((l) => l.isRestDay).length;

  return (
    <div className="space-y-6">
      <PageHeader kicker="Sistema de recuperación" title="Recuperación" subtitle="El músculo crece durante la recuperación, no durante el entreno. Haz el chequeo a diario: el SISTEMA premia el descanso tanto como el esfuerzo." />
      <div className="grid gap-6 lg:grid-cols-5">
        <Panel glow className="lg:col-span-3">
          <SectionTitle kicker={formatDay(today, { weekday: "long", month: "short", day: "numeric" })} title="Chequeo diario" />
          <RecoveryForm initial={current ? { sleepHours: current.sleepHours, energy: current.energy, soreness: current.soreness, recovery: current.recovery, isRestDay: current.isRestDay, notes: current.notes } : null} sleepTarget={user.profile.sleepTargetHours} />
        </Panel>
        <Panel className="lg:col-span-2">
          <SectionTitle kicker="Análisis del sistema · basado en reglas" title="Sugerencias de recuperación" />
          <ul className="space-y-2.5">{suggestions(current, user.profile.sleepTargetHours).map((s) => <li key={s} className="text-sm leading-relaxed text-muted">▸ {s}</li>)}</ul>
        </Panel>
      </div>
      <Panel>
        <SectionTitle kicker="Últimos 28 días" title="Duración del sueño" action={<span className="font-mono text-xs text-muted">{restDays} días de descanso registrados</span>} />
        <LineSeries data={sleep} unit="h" color="#2dd4bf" height={200} domain={[0, 12]} />
      </Panel>
      <Panel>
        <SectionTitle kicker="Registro" title="Historial de chequeos" />
        {logs.length === 0 ? <p className="text-sm text-muted">Aún no hay chequeos.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="font-mono text-[10px] uppercase tracking-wider text-dim"><tr><th className="py-2 text-left">Día</th><th>Sueño</th><th>Energía</th><th>Agujetas</th><th>Recuperación</th><th>Descanso</th></tr></thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id} className="border-t border-line text-center">
                    <td className="py-2 text-left text-muted">{formatDay(l.day, { weekday: "short", month: "short", day: "numeric" })}</td>
                    <td>{l.sleepHours ?? "—"}{l.sleepHours != null && " h"}</td><td>{l.energy ?? "—"}</td><td>{l.soreness ?? "—"}</td><td>{l.recovery ?? "—"}</td><td>{l.isRestDay ? "✓" : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Notice tone="info">El dolor persistente, la fatiga inusual o dormir mal durante semanas pueden tener causas médicas. Consulta a un profesional sanitario si algo no va bien.</Notice>
    </div>
  );
}
