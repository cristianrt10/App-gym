import type { HunterAggregate } from "./stats";
import { RANKS } from "./levels";

export type AchievementDef = {
  code: string;
  title: string;
  description: string;
  category: "training" | "progression" | "nutrition" | "cardio" | "recovery" | "consistency" | "transformation";
  tier: "bronze" | "silver" | "gold" | "legendary";
  xp: number;
  progress: (s: HunterAggregate) => { current: number; target: number };
};

const rankIdx = (r: string) => RANKS.indexOf(r as (typeof RANKS)[number]);

export const ACHIEVEMENTS: AchievementDef[] = [
  { code: "FIRST_WORKOUT", title: "First Workout", description: "Complete your first workout.", category: "training", tier: "bronze", xp: 50, progress: (s) => ({ current: s.workouts, target: 1 }) },
  { code: "WORKOUTS_10", title: "Dungeon Regular", description: "Complete 10 workouts.", category: "training", tier: "bronze", xp: 100, progress: (s) => ({ current: s.workouts, target: 10 }) },
  { code: "WORKOUTS_50", title: "Seasoned Raider", description: "Complete 50 workouts.", category: "training", tier: "silver", xp: 300, progress: (s) => ({ current: s.workouts, target: 50 }) },
  { code: "WORKOUTS_100", title: "100 Workouts", description: "Complete 100 workouts.", category: "training", tier: "gold", xp: 600, progress: (s) => ({ current: s.workouts, target: 100 }) },
  { code: "FIRST_PR", title: "First Personal Record", description: "Beat a previous best on any exercise.", category: "training", tier: "bronze", xp: 75, progress: (s) => ({ current: s.prs, target: 1 }) },
  { code: "PR_25", title: "Record Breaker", description: "Set 25 personal records.", category: "training", tier: "silver", xp: 300, progress: (s) => ({ current: s.prs, target: 25 }) },
  { code: "VOLUME_10T", title: "Ten Tonnes", description: "Lift 10,000 kg of total volume.", category: "training", tier: "bronze", xp: 100, progress: (s) => ({ current: Math.round(s.totalVolume), target: 10_000 }) },
  { code: "VOLUME_100T", title: "Iron Mountain", description: "Lift 100,000 kg of total volume.", category: "training", tier: "gold", xp: 500, progress: (s) => ({ current: Math.round(s.totalVolume), target: 100_000 }) },
  { code: "ALL_MUSCLES", title: "Balanced Build", description: "Train all 11 muscle groups.", category: "training", tier: "silver", xp: 150, progress: (s) => ({ current: s.musclesTrained, target: 11 }) },
  { code: "XP_1000", title: "First 1,000 XP", description: "Earn 1,000 total XP.", category: "progression", tier: "bronze", xp: 50, progress: (s) => ({ current: s.totalXp, target: 1000 }) },
  { code: "XP_10000", title: "Awakened", description: "Earn 10,000 total XP.", category: "progression", tier: "silver", xp: 250, progress: (s) => ({ current: s.totalXp, target: 10_000 }) },
  { code: "XP_50000", title: "Ascendant", description: "Earn 50,000 total XP.", category: "progression", tier: "gold", xp: 750, progress: (s) => ({ current: s.totalXp, target: 50_000 }) },
  { code: "RANK_D", title: "D-Rank Promotion", description: "Reach D rank.", category: "progression", tier: "bronze", xp: 100, progress: (s) => ({ current: Math.max(0, rankIdx(s.rank)), target: 1 }) },
  { code: "RANK_C", title: "C-Rank Promotion", description: "Reach C rank.", category: "progression", tier: "silver", xp: 200, progress: (s) => ({ current: Math.max(0, rankIdx(s.rank)), target: 2 }) },
  { code: "RANK_B", title: "B-Rank Promotion", description: "Reach B rank.", category: "progression", tier: "gold", xp: 400, progress: (s) => ({ current: Math.max(0, rankIdx(s.rank)), target: 3 }) },
  { code: "RANK_S", title: "S-Rank Hunter", description: "Reach S rank.", category: "progression", tier: "legendary", xp: 1000, progress: (s) => ({ current: Math.max(0, rankIdx(s.rank)), target: 5 }) },
  { code: "STRENGTH_MASTER", title: "Strength Master", description: "Reach STR level 20.", category: "progression", tier: "gold", xp: 400, progress: (s) => ({ current: s.attrLevels.STR ?? 1, target: 20 }) },
  { code: "STREAK_7", title: "Seven-Day Streak", description: "Stay active 7 days in a row (rest-day check-ins count).", category: "consistency", tier: "bronze", xp: 100, progress: (s) => ({ current: s.longestStreak, target: 7 }) },
  { code: "STREAK_30", title: "Unbroken", description: "Reach a 30-day streak.", category: "consistency", tier: "gold", xp: 500, progress: (s) => ({ current: s.longestStreak, target: 30 }) },
  { code: "CONSISTENCY_HUNTER", title: "Consistency Hunter", description: "Claim 50 missions.", category: "consistency", tier: "silver", xp: 250, progress: (s) => ({ current: s.missionsClaimed, target: 50 }) },
  { code: "PROTEIN_MASTER", title: "Protein Master", description: "Hit your protein target on 14 days.", category: "nutrition", tier: "silver", xp: 200, progress: (s) => ({ current: s.proteinDays, target: 14 }) },
  { code: "FIRST_MEAL", title: "Fuel Logged", description: "Log your first meal.", category: "nutrition", tier: "bronze", xp: 25, progress: (s) => ({ current: s.mealsLogged, target: 1 }) },
  { code: "CARDIO_SPECIALIST", title: "Cardio Specialist", description: "Log 600 minutes of cardio.", category: "cardio", tier: "silver", xp: 250, progress: (s) => ({ current: Math.round(s.cardioMinutes), target: 600 }) },
  { code: "MOBILITY_ADEPT", title: "Fluid Motion", description: "Log 300 minutes of mobility work.", category: "cardio", tier: "silver", xp: 200, progress: (s) => ({ current: Math.round(s.mobilityMinutes), target: 300 }) },
  { code: "RECOVERY_SAGE", title: "Recovery Sage", description: "Log 21 recovery check-ins.", category: "recovery", tier: "silver", xp: 200, progress: (s) => ({ current: s.recoveryDays, target: 21 }) },
  { code: "TRANSFORMATION_BEGINS", title: "Transformation Begins", description: "Record your first body measurement.", category: "transformation", tier: "bronze", xp: 25, progress: (s) => ({ current: s.measurements, target: 1 }) },
  { code: "FIRST_PHOTO", title: "Before Picture", description: "Upload your first progress photo.", category: "transformation", tier: "bronze", xp: 25, progress: (s) => ({ current: s.photos, target: 1 }) },
];

export const TIER_COLOR: Record<AchievementDef["tier"], string> = {
  bronze: "#d6a77a",
  silver: "#cbd5e1",
  gold: "#fbbf24",
  legendary: "#c084fc",
};
