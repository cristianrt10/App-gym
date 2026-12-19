/**
 * Initialises the database: applies migrations and syncs the built-in exercise library.
 * Safe to run repeatedly. (Both also happen automatically on the app's first DB access.)
 */
import { sql } from "drizzle-orm";
import { db, schema } from "../src/lib/db";

const count = db.select({ c: sql<number>`count(*)` }).from(schema.exercises).get()?.c ?? 0;
console.log(`✓ Database ready — ${count} exercises in the library.`);
