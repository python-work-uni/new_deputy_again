import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { migrateDatabase } from "./schema";
import { seedDatabaseIfEmpty } from "./seed";

interface DbGlobals {
  __harbourlineDb?: DatabaseSync;
  __harbourlineDbPath?: string;
}

const globalForDb = globalThis as unknown as DbGlobals;

export function getDatabasePath(): string {
  const override = process.env.DATABASE_PATH;
  if (override && override.trim().length > 0) {
    return path.resolve(override.trim());
  }
  return path.join(process.cwd(), "data", "harbourline.db");
}

export function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function openDatabase(dbPath: string = getDatabasePath()): DatabaseSync {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  migrateDatabase(db);
  return db;
}

/** Get the shared server-side SQLite connection, auto-migrating and auto-seeding on first run. */
export function getDb(): DatabaseSync {
  const dbPath = getDatabasePath();
  if (globalForDb.__harbourlineDb && globalForDb.__harbourlineDbPath === dbPath) {
    return globalForDb.__harbourlineDb;
  }
  if (globalForDb.__harbourlineDb) {
    try {
      globalForDb.__harbourlineDb.close();
    } catch {
      // Previous connection was already closed.
    }
  }
  const db = openDatabase(dbPath);
  seedDatabaseIfEmpty(db);
  globalForDb.__harbourlineDb = db;
  globalForDb.__harbourlineDbPath = dbPath;
  return db;
}

/** Drop the SQLite file and recreate/seed a deterministic baseline. */
export function resetDatabase(dbPath: string = getDatabasePath()): string {
  if (globalForDb.__harbourlineDb) {
    try {
      globalForDb.__harbourlineDb.close();
    } catch {
      // ignore
    }
    globalForDb.__harbourlineDb = undefined;
    globalForDb.__harbourlineDbPath = undefined;
  }
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    fs.rmSync(`${dbPath}${suffix}`, { force: true });
  }
  const db = openDatabase(dbPath);
  try {
    seedDatabaseIfEmpty(db);
  } finally {
    db.close();
  }
  return dbPath;
}
