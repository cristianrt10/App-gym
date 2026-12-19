import { requireUser } from "@/lib/auth/session";
import { listMissions } from "@/lib/game/missions";
import { userToday } from "@/lib/queries";
import { weekday, weekStart, addDays, formatDay } from "@/lib/utils/date";
import { PageHeader, Panel, ProgressBar, SectionTitle, Notice } from "@/components/ui";
import { MissionCard } from "@/components/game/mission-card";
import { fmt } from "@/lib/utils/cn";

export const metadata = { title: "Missions" };

export default async function MissionsPage() {
  const user = await requireUser();
  const today = userToday(user.profile);
  const missions = listMissions(user.profile, today);
  const daily = missions.filter((m) => m.period === "daily");
  const weekly = missions.filter((m) => m.period === "weekly");
  const special = missions.filter((m) => m.period === "special");
  const isTrainingDay = user.profile.trainingDays.includes(weekday(today));
  const available = missions.reduce((a, m) => a + m.xpReward, 0);
  const earned = missions.filter((m) => m.status === "claimed").reduce((a, m) => a + m.xpReward, 0);
  const ws = weekStart(today);

  return (
    <div className="space-y-6">
      <PageHeader kicker="Quest system" title="Missions" subtitle="Progress is measured from what you log — workouts, meals, cardio, mobility and recovery. Complete a mission, then claim the reward." />

      <Panel glow brackets className="flex flex-wrap items-center gap-6">
        <div className="flex-1">
          <div className="label-mono">Rewards claimed this cycle</div>
          <div className="mt-1 font-display text-3xl font-bold">{fmt(earned)} <span className="text-base text-muted">/ {fmt(available)} XP</span></div>
          <ProgressBar value={available ? earned / available : 0} className="mt-3" />
        </div>
        <div className="text-sm text-muted">
          <div className="font-display text-base text-fg">{isTrainingDay ? "Training day" : "Rest day"}</div>
          {isTrainingDay ? "Train, fuel and recover." : "Recovery missions replace training today."}
        </div>
      </Panel>

      <section>
        <SectionTitle kicker={formatDay(today, { weekday: "long", month: "short", day: "numeric" })} title="Daily missions" />
        <div className="grid gap-3 md:grid-cols-2">{daily.map((m, i) => <MissionCard key={m.id} m={m} index={i} />)}</div>
      </section>

      <section>
        <SectionTitle kicker={`Week of ${formatDay(ws)} – ${formatDay(addDays(ws, 6))}`} title="Weekly missions" />
        <div className="grid gap-3 md:grid-cols-2">{weekly.map((m) => <MissionCard key={m.id} m={m} />)}</div>
      </section>

      <section>
        <SectionTitle kicker="Limited" title="Special missions & challenges" />
        <div className="grid gap-3 md:grid-cols-2">{special.map((m) => <MissionCard key={m.id} m={m} />)}</div>
      </section>

      <Notice tone="info" title="Safe progression">
        The SYSTEM never rewards excessive exercise, dehydration, extreme dieting or training through injury. Workout XP is capped at two rewarded sessions per day, cardio and mobility XP have daily caps, and rest days earn XP through recovery check-ins.
      </Notice>
    </div>
  );
}
