import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { cleanupDir, makeTempDir, repoPath, repoRoot } from "./helpers.mjs";

// Shared Phase 7 acceptance helpers. Production code must not import this file.
// These helpers keep red-phase failures on clear contract assertions (missing
// file/script/interface) rather than on module-resolution stack traces.

export const PHASE7_REQUIRED_MIGRATIONS = [
  "001_phase1_foundation.sql",
  "002_phase2_rostering.sql",
  "003_phase3_timesheets.sql",
  "004_phase4_payroll.sql",
  "005_phase5_team.sql",
];

export const WORKER_PREVIEW_DEFAULT_PORT = 3109;

export function assertRepoFile(relPath, message) {
  const full = repoPath(relPath);
  assert.ok(
    existsSync(full),
    message ?? `Phase 7 requires ${relPath} to exist`,
  );
  return full;
}

export function readRepoText(relPath) {
  assertRepoFile(relPath);
  return readFileSync(repoPath(relPath), "utf8");
}

export function stripSqlComments(sql) {
  return String(sql)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/--[^\n]*/g, " ");
}

export function runTsxCheck(code, { env = {}, label = "tsx check", timeout = 120_000 } = {}) {
  const lines = String(code).split("\n");
  while (lines.length > 0 && lines[0].trim() === "") lines.shift();
  const imports = [];
  while (lines.length > 0 && /^import\s/.test(lines[0].trim())) {
    imports.push(lines.shift().trim());
  }
  const wrapped = `${imports.join("\n")}\n(async () => {\n${lines.join("\n")}\n})().catch((error) => {\n  console.error(error && error.stack ? error.stack : error);\n  process.exit(1);\n});\n`;
  const res = spawnSync("npx", ["tsx", "-e", wrapped], {
    cwd: repoRoot,
    env: { ...process.env, ...env },
    encoding: "utf8",
    timeout,
  });
  assert.equal(
    res.status,
    0,
    `${label} failed (status=${res.status}, signal=${res.signal}, error=${res.error})\nstdout:\n${res.stdout}\nstderr:\n${res.stderr}`,
  );
  return res;
}

export function runNpm(args, { env = {}, timeout = 120_000 } = {}) {
  const res = spawnSync("npm", args, {
    cwd: repoRoot,
    env: { ...process.env, ...env },
    encoding: "utf8",
    timeout,
  });
  return {
    status: res.status,
    signal: res.signal,
    stdout: res.stdout ?? "",
    stderr: res.stderr ?? "",
    error: res.error,
  };
}

export function cleanCloudflareEnv(env = process.env) {
  const out = { ...env };
  for (const key of Object.keys(out)) {
    if (/^(CLOUDFLARE_|CF_|WRANGLER_)/i.test(key)) delete out[key];
  }
  delete out.CLOUDFLARE_API_TOKEN;
  delete out.CLOUDFLARE_ACCOUNT_ID;
  return out;
}

export function collectFiles(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile()) out.push(full);
    }
  }
  return out.sort();
}

export function migrationFiles() {
  const dir = repoPath("migrations");
  assert.ok(existsSync(dir), "Phase 7 requires a migrations/ directory with D1-compatible SQL files");
  const files = readdirSync(dir)
    .filter((name) => /^\d{3}_[a-z0-9_]+\.sql$/.test(name))
    .sort();
  for (const required of PHASE7_REQUIRED_MIGRATIONS) {
    assert.ok(
      files.includes(required),
      `migrations/ must contain ${required} (found: ${files.join(", ")})`,
    );
  }
  return files;
}

export function createFreshMigratedDatabaseFile(dbPath) {
  const files = migrationFiles();
  const db = new DatabaseSync(dbPath);
  try {
    db.exec("PRAGMA foreign_keys = ON;");
    db.exec(
      `CREATE TABLE IF NOT EXISTS migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        applied_at TEXT NOT NULL
      )`,
    );
    for (const file of files) {
      const sql = readFileSync(path.join(repoPath("migrations"), file), "utf8");
      try {
        db.exec(sql);
        db.prepare("INSERT INTO migrations (name, applied_at) VALUES (?, ?)").run(
          file.replace(/\.sql$/, ""),
          new Date().toISOString(),
        );
      } catch (error) {
        assert.fail(`migration migrations/${file} must apply cleanly to a fresh SQLite database: ${error}`);
      }
    }
  } finally {
    db.close();
  }
  return dbPath;
}

export function createFreshMigratedTempDb(prefix = "harbourline-phase7-") {
  const dir = makeTempDir(prefix);
  const dbPath = path.join(dir, "fresh.sqlite");
  createFreshMigratedDatabaseFile(dbPath);
  return { dir, dbPath, cleanup: () => cleanupDir(dir) };
}

export function makeTempStateDir(prefix = "harbourline-worker-state-") {
  const dir = makeTempDir(prefix);
  mkdirSync(path.join(dir, "v3"), { recursive: true });
  return dir;
}

export function schemaEntries(db) {
  return db
    .prepare(
      `SELECT type, name, sql FROM sqlite_master
       WHERE type IN ('table', 'index')
         AND name NOT LIKE 'sqlite_%'
         AND name != 'migrations'
         AND sql IS NOT NULL
       ORDER BY type, name`,
    )
    .all()
    .map((row) => ({
      type: String(row.type),
      name: String(row.name),
      sql: String(row.sql).replace(/\s+/g, " ").trim(),
    }));
}

export function assertNoLiteralSecrets(text, label) {
  const patterns = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /\bAKIA[0-9A-Z]{16}\b/,
    /\bghp_[A-Za-z0-9]{20,}\b/,
    /\bsk_live_[A-Za-z0-9]{10,}\b/,
    /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
    /Bearer\s+[A-Za-z0-9._-]{20,}/,
  ];
  for (const pattern of patterns) {
    assert.doesNotMatch(text, pattern, `${label} must not contain a committed secret (${pattern})`);
  }
  assert.doesNotMatch(
    text,
    /CLOUDFLARE_API_TOKEN\s*[:=]\s*["'][^"']+["']/,
    `${label} must not contain a literal Cloudflare API token`,
  );
  assert.doesNotMatch(
    text,
    /accountId\s*:\s*["'][0-9a-f]{32}["']/i,
    `${label} must not contain a literal Cloudflare account id`,
  );
}
