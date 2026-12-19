import type { HunterAggregate } from "./stats";
import { RANKS } from "./levels";

export type AchievementDef = {
  code: string;
  title: string;
  description: string;
  category: "training" | "progression" | "missions" | "nutrition" | "cardio" | "recovery" | "consistency" | "transformation";
  tier: "bronze" | "silver" | "gold" | "legendary";
  xp: number;
  progress: (s: HunterAggregate) => { current: number; target: number };
  /** Cosmetic hunter title awarded with the trophy. */
  titleReward?: string;
  /** Hidden in the trophy room (shown as ???) until unlocked. */
  secret?: boolean;
};

export const ACHIEVEMENT_CATEGORIES = ["training", "progression", "missions", "consistency", "nutrition", "cardio", "recovery", "transformation"] as const;

const rankIdx = (r: string) => RANKS.indexOf(r as (typeof RANKS)[number]);

export const ACHIEVEMENTS: AchievementDef[] = [
  { code: "FIRST_WORKOUT", title: "Primer entrenamiento", description: "Completa tu primer entrenamiento.", category: "training", tier: "bronze", xp: 50, progress: (s) => ({ current: s.workouts, target: 1 }) },
  { code: "WORKOUTS_10", title: "Habitual de la mazmorra", description: "Completa 10 entrenamientos.", category: "training", tier: "bronze", xp: 100, progress: (s) => ({ current: s.workouts, target: 10 }) },
  { code: "WORKOUTS_50", title: "Asaltante veterano", description: "Completa 50 entrenamientos.", category: "training", tier: "silver", xp: 300, progress: (s) => ({ current: s.workouts, target: 50 }) },
  { code: "WORKOUTS_100", title: "100 entrenamientos", description: "Completa 100 entrenamientos.", category: "training", tier: "gold", xp: 600, progress: (s) => ({ current: s.workouts, target: 100 }) },
  { code: "FIRST_PR", title: "Primer récord personal", description: "Supera una marca anterior en cualquier ejercicio.", category: "training", tier: "bronze", xp: 75, progress: (s) => ({ current: s.prs, target: 1 }) },
  { code: "PR_25", title: "Rompe récords", description: "Bate 25 récords personales.", category: "training", tier: "silver", xp: 300, progress: (s) => ({ current: s.prs, target: 25 }) },
  { code: "VOLUME_10T", title: "Diez toneladas", description: "Levanta 10.000 kg de volumen total.", category: "training", tier: "bronze", xp: 100, progress: (s) => ({ current: Math.round(s.totalVolume), target: 10_000 }) },
  { code: "VOLUME_100T", title: "Montaña de hierro", description: "Levanta 100.000 kg de volumen total.", category: "training", tier: "gold", xp: 500, progress: (s) => ({ current: Math.round(s.totalVolume), target: 100_000 }) },
  { code: "ALL_MUSCLES", title: "Físico equilibrado", description: "Entrena los 11 grupos musculares.", category: "training", tier: "silver", xp: 150, progress: (s) => ({ current: s.musclesTrained, target: 11 }) },
  { code: "XP_1000", title: "Primeros 1.000 XP", description: "Gana 1.000 XP en total.", category: "progression", tier: "bronze", xp: 50, progress: (s) => ({ current: s.totalXp, target: 1000 }) },
  { code: "XP_10000", title: "Despertado", description: "Gana 10.000 XP en total.", category: "progression", tier: "silver", xp: 250, progress: (s) => ({ current: s.totalXp, target: 10_000 }) },
  { code: "XP_50000", title: "Ascendido", description: "Gana 50.000 XP en total.", category: "progression", tier: "gold", xp: 750, progress: (s) => ({ current: s.totalXp, target: 50_000 }) },
  { code: "RANK_D", title: "Ascenso a rango D", description: "Alcanza el rango D.", category: "progression", tier: "bronze", xp: 100, progress: (s) => ({ current: Math.max(0, rankIdx(s.rank)), target: 1 }) },
  { code: "RANK_C", title: "Ascenso a rango C", description: "Alcanza el rango C.", category: "progression", tier: "silver", xp: 200, progress: (s) => ({ current: Math.max(0, rankIdx(s.rank)), target: 2 }) },
  { code: "RANK_B", title: "Ascenso a rango B", description: "Alcanza el rango B.", category: "progression", tier: "gold", xp: 400, progress: (s) => ({ current: Math.max(0, rankIdx(s.rank)), target: 3 }) },
  { code: "RANK_S", title: "Cazador de rango S", description: "Alcanza el rango S.", category: "progression", tier: "legendary", xp: 1000, titleReward: "Rango S", progress: (s) => ({ current: Math.max(0, rankIdx(s.rank)), target: 5 }) },
  { code: "STRENGTH_MASTER", title: "Maestro de la fuerza", description: "Llega a nivel 20 de FUE.", category: "progression", tier: "gold", xp: 400, titleReward: "Puño de Hierro", progress: (s) => ({ current: s.attrLevels.STR ?? 1, target: 20 }) },
  { code: "STREAK_7", title: "Racha de siete días", description: "Mantente activo 7 días seguidos (los registros en días de descanso cuentan).", category: "consistency", tier: "bronze", xp: 100, progress: (s) => ({ current: s.longestStreak, target: 7 }) },
  { code: "STREAK_30", title: "Inquebrantable", description: "Alcanza una racha de 30 días.", category: "consistency", tier: "gold", xp: 500, titleReward: "El Inquebrantable", progress: (s) => ({ current: s.longestStreak, target: 30 }) },
  { code: "CONSISTENCY_HUNTER", title: "Cazador constante", description: "Reclama 50 misiones.", category: "missions", tier: "silver", xp: 250, progress: (s) => ({ current: s.missionsClaimed, target: 50 }) },
  { code: "PROTEIN_MASTER", title: "Maestro de la proteína", description: "Cumple tu objetivo de proteína 14 días.", category: "nutrition", tier: "silver", xp: 200, progress: (s) => ({ current: s.proteinDays, target: 14 }) },
  { code: "FIRST_MEAL", title: "Combustible registrado", description: "Registra tu primera comida.", category: "nutrition", tier: "bronze", xp: 25, progress: (s) => ({ current: s.mealsLogged, target: 1 }) },
  { code: "CARDIO_SPECIALIST", title: "Especialista en cardio", description: "Registra 600 minutos de cardio.", category: "cardio", tier: "silver", xp: 250, progress: (s) => ({ current: Math.round(s.cardioMinutes), target: 600 }) },
  { code: "MOBILITY_ADEPT", title: "Movimiento fluido", description: "Registra 300 minutos de movilidad.", category: "cardio", tier: "silver", xp: 200, progress: (s) => ({ current: Math.round(s.mobilityMinutes), target: 300 }) },
  { code: "RECOVERY_SAGE", title: "Sabio de la recuperación", description: "Registra 21 controles de recuperación.", category: "recovery", tier: "silver", xp: 200, progress: (s) => ({ current: s.recoveryDays, target: 21 }) },
  { code: "TRANSFORMATION_BEGINS", title: "Empieza la transformación", description: "Registra tu primera medida corporal.", category: "transformation", tier: "bronze", xp: 25, progress: (s) => ({ current: s.measurements, target: 1 }) },
  { code: "FIRST_PHOTO", title: "La foto del antes", description: "Sube tu primera foto de progreso.", category: "transformation", tier: "bronze", xp: 25, progress: (s) => ({ current: s.photos, target: 1 }) },
  // Training — volume
  { code: "WORKOUTS_250", title: "Conquistador de mazmorras", description: "Completa 250 entrenamientos.", category: "training", tier: "legendary", xp: 1000, titleReward: "Conquistador", progress: (s) => ({ current: s.workouts, target: 250 }) },
  { code: "PR_100", title: "Rompelímites", description: "Bate 100 récords personales.", category: "training", tier: "gold", xp: 600, titleReward: "Rompelímites", progress: (s) => ({ current: s.prs, target: 100 }) },
  // Progression — ranks and attributes
  { code: "RANK_A", title: "Ascenso a rango A", description: "Alcanza el rango A.", category: "progression", tier: "gold", xp: 600, progress: (s) => ({ current: Math.max(0, rankIdx(s.rank)), target: 4 }) },
  { code: "RANK_SS", title: "Cazador de rango SS", description: "Alcanza el rango SS.", category: "progression", tier: "legendary", xp: 1500, titleReward: "Inferno", progress: (s) => ({ current: Math.max(0, rankIdx(s.rank)), target: 6 }) },
  { code: "RANK_NATIONAL", title: "Cazador de nivel nacional", description: "Alcanza el rango más alto del SISTEMA.", category: "progression", tier: "legendary", xp: 2500, titleReward: "Monarca", progress: (s) => ({ current: Math.max(0, rankIdx(s.rank)), target: 7 }) },
  { code: "VITALITY_MASTER", title: "Constitución de hierro", description: "Llega a nivel 20 de VIT.", category: "progression", tier: "gold", xp: 400, progress: (s) => ({ current: s.attrLevels.VIT ?? 1, target: 20 }) },
  { code: "ENDURANCE_MASTER", title: "Incansable", description: "Llega a nivel 20 de RES.", category: "progression", tier: "gold", xp: 400, progress: (s) => ({ current: s.attrLevels.END ?? 1, target: 20 }) },
  { code: "AGILITY_MASTER", title: "Paso de sombra", description: "Llega a nivel 20 de AGI.", category: "progression", tier: "gold", xp: 400, progress: (s) => ({ current: s.attrLevels.AGI ?? 1, target: 20 }) },
  { code: "DISCIPLINE_MASTER", title: "Voluntad férrea", description: "Llega a nivel 20 de DISC.", category: "progression", tier: "gold", xp: 400, progress: (s) => ({ current: s.attrLevels.DISC ?? 1, target: 20 }) },
  { code: "BALANCED_STATS", title: "La senda del Monarca", description: "Sube los cinco atributos a nivel 10.", category: "progression", tier: "legendary", xp: 800, titleReward: "El Despertado", secret: true, progress: (s) => ({ current: s.minAttributeLevel, target: 10 }) },
  { code: "ALL_MUSCLES_5", title: "Levántate", description: "Sube los 11 grupos musculares a nivel 5.", category: "training", tier: "gold", xp: 500, secret: true, progress: (s) => ({ current: s.minMuscleLevel, target: 5 }) },
  // Missions
  { code: "FIRST_MISSION", title: "Misión aceptada", description: "Reclama tu primera recompensa de misión.", category: "missions", tier: "bronze", xp: 25, progress: (s) => ({ current: s.missionsClaimed, target: 1 }) },
  { code: "MISSIONS_200", title: "Veterano de misiones", description: "Reclama 200 misiones.", category: "missions", tier: "gold", xp: 500, titleReward: "Veterano", progress: (s) => ({ current: s.missionsClaimed, target: 200 }) },
  { code: "PERFECT_DAY", title: "Día impecable", description: "Supera todas las misiones diarias en un mismo día.", category: "missions", tier: "bronze", xp: 75, progress: (s) => ({ current: s.perfectDays, target: 1 }) },
  { code: "PERFECT_DAYS_30", title: "Mes impecable", description: "Supera todas las misiones diarias durante 30 días.", category: "missions", tier: "gold", xp: 500, titleReward: "El Impecable", progress: (s) => ({ current: s.perfectDays, target: 30 }) },
  { code: "PERFECT_WEEK", title: "Semana perfecta", description: "Reclama todas las misiones semanales en una misma semana.", category: "missions", tier: "silver", xp: 250, progress: (s) => ({ current: s.perfectWeeks, target: 1 }) },
  { code: "SPECIALS_10", title: "Buscador de desafíos", description: "Completa 10 desafíos especiales.", category: "missions", tier: "silver", xp: 250, progress: (s) => ({ current: s.specialsClaimed, target: 10 }) },
  // Consistency
  { code: "STREAK_14", title: "Quincena de voluntad", description: "Alcanza una racha de 14 días.", category: "consistency", tier: "silver", xp: 200, progress: (s) => ({ current: s.longestStreak, target: 14 }) },
  { code: "STREAK_100", title: "El Inmortal", description: "Alcanza una racha de 100 días (los registros en días de descanso cuentan).", category: "consistency", tier: "legendary", xp: 1000, titleReward: "El Inmortal", progress: (s) => ({ current: s.longestStreak, target: 100 }) },
  // Cardio & recovery
  { code: "FIRST_CARDIO", title: "Primeros pasos", description: "Registra tus primeros 10 minutos de cardio.", category: "cardio", tier: "bronze", xp: 25, progress: (s) => ({ current: Math.round(s.cardioMinutes), target: 10 }) },
  { code: "CARDIO_3000", title: "Espíritu maratoniano", description: "Registra 3.000 minutos de cardio.", category: "cardio", tier: "gold", xp: 500, progress: (s) => ({ current: Math.round(s.cardioMinutes), target: 3000 }) },
  { code: "WISE_HUNTER", title: "Cazador sabio", description: "Registra 10 días de descanso planificados. Saber cuándo descansar es una fortaleza.", category: "recovery", tier: "silver", xp: 150, progress: (s) => ({ current: s.restDays, target: 10 }) },
  { code: "WELL_RESTED", title: "Bien descansado", description: "Duerme dentro de tu rango objetivo 14 noches.", category: "recovery", tier: "silver", xp: 150, progress: (s) => ({ current: s.sleepNights, target: 14 }) },
  { code: "SLEEP_60", title: "Caminante de sueños", description: "Duerme dentro de tu rango objetivo 60 noches.", category: "recovery", tier: "gold", xp: 400, titleReward: "Caminante de Sueños", progress: (s) => ({ current: s.sleepNights, target: 60 }) },
];

export const TIER_COLOR: Record<AchievementDef["tier"], string> = {
  bronze: "#d6a77a",
  silver: "#cbd5e1",
  gold: "#fbbf24",
  legendary: "#c084fc",
};

export const TIER_LABEL: Record<AchievementDef["tier"], string> = { bronze: "bronce", silver: "plata", gold: "oro", legendary: "legendario" };
export const CATEGORY_LABEL_ES: Record<(typeof ACHIEVEMENT_CATEGORIES)[number], string> = { training: "Entrenamiento", progression: "Progresión", missions: "Misiones", consistency: "Constancia", nutrition: "Nutrición", cardio: "Cardio", recovery: "Recuperación", transformation: "Transformación" };
export const TIER_ORDER: AchievementDef["tier"][] = ["bronze", "silver", "gold", "legendary"];

export function achievementProgress(a: AchievementDef, s: HunterAggregate) {
  const p = a.progress(s);
  return { ...p, ratio: p.target ? Math.min(1, p.current / p.target) : 0 };
}
