import { rankDef } from "@/lib/game/levels";
import { requireUser } from "@/lib/auth/session";
import { listMissions, missionRecord, rankIndexOf, RANK_REWARD_MULT, specialSlots } from "@/lib/game/missions";
import { getHunter, userToday } from "@/lib/queries";
import { weekday, weekStart, addDays, formatDay, daysBetween } from "@/lib/utils/date";
import { PageHeader, Panel, ProgressBar, SectionTitle, Notice, Stat } from "@/components/ui";
import { MissionCard } from "@/components/game/mission-card";
import { ClaimAllButton } from "@/components/game/claim-all-button";
import { fmt } from "@/lib/utils/cn";

export const metadata = { title: "Misiones" };

export default async function MissionsPage() {
  const user = await requireUser();
  const today = userToday(user.profile);
  const missions = listMissions(user.profile, today);
  const record = missionRecord(user.id, today);
  const rank = getHunter(user.id).stats.rank;
  const ri = rankIndexOf(rank);
  const daily = missions.filter((m) => m.period === "daily");
  const weekly = missions.filter((m) => m.period === "weekly");
  const special = missions.filter((m) => m.period === "special");
  const isTrainingDay = user.profile.trainingDays.includes(weekday(today));
  const available = missions.reduce((a, m) => a + m.xpReward, 0);
  const earned = missions.filter((m) => m.status === "claimed").reduce((a, m) => a + m.xpReward, 0);
  const ready = missions.filter((m) => m.complete && m.status !== "claimed");
  const ws = weekStart(today);
  const daysLeft = daysBetween(today, addDays(ws, 6));
  const alert = daily.find((m) => m.alert)?.alert;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Sistema de misiones"
        title="Misiones"
        subtitle="El progreso se mide con lo que registras: entrenamientos, comidas, cardio, movilidad y recuperación. Completa una misión y reclama la recompensa."
        action={<ClaimAllButton count={ready.length} xp={ready.reduce((a, m) => a + m.xpReward, 0)} />}
      />

      <Panel glow brackets className="flex flex-wrap items-center gap-6">
        <div className="min-w-[220px] flex-1">
          <div className="label-mono">Recompensas reclamadas en este ciclo</div>
          <div className="mt-1 font-display text-3xl font-bold">{fmt(earned)} <span className="text-base text-muted">/ {fmt(available)} XP</span></div>
          <ProgressBar value={available ? earned / available : 0} className="mt-3" />
        </div>
        <div className="text-sm text-muted">
          <div className="font-display text-base text-fg">{isTrainingDay ? "Día de entrenamiento" : "Día de descanso"}</div>
          {isTrainingDay ? "Entrena, come bien y recupérate." : "Hoy las misiones de recuperación sustituyen al entrenamiento."}
        </div>
        <div className="text-sm text-muted">
          <div className="font-display text-base text-fg">Bonus de rango {rankDef(rank).label} ×{String(RANK_REWARD_MULT[ri]).replace(".", ",")}</div>
          {specialSlots(ri)} desafíos especiales por semana
        </div>
      </Panel>

      {alert && (
        <Notice tone="warn" title="Alerta de recuperación">
          Tu último control indica {alert}. La misión de entrenamiento de hoy también acepta una sesión ligera o 20 minutos de movilidad o cardio suave. Descansar también es progresar.
        </Notice>
      )}

      <section>
        <SectionTitle kicker={`${formatDay(today, { weekday: "long", month: "short", day: "numeric" })} · se reinicia a medianoche`} title="Misiones diarias" />
        <div className="grid gap-3 md:grid-cols-2">{daily.map((m, i) => <MissionCard key={m.id} m={m} index={m.category === "bonus" ? undefined : i} />)}</div>
      </section>

      <section>
        <SectionTitle kicker={`Semana del ${formatDay(ws)} al ${formatDay(addDays(ws, 6))} · ${daysLeft === 0 ? "último día" : `quedan ${daysLeft + 1} días`}`} title="Misiones semanales" />
        <div className="grid gap-3 md:grid-cols-2">{weekly.map((m) => <MissionCard key={m.id} m={m} />)}</div>
      </section>

      <section>
        <SectionTitle kicker="Rotan cada lunes · elegidas para tu objetivo" title="Misiones especiales y desafíos" />
        <div className="grid gap-3 md:grid-cols-2">{special.map((m) => <MissionCard key={m.id} m={m} />)}</div>
      </section>

      <section>
        <SectionTitle kicker="Histórico" title="Historial de misiones del cazador" />
        <Panel className="grid grid-cols-2 gap-5 sm:grid-cols-5">
          <Stat label="Misiones" value={fmt(record.claimed)} sub="reclamadas" />
          <Stat label="Días impecables" value={fmt(record.perfectDays)} sub="todas las diarias superadas" />
          <Stat label="Racha impecable" value={fmt(record.perfectDayStreak)} sub="días seguidos" />
          <Stat label="Semanas perfectas" value={fmt(record.perfectWeeks)} />
          <Stat label="Especiales" value={fmt(record.specials)} sub="desafíos superados" />
        </Panel>
      </section>

      <Notice tone="info" title="Progresión segura">
        El SISTEMA nunca recompensa el ejercicio excesivo, la deshidratación, las dietas extremas ni entrenar lesionado. La XP de entrenamiento se limita a dos sesiones recompensadas al día, la XP de cardio y movilidad tiene límites diarios, la misión de calorías nunca cuenta comer por debajo de tu rango, un mal control de recuperación convierte el entrenamiento en recuperación activa y los días de descanso dan XP con los controles de recuperación.
      </Notice>
    </div>
  );
}
