import fs from "node:fs";
import path from "node:path";
import { createNodeSqlDatabase, closeNodeSqlDatabase } from "./node-sql";
import { migrateDatabase } from "./schema";
import { seedDatabaseIfEmpty } from "./seed";
import type { SqlDatabase } from "./sql";

interface DbGlobals {
  __harbourlineDb?: SqlDatabase;
  __harbourlineDbPath?: string;
  __harbourlineDbPromise?: Promise<SqlDatabase>;
  __harbourlineDbPromisePath?: string;
}

const globalForDb = globalThis as unknown as DbGlobals;

export function getDatabasePath(): string {
  const override = process.env.DATABASE_PATH;
  if (override && override.trim().length > 0) {
    return path.resolve(override.trim());
  }
  return path.join(process.cwd(), "data", "harbourline.db");
}

function resetCache(): void {
  if (globalForDb.__harbourlineDb) {
    closeNodeSqlDatabase(globalForDb.__harbourlineDb);
  }
  globalForDb.__harbourlineDb = undefined;
  globalForDb.__harbourlineDbPath = undefined;
  globalForDb.__harbourlineDbPromise = undefined;
  globalForDb.__harbourlineDbPromisePath = undefined;
}

async function openAndPrepare(dbPath: string): Promise<SqlDatabase> {
  const db = createNodeSqlDatabase(dbPath);
  try {
    await migrateDatabase(db);
    await seedDatabaseIfEmpty(db);
    return db;
  } catch (error) {
    closeNodeSqlDatabase(db);
    throw error;
  }
}

/** Get the shared server-side SQLite connection, auto-migrating and auto-seeding on first run. */
export async function getDb(): Promise<SqlDatabase> {
  const dbPath = getDatabasePath();
  if (globalForDb.__harbourlineDb && globalForDb.__harbourlineDbPath === dbPath) {
    return globalForDb.__harbourlineDb;
  }
  if (
    globalForDb.__harbourlineDbPromise &&
    globalForDb.__harbourlineDbPromisePath === dbPath
  ) {
    return globalForDb.__harbourlineDbPromise;
  }
  resetCache();
  const promise = openAndPrepare(dbPath).then((db) => {
    if (globalForDb.__harbourlineDbPromise === promise) {
      globalForDb.__harbourlineDb = db;
      globalForDb.__harbourlineDbPath = dbPath;
      globalForDb.__harbourlineDbPromise = undefined;
      globalForDb.__harbourlineDbPromisePath = undefined;
    }
    return db;
  });
  globalForDb.__harbourlineDbPromise = promise;
  globalForDb.__harbourlineDbPromisePath = dbPath;
  return promise;
}

/** Drop the SQLite file and recreate/seed a deterministic baseline. */
export async function resetDatabase(dbPath: string = getDatabasePath()): Promise<string> {
  if (globalForDb.__harbourlineDbPromise) {
    try {
      await globalForDb.__harbourlineDbPromise;
    } catch {
      // Ignore prior open failures while resetting.
    }
  }
  resetCache();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    fs.rmSync(`${dbPath}${suffix}`, { force: true });
  }
  const db = await openAndPrepare(dbPath);
  closeNodeSqlDatabase(db);
  return dbPath;
}
