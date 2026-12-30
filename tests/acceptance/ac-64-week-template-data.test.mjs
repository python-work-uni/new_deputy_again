import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {
  cleanupDir,
  createSeededDatabase,
  makeTempDir,
  openDb,
  runNpmScript,
  tableExists,
  tableRows,
} from "./helpers.mjs";
import {
  assertRepoFile,
  createFreshMigratedDatabaseFile,
  readRepoText,
  runTsxCheck,
} from "./phase7-helpers.mjs";

// AC-64: seed/bootstrap own the six deterministic default template slots
// (ids 1-6, exact area/times/break/active days) on fresh baseline/bootstrap
// only, idempotently and atomically. Manager-only /api/week-template CRUD
// validates exact fields/values, orders areaId/startTime/endTime/id, normalizes
// activeDays Monday-Sunday, rejects unknown keys/401/403, uses the portable
// parameterised week-template-store, and area deletion cleans up deleted-area
// template slots atomically without moving them to a replacement.

const EXPECTED_DEFAULTS = [
  { id: 1, areaId: 1, areaName: "Manager/Supervisor", startTime: "09:00", endTime: "17:00", breakMinutes: 30, activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"] },
  { id: 2, areaId: 2, areaName: "Retail", startTime: "09:00", endTime: "17:00", breakMinutes: 30, activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] },
  { id: 3, areaId: 3, areaName: "Birthday Party", startTime: "10:00", endTime: "16:00", breakMinutes: 0, activeDays: ["friday", "saturday", "sunday"] },
  { id: 4, areaId: 4, areaName: "Reception and 7D Cinema", startTime: "09:00", endTime: "17:00", breakMinutes: 30, activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] },
  { id: 5, areaId: 5, areaName: "Guest Experience", startTime: "09:00", endTime: "17:00", breakMinutes: 30, activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] },
  { id: 6, areaId: 6, areaName: "7D", startTime: "09:00", endTime: "17:00", breakMinutes: 30, activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] },
];

function readSeedSlots(dbPath) {
  const db = openDb(dbPath);
  try {
    assert.ok(tableExists(db, "week_template_slots"), "Phase 15 requires the week_template_slots table (migration 009)");
    const rows = db
      .prepare(
        `SELECT w.id, w.area_id, a.name AS area_name, w.start_time, w.end_time, w.break_minutes,
                w.active_days, w.created_at, w.updated_at
           FROM week_template_slots w
           JOIN areas a ON a.id = w.area_id
          ORDER BY w.id`,
      )
      .all();
    return rows.map((row) => ({
      id: Number(row.id),
      areaId: Number(row.area_id),
      areaName: String(row.area_name),
      startTime: String(row.start_time),
      endTime: String(row.end_time),
      breakMinutes: Number(row.break_minutes),
      activeDays: String(row.active_days),
      created_at: String(row.created_at ?? ""),
      updated_at: String(row.updated_at ?? ""),
    }));
  } finally {
    db.close();
  }
}

function activeDaysFromBits(bits) {
  const names = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  return names.filter((_, index) => bits[index] === "1");
}

test("AC-64 seed: fresh db:reset seeds exactly six ordered default template slots (ids 1-6) deterministically and idempotently", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const rows = readSeedSlots(dbPath);
    assert.equal(rows.length, 6, "fresh seed must create exactly six default template slots");
    assert.deepEqual(
      rows.map((row) => ({
        id: row.id,
        areaId: row.areaId,
        areaName: row.areaName,
        startTime: row.startTime,
        endTime: row.endTime,
        breakMinutes: row.breakMinutes,
        activeDays: activeDaysFromBits(row.activeDays),
      })),
      EXPECTED_DEFAULTS,
      "seeded template slots must match the six pinned defaults/order/ids/active days",
    );
    for (const row of rows) {
      assert.ok(row.created_at.trim().length > 0, `template slot ${row.id} created_at must be populated`);
      assert.ok(row.updated_at.trim().length > 0, `template slot ${row.id} updated_at must be populated`);
    }

    const second = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
    assert.equal(second.status, 0, `second db:reset failed:\n${second.stdout}\n${second.stderr}`);
    assert.deepEqual(
      readSeedSlots(dbPath).map((row) => ({ ...row, created_at: "", updated_at: "" })),
      rows.map((row) => ({ ...row, created_at: "", updated_at: "" })),
      "repeated db:reset must reproduce the same six template slots without duplicates",
    );
  } finally {
    cleanupDir(dir);
  }
});

test("AC-64 seed: direct seedDatabaseIfEmpty on a fresh migrated DB inserts the six defaults once and re-running is a deterministic no-op", () => {
  assertRepoFile("src/lib/seed.ts", "Phase 15 updates src/lib/seed.ts");
  const dir = makeTempDir("harbourline-ac64-seed-idempotent-");
  try {
    const dbPath = path.join(dir, "seed.sqlite");
    createFreshMigratedDatabaseFile(dbPath);
    const raw = openDb(dbPath);
    try {
      assert.equal(tableRows(raw, "week_template_slots").length, 0, "fresh migrated DB must have zero template slots before seed");
    } finally {
      raw.close();
    }
    const code = `
      import assert from "node:assert/strict";
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { seedDatabaseIfEmpty } = await import("./src/lib/seed.ts");
      const db = createNodeSqlDatabase(${JSON.stringify(dbPath)});
      await seedDatabaseIfEmpty(db);
      await seedDatabaseIfEmpty(db);
      const rows = await db
        .prepare(
          "SELECT w.id, w.area_id, a.name AS area_name, w.start_time, w.end_time, w.break_minutes, w.active_days FROM week_template_slots w JOIN areas a ON a.id = w.area_id ORDER BY w.id",
        )
        .all();
      assert.equal(rows.length, 6, "direct seed must create exactly six template slots without duplication");
      assert.deepEqual(
        rows.map((row) => ({
          id: Number(row.id),
          areaId: Number(row.area_id),
          areaName: String(row.area_name),
          startTime: String(row.start_time),
          endTime: String(row.end_time),
          breakMinutes: Number(row.break_minutes),
          activeDays: String(row.active_days),
        })),
        ${JSON.stringify(EXPECTED_DEFAULTS.map((slot) => ({
          id: slot.id,
          areaId: slot.areaId,
          areaName: slot.areaName,
          startTime: slot.startTime,
          endTime: slot.endTime,
          breakMinutes: slot.breakMinutes,
          activeDays: ["1111100", "1111111", "0000111", "1111111", "1111111", "1111111"][slot.id - 1],
        })))},
      );
    `;
    runTsxCheck(code, {
      label: "AC-64 direct seed idempotency",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
    const after = readSeedSlots(dbPath);
    assert.equal(after.length, 6, "direct seed run must leave exactly six slots");
  } finally {
    cleanupDir(dir);
  }
});

test("AC-64 bootstrap: fresh production bootstrap creates the six default slots atomically, refuses a second run without changes and does not seed slots on an existing baseline", () => {
  assertRepoFile("src/lib/bootstrap.ts", "Phase 15 updates src/lib/bootstrap.ts");
  assertRepoFile("migrations/009_phase15_week_shift_templates.sql", "Phase 15 requires migration 009");
  const dir = makeTempDir("harbourline-ac64-bootstrap-");
  try {
    const code = `
      import assert from "node:assert/strict";
      import { readdirSync, readFileSync } from "node:fs";
      import path from "node:path";
      import { DatabaseSync } from "node:sqlite";
      const root = ${JSON.stringify(dir)};
      const migrationFiles = readdirSync("migrations").filter((file) => /^\\d{3}_[a-z0-9_]+\\.sql$/.test(file)).sort();
      const freshDb = (name) => {
        const dbPath = path.join(root, name);
        const raw = new DatabaseSync(dbPath);
        raw.exec("PRAGMA foreign_keys = ON;");
        for (const file of migrationFiles) raw.exec(readFileSync(path.join("migrations", file), "utf8"));
        raw.close();
        return dbPath;
      };
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { bootstrapProductionManager } = await import("./src/lib/bootstrap.ts");
      const expectedAreas = ${JSON.stringify(EXPECTED_DEFAULTS.map((slot) => ({ areaId: slot.areaId, areaName: slot.areaName, startTime: slot.startTime, endTime: slot.endTime, breakMinutes: slot.breakMinutes, bits: ["1111100", "1111111", "0000111", "1111111", "1111111", "1111111"][slot.id - 1] })))};

      const valid = createNodeSqlDatabase(freshDb("valid.sqlite"));
      const hasTable = async (name) => Boolean(await valid.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?").bind(name).first());
      assert.ok(await hasTable("week_template_slots"), "migration 009 must create week_template_slots before bootstrap runs");
      const created = await bootstrapProductionManager(valid, {
        BOOTSTRAP_MANAGER_EMAIL: "manager@harbourline.test",
        BOOTSTRAP_MANAGER_PASSWORD: "Strong-Bootstrap-Pass-42!",
      });
      assert.equal(created.created, true);
      const slotRows = await valid
        .prepare("SELECT w.id, w.area_id, a.name AS area_name, w.start_time, w.end_time, w.break_minutes, w.active_days, w.created_at, w.updated_at FROM week_template_slots w JOIN areas a ON a.id = w.area_id ORDER BY w.id")
        .all();
      assert.deepEqual(
        slotRows.map((row) => ({
          id: Number(row.id),
          areaId: Number(row.area_id),
          areaName: String(row.area_name),
          startTime: String(row.start_time),
          endTime: String(row.end_time),
          breakMinutes: Number(row.break_minutes),
          bits: String(row.active_days),
        })),
        expectedAreas.map((slot, index) => ({ id: index + 1, ...slot })),
        "fresh bootstrap must create the six pinned default template slots with ids 1-6",
      );
      for (const row of slotRows) {
        assert.ok(String(row.created_at ?? "").trim().length > 0);
        assert.ok(String(row.updated_at ?? "").trim().length > 0);
      }
      const counts = {};
      for (const table of ["business", "locations", "areas", "users", "employee_profiles", "pay_categories", "week_template_slots"]) {
        counts[table] = Number((await valid.prepare("SELECT COUNT(*) AS count FROM " + table).first()).count);
      }
      assert.deepEqual(counts, {
        business: 1,
        locations: 1,
        areas: 6,
        users: 1,
        employee_profiles: 1,
        pay_categories: 3,
        week_template_slots: 6,
      });

      const beforeSecond = JSON.stringify({
        users: await valid.prepare("SELECT id, email, role, active FROM users ORDER BY id").all(),
        profiles: await valid.prepare("SELECT * FROM employee_profiles ORDER BY user_id").all(),
        slots: await valid.prepare("SELECT * FROM week_template_slots ORDER BY id").all(),
      });
      await assert.rejects(
        bootstrapProductionManager(valid, {
          BOOTSTRAP_MANAGER_EMAIL: "second@harbourline.test",
          BOOTSTRAP_MANAGER_PASSWORD: "Another-Strong-Pass-99!",
        }),
        /manager|existing|already|bootstrap/i,
        "bootstrap must refuse a second run",
      );
      const afterSecond = JSON.stringify({
        users: await valid.prepare("SELECT id, email, role, active FROM users ORDER BY id").all(),
        profiles: await valid.prepare("SELECT * FROM employee_profiles ORDER BY user_id").all(),
        slots: await valid.prepare("SELECT * FROM week_template_slots ORDER BY id").all(),
      });
      assert.equal(afterSecond, beforeSecond, "refused bootstrap must not change users/profiles/template slots");

      // Atomic rollback: a failure mid-batch rolls back slots and baseline rows together.
      const rollbackPath = freshDb("rollback.sqlite");
      const rollbackRaw = new DatabaseSync(rollbackPath);
      rollbackRaw.exec("PRAGMA foreign_keys = ON;");
      rollbackRaw.exec(
        "CREATE TRIGGER fail_bootstrap_profile BEFORE INSERT ON employee_profiles BEGIN SELECT RAISE(ABORT, 'simulated bootstrap failure'); END",
      );
      rollbackRaw.close();
      const rollback = createNodeSqlDatabase(rollbackPath);
      await assert.rejects(
        bootstrapProductionManager(rollback, {
          BOOTSTRAP_MANAGER_EMAIL: "rollback@harbourline.test",
          BOOTSTRAP_MANAGER_PASSWORD: "Strong-Bootstrap-Pass-43!",
        }),
        /simulated bootstrap failure|abort|constraint/i,
      );
      for (const table of ["business", "locations", "areas", "users", "employee_profiles", "pay_categories", "week_template_slots"]) {
        const count = Number((await rollback.prepare("SELECT COUNT(*) AS count FROM " + table).first()).count);
        assert.equal(count, 0, "failed bootstrap must roll back " + table);
      }

      // Existing baseline (business/areas present, no manager): bootstrap creates manager but no template slots.
      const existingPath = freshDb("existing-baseline.sqlite");
      const existingRaw = new DatabaseSync(existingPath);
      existingRaw.exec("PRAGMA foreign_keys = ON;");
      existingRaw.exec(
        "INSERT INTO business (id, name, timezone, currency, week_start) VALUES (1, 'Kestrel Pavilion', 'Australia/Sydney', 'AUD', 'monday')",
      );
      for (const area of [
        [1, "Manager/Supervisor", "#40406d"],
        [2, "Retail", "#ba4993"],
        [3, "Birthday Party", "#d97706"],
        [4, "Reception and 7D Cinema", "#108f6e"],
        [5, "Guest Experience", "#1f77bc"],
        [6, "7D", "#7c3aed"],
      ]) {
        existingRaw.prepare("INSERT INTO areas (id, name, colour) VALUES (?, ?, ?)").run(area[0], area[1], area[2]);
      }
      existingRaw.close();
      const existing = createNodeSqlDatabase(existingPath);
      const existingCreated = await bootstrapProductionManager(existing, {
        BOOTSTRAP_MANAGER_EMAIL: "existing@harbourline.test",
        BOOTSTRAP_MANAGER_PASSWORD: "Strong-Bootstrap-Pass-44!",
      });
      assert.equal(existingCreated.created, true);
      assert.equal(
        Number((await existing.prepare("SELECT COUNT(*) AS count FROM week_template_slots").first()).count),
        0,
        "bootstrap on an existing baseline must not seed template slots (fresh bootstrap only)",
      );
    `;
    runTsxCheck(code, {
      label: "AC-64 production bootstrap template slots",
      env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-64 template routes/store source: manager-only RBAC hooks, exact allow-lists, validation/status/shape contract and parameterised portable SQL", () => {
  assertRepoFile("src/lib/week-template-store.ts", "Phase 15 requires src/lib/week-template-store.ts");
  assertRepoFile("src/app/api/week-template/route.ts", "Phase 15 requires GET/POST /api/week-template");
  assertRepoFile("src/app/api/week-template/[id]/route.ts", "Phase 15 requires PATCH/DELETE /api/week-template/[id]");

  const collection = readRepoText("src/app/api/week-template/route.ts");
  for (const token of [
    "requireApiManager",
    "parseJsonBody",
    "rejectUnknownKeys",
    "listWeekTemplateSlots",
    "createWeekTemplateSlot",
    "And",
    "400",
  ]) {
    assert.ok(collection.includes(token), `GET/POST /api/week-template must use/export ${token}`);
  }
  assert.match(collection, /export\s+async\s+function\s+GET[\s\S]*?requireApiManager\s*\(/, "GET /api/week-template must require a manager");
  assert.match(collection, /export\s+async\s+function\s+POST[\s\S]*?requireApiManager\s*\(/, "POST /api/week-template must require a manager");
  assert.match(
    collection,
    /rejectUnknownKeys\s*\(\s*body\s*,\s*\[\s*"areaId"\s*,\s*"startTime"\s*,\s*"endTime"\s*,\s*"breakMinutes"\s*,\s*"activeDays"\s*\]\s*\)/,
    "POST /api/week-template must accept exactly areaId, startTime, endTime, breakMinutes, activeDays",
  );
  assert.match(collection, /NextResponse\.json\(\s*\{\s*slots\s*[}:]/, "GET /api/week-template must return { slots }");
  assert.match(
    collection,
    /NextResponse\.json\(\s*\{\s*slot\s*\}\s*,\s*\{\s*status:\s*201\s*\}\s*\)/,
    "POST /api/week-template must return 201 { slot }",
  );
  assert.doesNotMatch(collection, /\.exec\s*\(|\.run\s*\(|\.all\s*\(|\.first\s*\(/, "template collection route must not execute raw SQL");

  const item = readRepoText("src/app/api/week-template/[id]/route.ts");
  for (const token of [
    "requireApiManager",
    "parseIdParam",
    "parseJsonBody",
    "rejectUnknownKeys",
    "updateWeekTemplateSlot",
    "deleteWeekTemplateSlot",
    "ApiError",
    "404",
    "400",
    "deletedSlotId",
    "ok: true",
  ]) {
    assert.ok(item.includes(token), `PATCH/DELETE /api/week-template/[id] must use/export ${token}`);
  }
  assert.match(item, /export\s+async\s+function\s+PATCH[\s\S]*?requireApiManager\s*\(/, "PATCH /api/week-template/[id] must require a manager");
  assert.match(item, /export\s+async\s+function\s+DELETE[\s\S]*?requireApiManager\s*\(/, "DELETE /api/week-template/[id] must require a manager");
  assert.match(
    item,
    /rejectUnknownKeys\s*\(\s*body\s*,\s*\[\s*"areaId"\s*,\s*"startTime"\s*,\s*"endTime"\s*,\s*"breakMinutes"\s*,\s*"activeDays"\s*\]\s*\)/,
    "PATCH /api/week-template/[id] must accept the subset of the same five fields",
  );
  assert.match(item, /NextResponse\.json\(\s*\{\s*slot\s*\}\s*\)/, "PATCH /api/week-template/[id] must return 200 { slot }");
  assert.match(
    item,
    /NextResponse\.json\(\s*\{[\s\S]{0,160}ok:\s*true[\s\S]{0,160}deletedSlotId/,
    "DELETE success must return { ok: true, deletedSlotId }",
  );
  assert.doesNotMatch(item, /\.exec\s*\(|\.run\s*\(|\.all\s*\(|\.first\s*\(/, "template item route must not execute raw SQL");

  const storeModule = readRepoText("src/lib/week-template-store.ts");
  assert.match(storeModule, /from\s+["']\.\/db["']/, "week-template-store must use the portable async SQL layer (getDb)");
  assert.doesNotMatch(
    storeModule,
    /node:(?:sqlite|fs)|from\s+["']\.\/node-sql["']/,
    "week-template-store must stay on the portable async SQL layer and never use node:sqlite/node:fs",
  );
  assert.match(storeModule, /\.bind\s*\(/, "week-template-store must use bound parameters");
  assert.match(storeModule, /\.prepare\s*\(/, "week-template-store must use prepared statements");
  assert.doesNotMatch(
    storeModule,
    /\.prepare\s*\(\s*`[^`]*\$\{/,
    "week-template-store must not interpolate request values into SQL text",
  );
  assert.doesNotMatch(storeModule, /\.exec\s*\(/, "week-template-store must use prepared statements, not raw exec");
  assert.doesNotMatch(storeModule, /console\.(?:log|error|warn)/, "week-template-store must not log secrets or payloads");
  for (const fn of [
    "listWeekTemplateSlots",
    "createWeekTemplateSlot",
    "updateWeekTemplateSlot",
    "deleteWeekTemplateSlot",
  ]) {
    assert.match(
      storeModule,
      new RegExp(`export\\s+(?:async\\s+)?function\\s+${fn}\\b|export\\s+const\\s+${fn}\\b`),
      `week-template-store must export ${fn}`,
    );
  }
  const staffStore = readRepoText("src/lib/store.ts");
  assert.ok(staffStore.includes("week_template_slots"), "src/lib/store.ts area deletion must clean up week_template_slots");
});

test("AC-64 template store: seeded list order/shape, CRUD validation/normalization/unknown keys/404/updated_at/delete and atomic area-delete slot cleanup", () => {
  assertRepoFile("src/lib/week-template-store.ts", "Phase 15 requires src/lib/week-template-store.ts");
  const { dir, dbPath } = createSeededDatabase();
  try {
    const code = `
      import assert from "node:assert/strict";
      const store = await import("./src/lib/store.ts");
      const template = await import("./src/lib/week-template-store.ts");
      const { getDb } = await import("./src/lib/db.ts");
      const KEYS = ["activeDays", "areaColour", "areaId", "areaName", "breakMinutes", "endTime", "id", "startTime"];
      for (const name of [
        "listWeekTemplateSlots",
        "createWeekTemplateSlot",
        "updateWeekTemplateSlot",
        "deleteWeekTemplateSlot",
      ]) {
        assert.equal(typeof template[name], "function", "week-template-store must export " + name);
      }
      const expectApiError = async (fn, status, label) => {
        let error = null;
        try {
          await fn();
        } catch (caught) {
          error = caught;
        }
        assert.ok(error, label + " must throw");
        assert.equal(Number(error.status), status, label + " must throw status " + status + " (got " + error.status + ": " + error.message + ")");
        assert.ok(!/scrypt\\$|token_hash|password_hash/i.test(String(error.message)), label + " error must not leak internals");
      };
      const assertSlotShape = (slot, label) => {
        assert.deepEqual(Object.keys(slot).sort(), KEYS, label + " must expose exactly the pinned WeekTemplateSlot keys");
        assert.ok(Number.isInteger(slot.id) && slot.id > 0);
        assert.ok(Number.isInteger(slot.areaId) && slot.areaId > 0);
        assert.equal(typeof slot.areaName, "string");
        assert.equal(typeof slot.areaColour, "string");
        assert.equal(typeof slot.startTime, "string");
        assert.equal(typeof slot.endTime, "string");
        assert.ok(Number.isInteger(slot.breakMinutes) && slot.breakMinutes >= 0);
        assert.ok(Array.isArray(slot.activeDays) && slot.activeDays.length >= 1);
      };

      const db = await getDb();
      const defaults = await template.listWeekTemplateSlots();
      assert.equal(defaults.length, 6, "seeded database must expose exactly six default template slots");
      assert.deepEqual(
        defaults.map((slot) => ({
          id: slot.id,
          areaId: slot.areaId,
          areaName: slot.areaName,
          areaColour: slot.areaColour.toLowerCase(),
          startTime: slot.startTime,
          endTime: slot.endTime,
          breakMinutes: slot.breakMinutes,
          activeDays: slot.activeDays,
        })),
        ${JSON.stringify(EXPECTED_DEFAULTS.map((slot) => ({
          id: slot.id,
          areaId: slot.areaId,
          areaName: slot.areaName,
          areaColour: ["#40406d", "#ba4993", "#d97706", "#108f6e", "#1f77bc", "#7c3aed"][slot.id - 1],
          startTime: slot.startTime,
          endTime: slot.endTime,
          breakMinutes: slot.breakMinutes,
          activeDays: slot.activeDays,
        })))},
        "GET list must be ordered by areaId/startTime/endTime/id with normalized Monday-Sunday activeDays and area name/colour",
      );
      for (const slot of defaults) assertSlotShape(slot, "default slot " + slot.id);

      const usage = await store.listAreasWithUsage();
      assert.deepEqual(Object.keys(usage[0]).sort(), [
        "clockSessionCount",
        "colour",
        "id",
        "name",
        "shiftCount",
        "staffCount",
        "timesheetEntryCount",
      ], "listAreasWithUsage must not add a fifth template-slot count field");

      const customArea = await store.createArea({ name: "Phase15 Template Area", colour: "#13579b" });
      const customId = Number(customArea.id);
      const created = await template.createWeekTemplateSlot({
        areaId: customId,
        startTime: "12:00",
        endTime: "16:30",
        activeDays: ["sunday", "monday", "friday"],
      });
      assertSlotShape(created, "created slot");
      assert.ok(created.id > 6);
      assert.equal(created.areaId, customId);
      assert.equal(created.areaName, "Phase15 Template Area");
      assert.equal(String(created.areaColour).toLowerCase(), "#13579b");
      assert.equal(created.breakMinutes, 0, "omitted breakMinutes must default to 0");
      assert.deepEqual(created.activeDays, ["monday", "friday", "sunday"], "activeDays must normalize Monday-Sunday");
      const rawCreated = await db.prepare("SELECT active_days FROM week_template_slots WHERE id = ?").bind(created.id).first();
      assert.equal(String(rawCreated.active_days), "1000101", "active_days must persist as canonical Mon-Sun bit string");

      const earlyA = await template.createWeekTemplateSlot({
        areaId: customId,
        startTime: "08:00",
        endTime: "10:00",
        activeDays: ["monday"],
      });
      const earlyB = await template.createWeekTemplateSlot({
        areaId: customId,
        startTime: "08:00",
        endTime: "10:00",
        activeDays: ["tuesday"],
      });
      const earlyShort = await template.createWeekTemplateSlot({
        areaId: customId,
        startTime: "08:00",
        endTime: "09:00",
        activeDays: ["wednesday"],
      });
      const customList = (await template.listWeekTemplateSlots()).filter((slot) => slot.areaId === customId);
      assert.deepEqual(
        customList.map((slot) => ({ id: slot.id, startTime: slot.startTime, endTime: slot.endTime })),
        [
          { id: earlyShort.id, startTime: "08:00", endTime: "09:00" },
          { id: earlyA.id, startTime: "08:00", endTime: "10:00" },
          { id: earlyB.id, startTime: "08:00", endTime: "10:00" },
          { id: created.id, startTime: "12:00", endTime: "16:30" },
        ],
        "list ordering must be areaId, startTime, endTime, id",
      );

      // Validation: unknown keys and invalid/missing fields reject 400 with no row writes.
      const base = { areaId: customId, startTime: "09:00", endTime: "17:00", activeDays: ["monday"] };
      const invalidCreates = [
        ["unknown key", { ...base, extra: true }],
        ["missing area", { startTime: base.startTime, endTime: base.endTime, activeDays: base.activeDays }],
        ["unknown area", { ...base, areaId: 999999 }],
        ["zero area", { ...base, areaId: 0 }],
        ["string area", { ...base, areaId: "1" }],
        ["fractional area", { ...base, areaId: 1.5 }],
        ["missing start", { ...base, startTime: undefined }],
        ["missing end", { ...base, endTime: undefined }],
        ["bad start format", { ...base, startTime: "9:00" }],
        ["bad start hour", { ...base, startTime: "24:00" }],
        ["bad end minute", { ...base, endTime: "17:60" }],
        ["equal times", { ...base, startTime: "09:00", endTime: "09:00", breakMinutes: 0 }],
        ["negative break", { ...base, breakMinutes: -1 }],
        ["fractional break", { ...base, breakMinutes: 1.5 }],
        ["string break", { ...base, breakMinutes: "15" }],
        ["null break", { ...base, breakMinutes: null }],
        ["break equals span", { ...base, startTime: "09:00", endTime: "17:00", breakMinutes: 480 }],
        ["break greater than span", { ...base, startTime: "09:00", endTime: "17:00", breakMinutes: 481 }],
        ["missing activeDays", { ...base, activeDays: undefined }],
        ["empty activeDays", { ...base, activeDays: [] }],
        ["string activeDays", { ...base, activeDays: "1111100" }],
        ["uppercase activeDays", { ...base, activeDays: ["Monday"] }],
        ["duplicate activeDays", { ...base, activeDays: ["monday", "monday"] }],
        ["invalid weekday", { ...base, activeDays: ["funday"] }],
        ["non-string activeDays", { ...base, activeDays: [1] }],
        ["null activeDays", { ...base, activeDays: null }],
      ];
      const countBeforeInvalid = Number((await db.prepare("SELECT COUNT(*) AS count FROM week_template_slots").first()).count);
      for (const [label, payload] of invalidCreates) {
        await expectApiError(() => template.createWeekTemplateSlot(payload), 400, "invalid create: " + label);
      }
      assert.equal(
        Number((await db.prepare("SELECT COUNT(*) AS count FROM week_template_slots").first()).count),
        countBeforeInvalid,
        "invalid creates must write no rows",
      );

      // PATCH partial merge/validation, updated_at bump, 404 missing, no writes on failure.
      const oldTs = "2026-01-01T00:00:00.000Z";
      await db.prepare("UPDATE week_template_slots SET updated_at = ? WHERE id = ?").bind(oldTs, earlyA.id).run();
      const patchedBreak = await template.updateWeekTemplateSlot(earlyA.id, { breakMinutes: 15 });
      assertSlotShape(patchedBreak, "patched break");
      assert.equal(patchedBreak.breakMinutes, 15);
      assert.equal(patchedBreak.startTime, "08:00");
      assert.equal(patchedBreak.endTime, "10:00");
      assert.deepEqual(patchedBreak.activeDays, ["monday"]);
      const bumped = await db.prepare("SELECT updated_at FROM week_template_slots WHERE id = ?").bind(earlyA.id).first();
      assert.notEqual(String(bumped.updated_at), oldTs, "PATCH must update updated_at");

      const patchedDays = await template.updateWeekTemplateSlot(earlyA.id, { activeDays: ["saturday", "monday"] });
      assert.deepEqual(patchedDays.activeDays, ["monday", "saturday"]);
      const rawDays = await db.prepare("SELECT active_days FROM week_template_slots WHERE id = ?").bind(earlyA.id).first();
      assert.equal(String(rawDays.active_days), "1000010");

      const patchedTimes = await template.updateWeekTemplateSlot(earlyA.id, { startTime: "13:00", endTime: "17:00", breakMinutes: 20 });
      assert.equal(patchedTimes.startTime, "13:00");
      assert.equal(patchedTimes.endTime, "17:00");
      assert.equal(patchedTimes.breakMinutes, 20);
      const noop = await template.updateWeekTemplateSlot(earlyA.id, {});
      assert.deepEqual(noop, patchedTimes, "empty PATCH subset must return the unchanged slot values");

      const snapshotBeforeInvalidPatch = JSON.stringify(
        await db.prepare("SELECT * FROM week_template_slots WHERE id = ?").bind(earlyA.id).first(),
      );
      const invalidPatches = [
        ["unknown key", { extra: 1 }],
        ["equal times", { endTime: "13:00" }],
        ["break equals span", { breakMinutes: 240 }],
        ["break exceeds span", { breakMinutes: 241 }],
        ["unknown area", { areaId: 999999 }],
        ["empty days", { activeDays: [] }],
        ["duplicate days", { activeDays: ["monday", "monday"] }],
        ["bad start", { startTime: "25:00" }],
      ];
      for (const [label, patch] of invalidPatches) {
        await expectApiError(() => template.updateWeekTemplateSlot(earlyA.id, patch), 400, "invalid patch: " + label);
      }
      await expectApiError(() => template.updateWeekTemplateSlot(999999, { breakMinutes: 5 }), 404, "missing patch");
      assert.equal(
        JSON.stringify(await db.prepare("SELECT * FROM week_template_slots WHERE id = ?").bind(earlyA.id).first()),
        snapshotBeforeInvalidPatch,
        "invalid/missing PATCH must not modify any row",
      );

      // DELETE semantics.
      await expectApiError(() => template.deleteWeekTemplateSlot(999999), 404, "missing delete");
      const deleted = await template.deleteWeekTemplateSlot(earlyB.id);
      assert.deepEqual(deleted, { ok: true, deletedSlotId: earlyB.id });
      assert.equal(Number((await db.prepare("SELECT COUNT(*) AS count FROM week_template_slots WHERE id = ?").bind(earlyB.id).first()).count), 0);

      // Area deletion: area referenced only by template slots deletes without replacement and removes its slots.
      const onlySlotArea = await store.createArea({ name: "Phase15 Only Slot Area", colour: "#224466" });
      const onlyId = Number(onlySlotArea.id);
      await template.createWeekTemplateSlot({ areaId: onlyId, startTime: "10:00", endTime: "12:00", activeDays: ["monday"] });
      const onlyDelete = await store.deleteAreaRecord(onlyId);
      assert.equal(onlyDelete.ok, true);
      assert.equal(onlyDelete.deletedAreaId, onlyId);
      assert.equal(onlyDelete.replacementAreaId, null);
      assert.deepEqual(onlyDelete.moved, { staffCount: 0, shiftCount: 0, clockSessionCount: 0, timesheetEntryCount: 0 });
      assert.equal(await store.getAreaById(onlyId), null);
      assert.equal(Number((await db.prepare("SELECT COUNT(*) AS count FROM week_template_slots WHERE area_id = ?").bind(onlyId).first()).count), 0);

      // Replacement: deleted area's slots removed; replacement area's slots unchanged.
      const sourceArea = await store.createArea({ name: "Phase15 Replace Source", colour: "#336699" });
      const destArea = await store.createArea({ name: "Phase15 Replace Dest", colour: "#669933" });
      const sourceId = Number(sourceArea.id);
      const destId = Number(destArea.id);
      await template.createWeekTemplateSlot({ areaId: sourceId, startTime: "08:00", endTime: "12:00", activeDays: ["friday"] });
      const destSlot = await template.createWeekTemplateSlot({ areaId: destId, startTime: "09:00", endTime: "15:00", activeDays: ["saturday", "sunday"] });
      const destRowBefore = JSON.stringify(await db.prepare("SELECT * FROM week_template_slots WHERE id = ?").bind(destSlot.id).first());
      const replaceDelete = await store.deleteAreaRecord(sourceId, destId);
      assert.equal(replaceDelete.ok, true);
      assert.equal(replaceDelete.replacementAreaId, destId);
      assert.deepEqual(replaceDelete.moved, { staffCount: 0, shiftCount: 0, clockSessionCount: 0, timesheetEntryCount: 0 });
      assert.equal(await store.getAreaById(sourceId), null);
      assert.equal(Number((await db.prepare("SELECT COUNT(*) AS count FROM week_template_slots WHERE area_id = ?").bind(sourceId).first()).count), 0);
      assert.equal(
        JSON.stringify(await db.prepare("SELECT * FROM week_template_slots WHERE id = ?").bind(destSlot.id).first()),
        destRowBefore,
        "replacement area template slots must remain unchanged",
      );

      // Atomic rollback on failed area deletion keeps area + template slot.
      const rollbackArea = await store.createArea({ name: "Phase15 Rollback Area", colour: "#996633" });
      const rollbackId = Number(rollbackArea.id);
      await template.createWeekTemplateSlot({ areaId: rollbackId, startTime: "11:00", endTime: "13:00", activeDays: ["monday"] });
      await db
        .prepare("CREATE TRIGGER fail_week_template_delete BEFORE DELETE ON week_template_slots WHEN OLD.area_id = " + rollbackId + " BEGIN SELECT RAISE(ABORT, 'simulated template slot delete failure'); END")
        .run();
      try {
        await assert.rejects(
          store.deleteAreaRecord(rollbackId),
          /simulated template slot delete failure|abort|constraint/i,
          "failed template-slot cleanup must reject area deletion",
        );
      } finally {
        await db.prepare("DROP TRIGGER IF EXISTS fail_week_template_delete").run();
      }
      assert.ok(await store.getAreaById(rollbackId), "failed area deletion must keep the area");
      assert.equal(Number((await db.prepare("SELECT COUNT(*) AS count FROM week_template_slots WHERE area_id = ?").bind(rollbackId).first()).count), 1, "failed area deletion must roll back slot deletion");
    `;
    runTsxCheck(code, {
      label: "AC-64 week-template store CRUD and area-delete cleanup",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});
