import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";
import { syncExerciseLibrary } from "./library";

type DB = BetterSQLite3Database<typeof schema>;

const globalForDb = globalThis as unknown as { __hunterDb?: DB };

function createDb(): DB {
  const file = process.env.DATABASE_PATH ?? "./storage/hunter.db";
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  // Apply pending migrations on first use so a fresh checkout just works.
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  syncExerciseLibrary(db);
  return db;
}

export const db: DB = globalForDb.__hunterDb ?? (globalForDb.__hunterDb = createDb());
export { schema };
