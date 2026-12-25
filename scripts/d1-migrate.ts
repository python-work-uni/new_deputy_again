import { loadMigrations, splitSqlStatements } from "../src/lib/schema";
import type { SqlDatabase } from "../src/lib/sql";
import { withLocalD1Database } from "./local-d1";
import { withRemoteD1Database } from "./d1-remote";

async function applyPendingMigrations(db: SqlDatabase): Promise<void> {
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
  let appliedCount = 0;

  for (const migration of loadMigrations()) {
    if (applied.has(migration.name)) continue;
    const statements = splitSqlStatements(migration.sql).map((statement) => db.prepare(statement));
    await db.batch([
      ...statements,
      db
        .prepare("INSERT INTO migrations (name, applied_at) VALUES (?, ?)")
        .bind(migration.name, new Date().toISOString()),
    ]);
    appliedCount += 1;
    console.log(`Applied migration ${migration.name}`);
  }
  console.log(
    appliedCount === 0
      ? "D1 schema is already up to date"
      : `Applied ${appliedCount} migration(s) to D1`,
  );
}

function parseTarget(): "local" | "remote" {
  const args = process.argv.slice(2);
  const local = args.includes("--local");
  const remote = args.includes("--remote");
  const unknown = args.filter((arg) => arg !== "--local" && arg !== "--remote");
  if (unknown.length > 0 || local === remote) {
    throw new Error("Usage: tsx scripts/d1-migrate.ts --local|--remote");
  }
  return local ? "local" : "remote";
}

async function main(): Promise<void> {
  const target = parseTarget();
  if (target === "local") {
    await withLocalD1Database((db) => applyPendingMigrations(db));
  } else {
    await withRemoteD1Database((db) => applyPendingMigrations(db));
  }
}

main().catch((error: unknown) => {
  console.error(
    `D1 migration failed: ${error instanceof Error ? error.message : "unexpected error"}`,
  );
  process.exitCode = 1;
});
