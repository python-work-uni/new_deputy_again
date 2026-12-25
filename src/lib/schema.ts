import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { SqlDatabase } from "./sql";

export interface Migration {
  name: string;
  sql: string;
}

const MIGRATION_FILE_PATTERN = /^\d{3}_[a-z0-9_]+\.sql$/;

function resolveMigrationsDir(): string {
  const cwdDir = path.join(process.cwd(), "migrations");
  if (fs.existsSync(cwdDir)) return cwdDir;
  try {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const repoDir = path.resolve(here, "../../migrations");
    if (fs.existsSync(repoDir)) return repoDir;
  } catch {
    // Fall through to cwd path.
  }
  return cwdDir;
}

/** Split a D1-compatible SQL script into individual statements. */
export function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = "";
  let index = 0;
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;
  let inBlockComment = false;

  while (index < sql.length) {
    const char = sql[index];
    const next = sql[index + 1];

    if (inLineComment) {
      current += char;
      if (char === "\n") inLineComment = false;
      index += 1;
      continue;
    }
    if (inBlockComment) {
      current += char;
      if (char === "*" && next === "/") {
        current += next;
        index += 2;
        inBlockComment = false;
        continue;
      }
      index += 1;
      continue;
    }
    if (inSingle) {
      current += char;
      if (char === "'" && next === "'") {
        current += next;
        index += 2;
        continue;
      }
      if (char === "'") inSingle = false;
      index += 1;
      continue;
    }
    if (inDouble) {
      current += char;
      if (char === '"' && next === '"') {
        current += next;
        index += 2;
        continue;
      }
      if (char === '"') inDouble = false;
      index += 1;
      continue;
    }

    if (char === "-" && next === "-") {
      current += char + next;
      index += 2;
      inLineComment = true;
      continue;
    }
    if (char === "/" && next === "*") {
      current += char + next;
      index += 2;
      inBlockComment = true;
      continue;
    }
    if (char === "'") {
      inSingle = true;
      current += char;
      index += 1;
      continue;
    }
    if (char === '"') {
      inDouble = true;
      current += char;
      index += 1;
      continue;
    }
    if (char === ";") {
      const trimmed = current.trim();
      if (trimmed.length > 0) statements.push(trimmed);
      current = "";
      index += 1;
      continue;
    }
    current += char;
    index += 1;
  }

  const trailing = current.trim();
  if (trailing.length > 0) statements.push(trailing);
  return statements;
}

export function loadMigrations(dir: string = resolveMigrationsDir()): Migration[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => MIGRATION_FILE_PATTERN.test(name))
    .sort()
    .map((file) => ({
      name: file.replace(/\.sql$/, ""),
      sql: fs.readFileSync(path.join(dir, file), "utf8"),
    }));
}

export const MIGRATIONS: Migration[] = loadMigrations();

/** Apply pending migrations in order, atomically recording each migration. */
export async function migrateDatabase(db: SqlDatabase): Promise<void> {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        applied_at TEXT NOT NULL
      )`,
    )
    .run();
  const appliedRows = await db.prepare("SELECT name FROM migrations").all<{ name: string }>();
  const applied = new Set(appliedRows.map((row) => String(row.name)));
  const migrations = loadMigrations();

  for (const migration of migrations) {
    if (applied.has(migration.name)) continue;
    const statements = splitSqlStatements(migration.sql);
    const batch = [
      ...statements.map((statement) => db.prepare(statement)),
      db
        .prepare("INSERT INTO migrations (name, applied_at) VALUES (?, ?)")
        .bind(migration.name, new Date().toISOString()),
    ];
    await db.batch(batch);
  }
}
