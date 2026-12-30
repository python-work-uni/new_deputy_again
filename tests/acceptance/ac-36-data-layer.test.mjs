import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  cleanupDir,
  createSeededDatabase,
  makeTempDir,
  openDb,
  runNpmScript,
  snapshotDatabase,
  tableRows,
} from "./helpers.mjs";
import {
  assertRepoFile,
  createFreshMigratedDatabaseFile,
  migrationFiles,
  readRepoText,
  runTsxCheck,
  schemaEntries,
  stripSqlComments,
} from "./phase7-helpers.mjs";

// AC-36: portable async SQL data layer, local Node adapter parity, D1-compatible
// migration SQL, no Node-only SQLite/fs persistence on the Worker path, and
// atomic multi-record writes with no partial writes on simulated failure.

test("AC-36: async SQL interface module exports SqlDatabase contract and D1/Node adapters with atomic batch semantics", () => {
  assertRepoFile("src/lib/sql.ts", "Phase 7 async SQL interface module src/lib/sql.ts must exist");
  assertRepoFile(
    "src/lib/node-sql.ts",
    "Phase 7 local Node SQLite adapter module src/lib/node-sql.ts must exist",
  );
  assertRepoFile("src/lib/db-worker.ts", "Phase 7 Worker DB entry module src/lib/db-worker.ts must exist");

  const sqlSource = readRepoText("src/lib/sql.ts");
  assert.doesNotMatch(
    sqlSource,
    /node:(?:sqlite|fs)/,
    "src/lib/sql.ts must stay platform-neutral (no node:sqlite/node:fs imports)",
  );

  const dir = makeTempDir("harbourline-ac36-sql-");
  const dbPath = path.join(dir, "adapter.sqlite");
  const code = `
    import assert from "node:assert/strict";
    const sql = await import("./src/lib/sql.ts");
    const nodeSql = await import("./src/lib/node-sql.ts");
    assert.equal(typeof sql.createD1SqlDatabase, "function", "src/lib/sql.ts must export createD1SqlDatabase");
    assert.equal(typeof nodeSql.createNodeSqlDatabase, "function", "src/lib/node-sql.ts must export createNodeSqlDatabase");

    const node = nodeSql.createNodeSqlDatabase(${JSON.stringify(dbPath)});
    assert.equal(typeof node.prepare, "function");
    assert.equal(typeof node.batch, "function");
    const fk = await node.prepare("PRAGMA foreign_keys").first();
    assert.equal(Number(fk && (fk.foreign_keys ?? Object.values(fk)[0])), 1, "Node adapter must enable foreign_keys");

    const create = await node.prepare("CREATE TABLE items (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE)").run();
    assert.equal(create.success, true);
    assert.equal(create.changes, 0);
    assert.equal(typeof create.lastInsertRowid, "number");

    const emptyRows = await node.prepare("SELECT id, name FROM items").all();
    assert.deepEqual(emptyRows, []);
    const firstNone = await node.prepare("SELECT id FROM items WHERE id = ?").bind(999).first();
    assert.equal(firstNone, null);

    const prepared = node.prepare("INSERT INTO items (name) VALUES (?)");
    const bound = prepared.bind("alpha");
    const inserted = await bound.run();
    assert.equal(inserted.success, true);
    assert.equal(inserted.changes, 1);
    assert.equal(Number(inserted.lastInsertRowid), 1);

    const firstRow = await node.prepare("SELECT id, name FROM items WHERE name = ?").bind("alpha").first();
    assert.equal(Number(firstRow.id), 1);
    assert.equal(firstRow.name, "alpha");
    const allRows = await node.prepare("SELECT name FROM items ORDER BY id").all();
    assert.deepEqual(allRows.map((r) => r.name), ["alpha"]);

    const updated = await node.prepare("UPDATE items SET name = ? WHERE id = ?").bind("beta", 1).run();
    assert.equal(updated.success, true);
    assert.equal(updated.changes, 1);
    assert.equal(typeof updated.lastInsertRowid, "number");

    await assert.rejects(
      node.batch([
        node.prepare("INSERT INTO items (name) VALUES (?)").bind("gamma"),
        node.prepare("INSERT INTO items (name) VALUES (?)").bind("beta"),
      ]),
      /UNIQUE|constraint/i,
      "batch must reject when a statement violates a constraint",
    );
    const afterFailure = await node.prepare("SELECT name FROM items ORDER BY name").all();
    assert.deepEqual(afterFailure.map((r) => r.name), ["beta"], "failed batch must roll back every statement");

    const batchResults = await node.batch([
      node.prepare("INSERT INTO items (name) VALUES (?)").bind("delta"),
      node.prepare("UPDATE items SET name = ? WHERE name = ?").bind("epsilon", "delta"),
    ]);
    assert.equal(Array.isArray(batchResults), true);
    assert.equal(batchResults.length, 2);
    for (const result of batchResults) {
      assert.equal(result.success, true);
      assert.equal(typeof result.changes, "number");
      assert.equal(typeof result.lastInsertRowid, "number");
    }
    const countRow = await node.prepare("SELECT COUNT(*) AS count FROM items").first();
    assert.equal(Number(countRow.count), 2);
    assert.deepEqual(await node.batch([]), []);

    // D1 adapter contract with a D1-shaped fake binding.
    let batchArg = null;
    const makeStmt = (statementSql, values = []) => ({
      __sql: statementSql,
      __values: values,
      bind(...nextValues) {
        return makeStmt(statementSql, nextValues);
      },
      async first() {
        return statementSql.includes("SELECT") ? { id: 42, name: "d1-row" } : null;
      },
      async all() {
        return {
          success: true,
          results: statementSql.includes("SELECT") ? [{ id: 42 }, { id: 43 }] : [],
          meta: { changes: 0 },
        };
      },
      async run() {
        const changes = statementSql.includes("UPDATE") ? 2 : 1;
        const lastRowId = statementSql.includes("INSERT") ? 7 : 0;
        return { success: true, meta: { changes, last_row_id: lastRowId } };
      },
    });
    const fakeD1 = {
      prepare(statementSql) {
        return makeStmt(statementSql, []);
      },
      async batch(statements) {
        batchArg = statements;
        return statements.map((statement, index) => ({
          success: true,
          results: [],
          meta: { changes: index + 1, last_row_id: 10 + index },
        }));
      },
    };
    const d1 = sql.createD1SqlDatabase(fakeD1);
    const d1First = await d1.prepare("SELECT * FROM t WHERE id = ?").bind(42).first();
    assert.deepEqual(d1First, { id: 42, name: "d1-row" });
    const d1All = await d1.prepare("SELECT * FROM t").all();
    assert.deepEqual(d1All, [{ id: 42 }, { id: 43 }]);
    const d1Run = await d1.prepare("INSERT INTO t (name) VALUES (?)").bind("x").run();
    assert.deepEqual(d1Run, { success: true, changes: 1, lastInsertRowid: 7 });
    const d1Update = await d1.prepare("UPDATE t SET name = ?").bind("y").run();
    assert.deepEqual(d1Update, { success: true, changes: 2, lastInsertRowid: 0 });

    const stmtA = d1.prepare("INSERT INTO t (name) VALUES (?)").bind("a");
    const stmtB = d1.prepare("UPDATE t SET name = ?").bind("b");
    const d1Batch = await d1.batch([stmtA, stmtB]);
    assert.equal(Array.isArray(batchArg), true);
    assert.equal(batchArg.length, 2);
    assert.deepEqual(batchArg.map((s) => s.__sql), ["INSERT INTO t (name) VALUES (?)", "UPDATE t SET name = ?"]);
    assert.deepEqual(batchArg.map((s) => s.__values), [["a"], ["b"]]);
    assert.deepEqual(d1Batch, [
      { success: true, changes: 1, lastInsertRowid: 10 },
      { success: true, changes: 2, lastInsertRowid: 11 },
    ]);
  `;
  try {
    runTsxCheck(code, { label: "AC-36 async SQL interface contract", env: { DATABASE_PATH: dbPath } });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-36: local Node adapter preserves DATABASE_PATH, db:reset, deterministic seed and async getDb/resetDatabase exports", () => {
  assertRepoFile("src/lib/sql.ts", "Phase 7 async SQL interface module src/lib/sql.ts must exist");
  assertRepoFile("src/lib/node-sql.ts", "Phase 7 local Node SQLite adapter module src/lib/node-sql.ts must exist");
  assertRepoFile("src/lib/db.ts", "Phase 7 local DB module src/lib/db.ts must exist");
  const dir = makeTempDir("harbourline-ac36-local-");
  const dbPath = path.join(dir, "local.sqlite");
  try {
    const first = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
    assert.equal(first.status, 0, `db:reset with DATABASE_PATH failed:\n${first.stdout}\n${first.stderr}`);
    assert.ok(existsSync(dbPath), "db:reset must create the database at DATABASE_PATH");
    const snap1 = snapshotDatabase(dbPath, [
      "business",
      "locations",
      "areas",
      "users",
      "employee_profiles",
      "news_posts",
      "channels",
      "messages",
    ]);
    assert.equal(snap1.users.length, 9, "local demo seed must still create 9 seeded staff accounts");
    assert.equal(snap1.business.length, 1);

    const migrations = (() => {
      const db = openDb(dbPath);
      try {
        return tableRows(db, "migrations").map((row) => String(row.name));
      } finally {
        db.close();
      }
    })();
    for (const name of [
      "001_phase1_foundation",
      "002_phase2_rostering",
      "003_phase3_timesheets",
      "004_phase4_payroll",
      "005_phase5_team",
      "006_phase12_schedule_areas",
      "007_phase13_location",
      "008_phase14_pay_categories",
      "009_phase15_week_shift_templates",
    ]) {
      assert.ok(migrations.includes(name), `local migrations table must include ${name}`);
    }

    const code = `
      import assert from "node:assert/strict";
      const mod = await import("./src/lib/db.ts");
      assert.equal(typeof mod.getDb, "function", "src/lib/db.ts must export getDb");
      assert.equal(typeof mod.resetDatabase, "function", "src/lib/db.ts must export resetDatabase");
      assert.equal(typeof mod.getDatabasePath, "function", "src/lib/db.ts must export getDatabasePath");
      const db = await mod.getDb();
      assert.equal(typeof db.prepare, "function");
      assert.equal(typeof db.batch, "function");
      const row = await db.prepare("SELECT COUNT(*) AS count FROM users").first();
      assert.equal(Number(row.count), 9);
      const tables = await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all();
      assert.ok(tables.some((t) => t.name === "timesheet_entries"));
      assert.ok(tables.some((t) => t.name === "news_posts"));
    `;
    runTsxCheck(code, {
      label: "AC-36 local async getDb parity",
      env: { DATABASE_PATH: dbPath },
    });

    const second = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
    assert.equal(second.status, 0, `second db:reset failed:\n${second.stdout}\n${second.stderr}`);
    const snap2 = snapshotDatabase(dbPath, [
      "business",
      "locations",
      "areas",
      "users",
      "employee_profiles",
      "news_posts",
      "channels",
      "messages",
    ]);
    assert.deepEqual(snap2, snap1, "repeated local db:reset must stay deterministic");
  } finally {
    cleanupDir(dir);
  }
});

test("AC-36: D1-compatible migration SQL files exist, are D1-safe and create the full schema on fresh SQLite", () => {
  const files = migrationFiles();
  assert.deepEqual(
    files.slice(0, 6),
    [
      "001_phase1_foundation.sql",
      "002_phase2_rostering.sql",
      "003_phase3_timesheets.sql",
      "004_phase4_payroll.sql",
      "005_phase5_team.sql",
      "006_phase12_schedule_areas.sql",
    ],
    "migrations/ must contain the pinned 001..006 SQL migration files in order",
  );

  for (const file of files) {
    const text = readRepoText(`migrations/${file}`);
    assert.ok(text.trim().length > 0, `migrations/${file} must not be empty`);
    const body = stripSqlComments(text);
    assert.doesNotMatch(
      body,
      /\b(BEGIN|COMMIT|ROLLBACK|VACUUM|ATTACH|DETACH|PRAGMA)\b/i,
      `migrations/${file} must be D1-compatible: no transaction control, PRAGMA, VACUUM or ATTACH statements`,
    );
  }

  const dir = makeTempDir("harbourline-ac36-migrations-");
  const migrationDbPath = path.join(dir, "fresh-d1.sqlite");
  const seeded = createSeededDatabase();
  try {
    createFreshMigratedDatabaseFile(migrationDbPath);
    const migrated = new DatabaseSync(migrationDbPath);
    const seededDb = openDb(seeded.dbPath);
    try {
      migrated.exec("PRAGMA foreign_keys = ON;");
      const migrationSchema = schemaEntries(migrated);
      const localSchema = schemaEntries(seededDb);
      const migrationNames = new Set(migrationSchema.map((entry) => `${entry.type}:${entry.name}`));
      for (const entry of localSchema) {
        assert.ok(
          migrationNames.has(`${entry.type}:${entry.name}`),
          `fresh D1 schema must include ${entry.type} ${entry.name} from the local schema`,
        );
        const match = migrationSchema.find(
          (candidate) => candidate.type === entry.type && candidate.name === entry.name,
        );
        assert.equal(
          match.sql,
          entry.sql,
          `fresh D1 ${entry.type} ${entry.name} SQL must match the local schema definition`,
        );
      }

      for (const table of [
        "business",
        "locations",
        "areas",
        "users",
        "employee_profiles",
        "sessions",
        "shifts",
        "open_shift_requests",
        "availability_weekly",
        "availability_date_blocks",
        "leave_requests",
        "shift_offers",
        "shift_swaps",
        "notifications",
        "timesheet_entries",
        "clock_sessions",
        "clock_breaks",
        "week_template_slots",
        "payroll_settings",
        "public_holidays",
        "tax_brackets",
        "pay_runs",
        "pay_run_adjustments",
        "payslips",
        "payslip_lines",
        "news_posts",
        "channels",
        "conversations",
        "conversation_participants",
        "messages",
        "read_markers",
      ]) {
        assert.ok(
          migrationNames.has(`table:${table}`),
          `fresh D1 migration schema must include table ${table}`,
        );
      }

      const now = "2026-12-25T00:00:00.000Z";
      migrated
        .prepare(
          "INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at) VALUES (1, ?, ?, 'manager', 1, ?, ?)",
        )
        .run("migration-check@example.com", "scrypt$00$00", now, now);
      assert.throws(
        () =>
          migrated
            .prepare(
              "INSERT INTO users (email, password_hash, role, active, created_at, updated_at) VALUES (?, ?, 'owner', 1, ?, ?)",
            )
            .run("bad-role@example.com", "scrypt$00$00", now, now),
        /CHECK|constraint/i,
        "users.role CHECK constraint must survive D1 migrations",
      );
      migrated
        .prepare("INSERT INTO channels (name, created_by, created_at, updated_at) VALUES ('Team', 1, ?, ?)")
        .run(now, now);
      assert.throws(
        () =>
          migrated
            .prepare("INSERT INTO channels (name, created_by, created_at, updated_at) VALUES ('team', 1, ?, ?)")
            .run(now, now),
        /UNIQUE|constraint/i,
        "channels case-insensitive unique constraint must survive D1 migrations",
      );
      assert.throws(
        () =>
          migrated
            .prepare(
              "INSERT INTO messages (channel_id, conversation_id, author_id, body, created_at, updated_at) VALUES (NULL, NULL, 1, 'bad', ?, ?)",
            )
            .run(now, now),
        /CHECK|constraint/i,
        "messages single-scope CHECK must survive D1 migrations",
      );
    } finally {
      migrated.close();
      seededDb.close();
    }
  } finally {
    cleanupDir(dir);
    cleanupDir(seeded.dir);
  }
});

test("AC-36: Worker runtime entry and Vite alias keep node:sqlite/node:fs and demo seeding off the Worker path", () => {
  assertRepoFile("src/lib/db-worker.ts", "Phase 7 Worker DB entry src/lib/db-worker.ts must exist");
  assertRepoFile("vite.config.ts", "Phase 7 Worker build config vite.config.ts must exist");
  assertRepoFile("cloudflare.config.ts", "Phase 7 Worker config cloudflare.config.ts must exist");

  const workerDb = readRepoText("src/lib/db-worker.ts");
  assert.doesNotMatch(workerDb, /node:(?:sqlite|fs)/, "Worker DB entry must not import node:sqlite or node:fs");
  assert.doesNotMatch(
    workerDb,
    /\b(seedDatabaseIfEmpty|SEED_PASSWORD|demo1234)\b|from\s+["']\.\/seed["']/,
    "Worker DB entry must never import or run the demo seed",
  );
  assert.match(workerDb, /cloudflare:workers/, "Worker DB entry must access the Cloudflare env from cloudflare:workers");
  assert.match(workerDb, /\bDB\b/, "Worker DB entry must use the DB D1 binding");
  assert.match(workerDb, /createD1SqlDatabase/, "Worker DB entry must wrap D1 with createD1SqlDatabase");
  assert.match(
    workerDb,
    /export\s+(?:async\s+)?function\s+getDb/,
    "Worker DB entry must export getDb",
  );
  assert.doesNotMatch(
    workerDb,
    /from\s+["']\.\/db["']/,
    "Worker DB entry must not import the local Node src/lib/db.ts module",
  );

  const sqlSource = readRepoText("src/lib/sql.ts");
  assert.doesNotMatch(sqlSource, /node:(?:sqlite|fs)/, "src/lib/sql.ts must not import node:sqlite/node:fs");

  const vite = readRepoText("vite.config.ts");
  assert.match(vite, /vinext/i, "vite.config.ts must configure vinext");
  assert.match(vite, /cloudflare/i, "vite.config.ts must configure the Cloudflare Vite plugin");
  assert.match(vite, /db-worker/, "vite.config.ts must alias app DB imports to src/lib/db-worker.ts on Workers");
  assert.match(vite, /alias|resolve/i, "vite.config.ts must define a resolve alias for the Worker DB entry");
});

test("AC-36: multi-record operations roll back cleanly on a simulated constraint failure (leave approval and bulk timesheet approval)", () => {
  assertRepoFile("src/lib/sql.ts", "Phase 7 async SQL interface module src/lib/sql.ts must exist");
  assertRepoFile("src/lib/node-sql.ts", "Phase 7 local Node SQLite adapter module src/lib/node-sql.ts must exist");
  assertRepoFile("src/lib/leave-store.ts", "leave store module must exist");
  assertRepoFile("src/lib/timesheet-store.ts", "timesheet store module must exist");

  const dir = makeTempDir("harbourline-ac36-atomic-");
  const dbPath = path.join(dir, "atomic.sqlite");
  const code = `
    import assert from "node:assert/strict";
    const dbMod = await import("./src/lib/db.ts");
    assert.equal(typeof dbMod.resetDatabase, "function", "src/lib/db.ts must export resetDatabase");
    await dbMod.resetDatabase(${JSON.stringify(dbPath)});
    const db = await dbMod.getDb();
    const now = "2026-12-25T00:00:00.000Z";

    const owenBefore = await db.prepare("SELECT annual_leave_days FROM employee_profiles WHERE user_id = ?").bind(2).first();
    assert.equal(Number(owenBefore.annual_leave_days), 20);

    const leaveInsert = await db
      .prepare("INSERT INTO leave_requests (employee_id, type, start_date, end_date, reason, status, manager_note, decided_by, decided_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'pending', NULL, NULL, NULL, ?, ?)")
      .bind(2, "annual", "2027-01-04", "2027-01-04", "atomicity test", now, now)
      .run();
    const leaveId = Number(leaveInsert.lastInsertRowid);

    await db.prepare("CREATE TRIGGER ac36_fail_notifications BEFORE INSERT ON notifications BEGIN SELECT RAISE(ABORT, 'simulated notification failure'); END").run();
    const leaveStore = await import("./src/lib/leave-store.ts");
    assert.equal(typeof leaveStore.approveLeaveRequest, "function", "leave store must export approveLeaveRequest");
    await assert.rejects(
      Promise.resolve().then(() => leaveStore.approveLeaveRequest(leaveId, 1, null)),
      /simulated notification failure|constraint|notification/i,
      "leave approval must surface the simulated notification constraint failure",
    );
    const leaveRow = await db.prepare("SELECT status, decided_at FROM leave_requests WHERE id = ?").bind(leaveId).first();
    assert.equal(String(leaveRow.status), "pending", "leave status must roll back to pending");
    assert.equal(leaveRow.decided_at, null, "leave decision metadata must roll back");
    const owenAfter = await db.prepare("SELECT annual_leave_days FROM employee_profiles WHERE user_id = ?").bind(2).first();
    assert.equal(Number(owenAfter.annual_leave_days), 20, "leave balance must not be deducted on failed approval");
    const notifAfterLeave = await db.prepare("SELECT COUNT(*) AS count FROM notifications").first();
    assert.equal(Number(notifAfterLeave.count), 0, "no notification row may remain after failed leave approval");

    const entryStmt = db.prepare("INSERT INTO timesheet_entries (employee_id, shift_id, location_id, area_id, work_date, started_at, ended_at, break_minutes, payable_minutes, notes, status, source, created_by, created_at, updated_at) VALUES (2, NULL, 1, 1, ?, ?, ?, 0, 60, '', 'pending', 'manual', 1, ?, ?)");
    const e1 = await entryStmt.bind("2027-01-05", "2027-01-05T00:00:00.000Z", "2027-01-05T01:00:00.000Z", now, now).run();
    const e2 = await entryStmt.bind("2027-01-06", "2027-01-06T00:00:00.000Z", "2027-01-06T01:00:00.000Z", now, now).run();
    const entryIds = [Number(e1.lastInsertRowid), Number(e2.lastInsertRowid)];

    const tsStore = await import("./src/lib/timesheet-store.ts");
    assert.equal(typeof tsStore.bulkApproveTimesheetEntries, "function", "timesheet store must export bulkApproveTimesheetEntries");
    await assert.rejects(
      Promise.resolve().then(() => tsStore.bulkApproveTimesheetEntries(entryIds, 1)),
      /simulated notification failure|constraint|notification/i,
      "bulk approval must surface the simulated notification constraint failure",
    );
    const entries = await db.prepare("SELECT id, status FROM timesheet_entries WHERE id IN (?, ?) ORDER BY id").bind(entryIds[0], entryIds[1]).all();
    assert.deepEqual(entries.map((row) => String(row.status)), ["pending", "pending"], "both timesheet statuses must roll back");
    const notifAfterBulk = await db.prepare("SELECT COUNT(*) AS count FROM notifications").first();
    assert.equal(Number(notifAfterBulk.count), 0, "no notification row may remain after failed bulk approval");
  `;
  try {
    runTsxCheck(code, {
      label: "AC-36 atomic multi-record rollback",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});
