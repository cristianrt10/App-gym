import { and, desc, eq, gte } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getRecovery, userToday } from "@/lib/queries";
import { addDays, formatDay, lastNDays } from "@/lib/utils/date";
import { PageHeader, Panel, SectionTitle, Notice } from "@/components/ui";
import { LineSeries } from "@/components/charts";
import { RecoveryForm } from "./form";

export const metadata = { title: "Recovery" };

function suggestions(r: { sleepHours: number | null; energy: number | null; soreness: number | null; recovery: number | null } | undefined, target: number) {
  if (!r) return ["Log today's check-in to receive personalized recovery suggestions."];
  const out: string[] = [];
  if (r.sleepHours != null && r.sleepHours < target - 1) out.push(`You slept ${r.sleepHours} h — below your ${target} h target. Keep training intensity moderate and consider an earlier bedtime tonight.`);
  if ((r.soreness ?? 0) >= 4) out.push("High soreness: favour light cardio, mobility and the muscle groups that aren't sore. Avoid heavy eccentric work today.");
  if ((r.recovery ?? 5) <= 2 || (r.energy ?? 5) <= 2) out.push("Low recovery or energy: this is a good day for a rest day or a deload session (≈60% of usual volume).");
  if (out.length === 0) out.push("Recovery looks good. You're cleared for your planned training — push with good form.");
  out.push("Hydrate well, eat enough protein, and keep at least one full rest day each week.");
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
      <PageHeader kicker="Recovery system" title="Recovery" subtitle="Muscle grows during recovery, not during training. Check in daily — the SYSTEM rewards rest as much as effort." />
      <div className="grid gap-6 lg:grid-cols-5">
        <Panel glow className="lg:col-span-3">
          <SectionTitle kicker={formatDay(today, { weekday: "long", month: "short", day: "numeric" })} title="Daily check-in" />
          <RecoveryForm initial={current ? { sleepHours: current.sleepHours, energy: current.energy, soreness: current.soreness, recovery: current.recovery, isRestDay: current.isRestDay, notes: current.notes } : null} sleepTarget={user.profile.sleepTargetHours} />
        </Panel>
        <Panel className="lg:col-span-2">
          <SectionTitle kicker="System analysis · rule-based" title="Recovery suggestions" />
          <ul className="space-y-2.5">{suggestions(current, user.profile.sleepTargetHours).map((s) => <li key={s} className="text-sm leading-relaxed text-muted">▸ {s}</li>)}</ul>
        </Panel>
      </div>
      <Panel>
        <SectionTitle kicker="Last 28 days" title="Sleep duration" action={<span className="font-mono text-xs text-muted">{restDays} rest days logged</span>} />
        <LineSeries data={sleep} unit="h" color="#2dd4bf" height={200} domain={[0, 12]} />
      </Panel>
      <Panel>
        <SectionTitle kicker="Log" title="Check-in history" />
        {logs.length === 0 ? <p className="text-sm text-muted">No check-ins yet.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="font-mono text-[10px] uppercase tracking-wider text-dim"><tr><th className="py-2 text-left">Day</th><th>Sleep</th><th>Energy</th><th>Soreness</th><th>Recovery</th><th>Rest</th></tr></thead>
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
      <Notice tone="info">Persistent pain, unusual fatigue or poor sleep for weeks can have medical causes. Talk to a healthcare professional if something feels wrong.</Notice>
    </div>
  );
}
