import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export function repoPath(...parts) {
  return path.join(repoRoot, ...parts);
}

export function readText(relPath) {
  const full = repoPath(relPath);
  assert.ok(existsSync(full), `${relPath} must exist`);
  return readFileSync(full, "utf8");
}

export function readJson(relPath) {
  return JSON.parse(readText(relPath));
}

export function readPackageJson() {
  return readJson("package.json");
}

export function packageScripts() {
  const pkg = readPackageJson();
  return pkg.scripts && typeof pkg.scripts === "object" ? pkg.scripts : {};
}

export function assertScript(name) {
  const scripts = packageScripts();
  const value = scripts[name];
  assert.ok(
    typeof value === "string" && value.trim().length > 0,
    `package.json must define a non-empty npm script "${name}" (found: ${JSON.stringify(value)})`,
  );
  return value;
}

export function runNpmScript(name, { env = {}, timeout = 120_000 } = {}) {
  assertScript(name);
  const res = spawnSync("npm", ["run", name], {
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

export function expectScriptSuccess(name, opts = {}) {
  const res = runNpmScript(name, opts);
  assert.equal(
    res.status,
    0,
    `npm run ${name} should exit 0 (signal=${res.signal}, error=${res.error})\nstdout:\n${res.stdout}\nstderr:\n${res.stderr}`,
  );
  return res;
}

export function makeTempDir(prefix = "harbourline-acceptance-") {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

export function cleanupDir(dir) {
  rmSync(dir, { recursive: true, force: true });
}

export function createSeededDatabase() {
  const dir = makeTempDir();
  const dbPath = path.join(dir, "harbourline-test.db");
  const result = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
  assert.equal(
    result.status,
    0,
    `npm run db:reset with DATABASE_PATH=${dbPath} must exit 0\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
  );
  assert.ok(existsSync(dbPath), `npm run db:reset must create the database at DATABASE_PATH (${dbPath})`);
  assert.ok(statSync(dbPath).size > 0, "created SQLite database must not be empty");
  return { dir, dbPath, result };
}

export function openDb(dbPath, options = {}) {
  return new DatabaseSync(dbPath, options);
}

export function tableNames(db) {
  return db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all()
    .map((row) => row.name);
}

export function tableExists(db, name) {
  return Boolean(
    db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get(name),
  );
}

export function requireTable(db, name) {
  assert.ok(
    tableExists(db, name),
    `database must contain the Phase 1 table "${name}" (found tables: ${tableNames(db).join(", ")})`,
  );
}

export function columns(db, table) {
  assert.match(table, /^[A-Za-z_][A-Za-z0-9_]*$/, "table name must be a simple identifier");
  return db
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .map((row) => String(row.name));
}

export function tableRows(db, table) {
  assert.match(table, /^[A-Za-z_][A-Za-z0-9_]*$/, "table name must be a simple identifier");
  return db.prepare(`SELECT * FROM ${table}`).all();
}

export function normalizeRow(row) {
  const out = {};
  for (const key of Object.keys(row).sort()) {
    if (/^(created_at|updated_at|created|updated)$/i.test(key)) continue;
    if (/password_hash|token_hash/i.test(key)) {
      out[key] = "[redacted-hash]";
      continue;
    }
    out[key] = row[key];
  }
  return out;
}

export function snapshotDatabase(dbPath, tables) {
  const db = openDb(dbPath);
  try {
    const snapshot = {};
    for (const table of tables) {
      if (!tableExists(db, table)) continue;
      snapshot[table] = tableRows(db, table)
        .map(normalizeRow)
        .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    }
    return snapshot;
  } finally {
    db.close();
  }
}

export function git(args, opts = {}) {
  const res = spawnSync("git", args, {
    cwd: repoRoot,
    encoding: "utf8",
    ...opts,
  });
  return { status: res.status, stdout: res.stdout ?? "", stderr: res.stderr ?? "", error: res.error };
}

export function isGitIgnored(relPath) {
  const res = git(["check-ignore", "--no-index", "-q", relPath]);
  return res.status === 0;
}

export function trackedFiles() {
  const res = git(["ls-files"]);
  assert.equal(res.status, 0, `git ls-files failed: ${res.stderr}`);
  return res.stdout.split("\n").filter(Boolean);
}

export function normalizeWeekStart(value) {
  const text = String(value ?? "").trim().toLowerCase();
  const names = {
    "0": "sunday",
    "1": "monday",
    "2": "tuesday",
    "3": "wednesday",
    "4": "thursday",
    "5": "friday",
    "6": "saturday",
    sunday: "sunday",
    sun: "sunday",
    monday: "monday",
    mon: "monday",
    tuesday: "tuesday",
    tue: "tuesday",
    tues: "tuesday",
    wednesday: "wednesday",
    wed: "wednesday",
    thursday: "thursday",
    thu: "thursday",
    thur: "thursday",
    thurs: "thursday",
    friday: "friday",
    fri: "friday",
    saturday: "saturday",
    sat: "saturday",
  };
  return names[text] ?? text;
}

export function normalizeBool(value) {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "bigint") return value !== 0n;
  if (typeof value === "string") return ["1", "true", "t", "yes"].includes(value.toLowerCase());
  return Boolean(value);
}

export function normalizeEmploymentType(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
}
