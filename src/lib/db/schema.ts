import { sqliteTable, text, integer, real, uniqueIndex, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date());

/* ───────────────────────── Users & profile ───────────────────────── */

export const users = sqliteTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  isDemo: integer("is_demo", { mode: "boolean" }).notNull().default(false),
  createdAt: createdAt(),
});

export const profiles = sqliteTable("profiles", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  hunterName: text("hunter_name").notNull(),
  avatarPath: text("avatar_path"),
  onboarded: integer("onboarded", { mode: "boolean" }).notNull().default(false),
  age: integer("age"),
  sex: text("sex"), // "male" | "female" | "unspecified" — only used for calorie estimates
  heightCm: real("height_cm"),
  weightKg: real("weight_kg"),
  bodyFatPct: real("body_fat_pct"),
  experience: text("experience"), // beginner | intermediate | advanced
  goal: text("goal"), // hypertrophy | fat_loss | recomposition | strength | general | athletic
  trainingDays: text("training_days", { mode: "json" }).$type<number[]>().notNull().default(sql`'[]'`), // 0=Sun..6=Sat
  equipment: text("equipment", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  sessionMinutes: integer("session_minutes").default(60),
  injuries: text("injuries"),
  preferences: text("preferences"),
  activityLevel: text("activity_level").default("moderate"),
  timezone: text("timezone").notNull().default("UTC"),
  calorieTarget: integer("calorie_target"),
  proteinTarget: integer("protein_target"),
  carbTarget: integer("carb_target"),
  fatTarget: integer("fat_target"),
  stepTarget: integer("step_target").notNull().default(8000),
  sleepTargetHours: real("sleep_target_hours").notNull().default(8),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
});

/* ───────────────────────── Progression ───────────────────────── */

/** Cached aggregate — always derivable from xp_transactions. */
export const hunterStats = sqliteTable("hunter_stats", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  totalXp: integer("total_xp").notNull().default(0),
  level: integer("level").notNull().default(1),
  rank: text("rank").notNull().default("E"),
  streak: integer("streak").notNull().default(0),
  longestStreak: integer("longest_streak").notNull().default(0),
  lastActiveDate: text("last_active_date"),
});

export const attributes = sqliteTable(
  "attributes",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    key: text("key").notNull(), // STR | VIT | END | AGI | DISC
    xp: integer("xp").notNull().default(0),
  },
  (t) => [uniqueIndex("attr_user_key").on(t.userId, t.key)],
);

export const muscleProgress = sqliteTable(
  "muscle_progress",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    muscle: text("muscle").notNull(),
    xp: integer("xp").notNull().default(0),
    totalVolume: real("total_volume").notNull().default(0),
    totalSets: integer("total_sets").notNull().default(0),
    sessions: integer("sessions").notNull().default(0),
    bestE1rm: real("best_e1rm").notNull().default(0),
    lastTrainedAt: integer("last_trained_at", { mode: "timestamp_ms" }),
  },
  (t) => [uniqueIndex("muscle_user_key").on(t.userId, t.muscle)],
);

/**
 * Append-only XP ledger. `target` is HUNTER, an attribute key (STR…), or `muscle:<key>`.
 * `sourceKey` is unique per user+target so the same real-world event can never pay twice.
 */
export const xpTransactions = sqliteTable(
  "xp_transactions",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    target: text("target").notNull(),
    amount: integer("amount").notNull(),
    source: text("source").notNull(), // workout | mission | cardio | mobility | recovery | nutrition | pr | achievement | streak
    sourceKey: text("source_key").notNull(),
    day: text("day").notNull(), // YYYY-MM-DD (user local)
    description: text("description").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("xp_unique_source").on(t.userId, t.target, t.sourceKey),
    index("xp_user_day").on(t.userId, t.day),
  ],
);

export const systemEvents = sqliteTable(
  "system_events",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // level_up | rank_up | achievement | pr | mission | attribute_up
    title: text("title").notNull(),
    body: text("body").notNull(),
    meta: text("meta", { mode: "json" }).$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index("events_user").on(t.userId, t.createdAt)],
);

/* ───────────────────────── Training ───────────────────────── */

export const exercises = sqliteTable("exercises", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(), // strength | cardio | mobility
  primaryMuscles: text("primary_muscles", { mode: "json" }).$type<string[]>().notNull(),
  secondaryMuscles: text("secondary_muscles", { mode: "json" }).$type<string[]>().notNull(),
  equipment: text("equipment").notNull(),
  difficulty: text("difficulty").notNull(), // beginner | intermediate | advanced
  instructions: text("instructions", { mode: "json" }).$type<string[]>().notNull(),
  mistakes: text("mistakes", { mode: "json" }).$type<string[]>().notNull(),
  alternatives: text("alternatives", { mode: "json" }).$type<string[]>().notNull(),
  /** Verified demonstration video. Null until a real source is linked — never invented. */
  videoUrl: text("video_url"),
  isBodyweight: integer("is_bodyweight", { mode: "boolean" }).notNull().default(false),
  ownerId: text("owner_id").references(() => users.id, { onDelete: "cascade" }), // null = built-in
});

/** Per-user video link for any exercise (e.g. a coach's video the user trusts). */
export const exerciseMedia = sqliteTable(
  "exercise_media",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    exerciseId: text("exercise_id").notNull().references(() => exercises.id, { onDelete: "cascade" }),
    videoUrl: text("video_url").notNull(),
  },
  (t) => [uniqueIndex("media_user_ex").on(t.userId, t.exerciseId)],
);

export const routines = sqliteTable("routines", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  split: text("split").notNull().default("custom"),
  description: text("description"),
  source: text("source").notNull().default("custom"), // custom | template | ai
  aiRationale: text("ai_rationale"),
  scheduledDays: text("scheduled_days", { mode: "json" }).$type<number[]>().notNull().default(sql`'[]'`),
  createdAt: createdAt(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
});

export const routineExercises = sqliteTable("routine_exercises", {
  id: id(),
  routineId: text("routine_id").notNull().references(() => routines.id, { onDelete: "cascade" }),
  exerciseId: text("exercise_id").notNull().references(() => exercises.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  sets: integer("sets").notNull().default(3),
  repsMin: integer("reps_min").notNull().default(8),
  repsMax: integer("reps_max").notNull().default(12),
  weightKg: real("weight_kg"),
  restSec: integer("rest_sec").notNull().default(90),
  notes: text("notes"),
});

export const workoutSessions = sqliteTable(
  "workout_sessions",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    routineId: text("routine_id").references(() => routines.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    status: text("status").notNull().default("active"), // active | completed | abandoned
    startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
    completedAt: integer("completed_at", { mode: "timestamp_ms" }),
    day: text("day").notNull(),
    durationSec: integer("duration_sec"),
    totalVolume: real("total_volume").notNull().default(0),
    completedSets: integer("completed_sets").notNull().default(0),
    xpAwarded: integer("xp_awarded").notNull().default(0),
    perceivedEffort: integer("perceived_effort"),
    notes: text("notes"),
    /** Ordered plan snapshot: [{exerciseId, sets, repsMin, repsMax, weightKg, restSec}] */
    plan: text("plan", { mode: "json" })
      .$type<{ exerciseId: string; sets: number; repsMin: number; repsMax: number; weightKg: number | null; restSec: number; notes?: string | null }[]>()
      .notNull(),
  },
  (t) => [index("sessions_user").on(t.userId, t.startedAt)],
);

export const setLogs = sqliteTable(
  "set_logs",
  {
    id: id(),
    sessionId: text("session_id").notNull().references(() => workoutSessions.id, { onDelete: "cascade" }),
    exerciseId: text("exercise_id").notNull().references(() => exercises.id, { onDelete: "cascade" }),
    setIndex: integer("set_index").notNull(),
    reps: integer("reps").notNull(),
    weightKg: real("weight_kg").notNull().default(0),
    completed: integer("completed", { mode: "boolean" }).notNull().default(false),
    completedAt: integer("completed_at", { mode: "timestamp_ms" }),
    isPr: integer("is_pr", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [uniqueIndex("set_unique").on(t.sessionId, t.exerciseId, t.setIndex)],
);

export const personalRecords = sqliteTable(
  "personal_records",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    exerciseId: text("exercise_id").notNull().references(() => exercises.id, { onDelete: "cascade" }),
    e1rm: real("e1rm").notNull(),
    weightKg: real("weight_kg").notNull(),
    reps: integer("reps").notNull(),
    sessionId: text("session_id").references(() => workoutSessions.id, { onDelete: "set null" }),
    achievedAt: integer("achieved_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("pr_user_ex").on(t.userId, t.exerciseId)],
);

/** Cardio, mobility and step logs. */
export const activityLogs = sqliteTable(
  "activity_logs",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // cardio | mobility | steps
    subtype: text("subtype"), // run | walk | cycle | row | swim | stretching | yoga | mobility_flow
    durationMin: real("duration_min").notNull().default(0),
    distanceKm: real("distance_km"),
    steps: integer("steps"),
    day: text("day").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("activity_user_day").on(t.userId, t.day)],
);

/* ───────────────────────── Missions & achievements ───────────────────────── */

export const missions = sqliteTable(
  "missions",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    period: text("period").notNull(), // daily | weekly | special
    periodKey: text("period_key").notNull(), // YYYY-MM-DD for daily, YYYY-Www for weekly
    code: text("code").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    category: text("category").notNull(), // training | nutrition | cardio | mobility | recovery | consistency | strength
    xpReward: integer("xp_reward").notNull(),
    attribute: text("attribute"),
    target: real("target").notNull(),
    unit: text("unit").notNull(),
    status: text("status").notNull().default("active"), // active | claimed
    claimedAt: integer("claimed_at", { mode: "timestamp_ms" }),
  },
  (t) => [uniqueIndex("mission_unique").on(t.userId, t.periodKey, t.code)],
);

export const userAchievements = sqliteTable(
  "user_achievements",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    unlockedAt: integer("unlocked_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [uniqueIndex("ach_unique").on(t.userId, t.code)],
);

/* ───────────────────────── Nutrition ───────────────────────── */

export const nutritionEntries = sqliteTable(
  "nutrition_entries",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    mealType: text("meal_type").notNull(), // breakfast | lunch | dinner | snack
    name: text("name").notNull(),
    calories: real("calories").notNull(),
    protein: real("protein").notNull(),
    carbs: real("carbs").notNull(),
    fat: real("fat").notNull(),
    fiber: real("fiber").notNull().default(0),
    source: text("source").notNull(), // manual | food_db | ai_photo | ai_text
    items: text("items", { mode: "json" }).$type<
      { name: string; grams: number | null; quantity: string; calories: number; protein: number; carbs: number; fat: number; fiber: number }[]
    >(),
    aiNotes: text("ai_notes"),
    createdAt: createdAt(),
  },
  (t) => [index("nutrition_user_day").on(t.userId, t.day)],
);

/* ───────────────────────── Recovery & body ───────────────────────── */

export const recoveryLogs = sqliteTable(
  "recovery_logs",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    sleepHours: real("sleep_hours"),
    energy: integer("energy"), // 1-5
    soreness: integer("soreness"), // 1-5 (5 = very sore)
    recovery: integer("recovery"), // 1-5 perceived recovery
    isRestDay: integer("is_rest_day", { mode: "boolean" }).notNull().default(false),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("recovery_user_day").on(t.userId, t.day)],
);

export const bodyMeasurements = sqliteTable(
  "body_measurements",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    weightKg: real("weight_kg"),
    bodyFatPct: real("body_fat_pct"),
    waistCm: real("waist_cm"),
    chestCm: real("chest_cm"),
    armCm: real("arm_cm"),
    thighCm: real("thigh_cm"),
    hipsCm: real("hips_cm"),
    createdAt: createdAt(),
  },
  (t) => [index("body_user_day").on(t.userId, t.day)],
);

export const progressPhotos = sqliteTable("progress_photos", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  day: text("day").notNull(),
  filePath: text("file_path").notNull(),
  pose: text("pose").notNull().default("front"), // front | side | back
  note: text("note"),
  createdAt: createdAt(),
});

/* ───────────────────────── SYSTEM AI ───────────────────────── */

export const aiMessages = sqliteTable(
  "ai_messages",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // user | assistant
    content: text("content").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("ai_user").on(t.userId, t.createdAt)],
);
