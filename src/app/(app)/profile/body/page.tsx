import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { userToday } from "@/lib/queries";
import { addDays, formatDay, weekStart } from "@/lib/utils/date";
import { PageHeader, Panel, SectionTitle, EmptyState } from "@/components/ui";
import { BarSeries, LineSeries } from "@/components/charts";
import { MeasurementForm, MeasurementRowDelete } from "./measurement-form";
import { PhotoSection } from "./photos";

export const metadata = { title: "Transformación corporal" };

export default async function BodyPage() {
  const user = await requireUser();
  const today = userToday(user.profile);
  const ms = db.select().from(schema.bodyMeasurements).where(eq(schema.bodyMeasurements.userId, user.id)).orderBy(asc(schema.bodyMeasurements.day), asc(schema.bodyMeasurements.createdAt)).all();
  const weight = ms.filter((m) => m.weightKg != null).map((m) => ({ label: formatDay(m.day), value: m.weightKg }));
  const fat = ms.filter((m) => m.bodyFatPct != null).map((m) => ({ label: formatDay(m.day), value: m.bodyFatPct }));
  const photos = db.select().from(schema.progressPhotos).where(eq(schema.progressPhotos.userId, user.id)).orderBy(desc(schema.progressPhotos.day)).all();

  // Weekly training frequency, last 10 weeks
  const ws = weekStart(today);
  const from = addDays(ws, -63);
  const sessions = db.select({ day: schema.workoutSessions.day, vol: schema.workoutSessions.totalVolume }).from(schema.workoutSessions)
    .where(and(eq(schema.workoutSessions.userId, user.id), eq(schema.workoutSessions.status, "completed"), gte(schema.workoutSessions.day, from))).all();
  const weeks = Array.from({ length: 10 }, (_, i) => addDays(from, i * 7));
  const freq = weeks.map((w) => ({ label: formatDay(w), value: sessions.filter((s) => s.day >= w && s.day <= addDays(w, 6)).length }));
  const volume = weeks.map((w) => ({ label: formatDay(w), value: Math.round(sessions.filter((s) => s.day >= w && s.day <= addDays(w, 6)).reduce((a, s) => a + s.vol, 0)) }));

  // Strength progression: top 3 exercises by number of records
  const top = db.select({ exerciseId: schema.personalRecords.exerciseId, n: sql<number>`count(*)`, name: schema.exercises.name })
    .from(schema.personalRecords).innerJoin(schema.exercises, eq(schema.exercises.id, schema.personalRecords.exerciseId))
    .where(and(eq(schema.personalRecords.userId, user.id), sql`${schema.personalRecords.weightKg} > 0`))
    .groupBy(schema.personalRecords.exerciseId).orderBy(desc(sql`count(*)`)).limit(3).all();
  const strength = top.map((t) => ({
    name: t.name,
    data: db.select().from(schema.personalRecords).where(and(eq(schema.personalRecords.userId, user.id), eq(schema.personalRecords.exerciseId, t.exerciseId)))
      .orderBy(asc(schema.personalRecords.achievedAt)).all().map((r) => ({ label: r.achievedAt.toLocaleDateString("es-ES", { month: "short", day: "numeric" }), value: Math.round(r.e1rm * 10) / 10 })),
  }));
  const colors = ["#a78bfa", "#60a5fa", "#f472b6"];

  return (
    <div className="space-y-6">
      <PageHeader kicker="Seguimiento de transformación" title="Transformación corporal" subtitle="Sigue tu peso, grasa corporal, medidas y fotos junto a tu fuerza y frecuencia de entrenamiento." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel glow>
          <SectionTitle kicker="Nuevo registro" title="Registrar medidas" />
          <MeasurementForm />
        </Panel>
        <div className="space-y-6 lg:col-span-2">
          <Panel>
            <SectionTitle kicker="Historial" title="Peso corporal" action={weight.length > 1 ? <span className="font-mono text-xs text-muted">{(weight.at(-1)!.value! - weight[0].value!).toFixed(1)} kg en total</span> : undefined} />
            {weight.length ? <LineSeries data={weight} unit="kg" height={200} /> : <p className="text-sm text-muted">Aún no hay registros de peso.</p>}
          </Panel>
          <Panel>
            <SectionTitle kicker="Historial" title="Grasa corporal %" />
            {fat.length ? <LineSeries data={fat} unit="%" color="#f472b6" height={180} /> : <p className="text-sm text-muted">Opcional: añade estimaciones de grasa corporal para ver la tendencia.</p>}
          </Panel>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <SectionTitle kicker="Estadísticas semanales" title="Entrenamientos por semana" />
          <BarSeries data={freq} unit="workouts" />
        </Panel>
        <Panel>
          <SectionTitle kicker="Estadísticas semanales" title="Volumen por semana (kg)" />
          <BarSeries data={volume} unit="kg" color="#3b82f6" />
        </Panel>
      </div>

      <Panel>
        <SectionTitle kicker="Strength progression" title="Estimated 1RM — most improved lifts" />
        {strength.length === 0 ? <p className="text-sm text-muted">Las gráficas de fuerza aparecen cuando registras ejercicios con peso en varias sesiones.</p> : (
          <div className="grid gap-6 md:grid-cols-3">
            {strength.map((s, i) => (
              <div key={s.name}><div className="mb-2 text-sm font-medium">{s.name}</div><LineSeries data={s.data} unit="kg" color={colors[i]} height={150} /></div>
            ))}
          </div>
        )}
      </Panel>

      <Panel>
        <SectionTitle kicker="Fotos de progreso · privadas" title="Comparativa de fotos" />
        <PhotoSection photos={photos.map((p) => ({ id: p.id, day: p.day, path: p.filePath, pose: p.pose, note: p.note }))} />
      </Panel>

      <Panel>
        <SectionTitle kicker="Registro" title="Historial de medidas" />
        {ms.length === 0 ? <EmptyState title="Aún no hay medidas" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="font-mono text-[10px] uppercase tracking-wider text-dim"><tr><th className="py-2 text-left">Día</th><th>Peso</th><th>% GC</th><th>Cintura</th><th>Pecho</th><th>Brazo</th><th>Muslo</th><th>Cadera</th><th /></tr></thead>
              <tbody>
                {[...ms].reverse().map((m) => (
                  <tr key={m.id} className="border-t border-line text-center">
                    <td className="py-2 text-left text-muted">{formatDay(m.day, { month: "short", day: "numeric", year: "numeric" })}</td>
                    {[m.weightKg, m.bodyFatPct, m.waistCm, m.chestCm, m.armCm, m.thighCm, m.hipsCm].map((v, i) => <td key={i}>{v ?? "—"}</td>)}
                    <td><MeasurementRowDelete id={m.id} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
