import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { cleanupDir, createSeededDatabase, makeTempDir, openDb } from "./helpers.mjs";
import {
  assertRepoFile,
  createFreshMigratedDatabaseFile,
  readRepoText,
  runTsxCheck,
} from "./phase7-helpers.mjs";

// AC-52: manager shift-area management. GET /api/areas adds manager-only usage
// counts (staffCount/shiftCount/clockSessionCount/timesheetEntryCount) while
// employee responses keep { id, name, colour }; POST/PATCH validate trimmed
// name (<=120) and #RRGGBB with case-insensitive duplicate 409 and no write;
// DELETE succeeds for unused areas, returns 409 with no changes for in-use
// areas without a replacement, and with ?replacementAreaId=<other existing id>
// moves all four referencing tables and deletes the area in one atomic batch;
// invalid/non-integer/same/nonexistent replacements and deleting the sole
// remaining area fail with zero data changes. All mutations are manager-only.

const DEFAULT_AREAS = [
  { name: "Manager/Supervisor", colour: "#40406d" },
  { name: "Retail", colour: "#ba4993" },
  { name: "Birthday Party", colour: "#d97706" },
  { name: "Reception and 7D Cinema", colour: "#108f6e" },
  { name: "Guest Experience", colour: "#1f77bc" },
  { name: "7D", colour: "#7c3aed" },
];

const SEED_STAFF_COUNTS = {
  "Manager/Supervisor": 3,
  Retail: 2,
  "Birthday Party": 0,
  "Reception and 7D Cinema": 1,
  "Guest Experience": 3,
  "7D": 0,
};

test("AC-52: area routes expose manager usage counts, validate/create/update/delete with replacement and manager-only RBAC hooks", () => {
  assertRepoFile("src/app/api/areas/route.ts", "Phase 12 requires GET/POST /api/areas");
  assertRepoFile("src/app/api/areas/[id]/route.ts", "Phase 12 requires PATCH/DELETE /api/areas/[id]");
  assertRepoFile("src/lib/store.ts", "Phase 12 area management belongs in src/lib/store.ts");

  const collection = readRepoText("src/app/api/areas/route.ts");
  for (const token of [
    "requireApiUser",
    "requireApiManager",
    "listAreasWithUsage",
    "createArea",
    "rejectUnknownKeys",
    "expectHexColour",
  ]) {
    assert.ok(collection.includes(token), `src/app/api/areas/route.ts must use/export ${token}`);
  }
  assert.match(
    collection,
    /requireApiManager\s*\(\s*\)/,
    "POST /api/areas must require a manager session",
  );
  assert.match(
    collection,
    /maxLength\s*:\s*120/,
    "POST /api/areas must limit area names to 120 characters",
  );

  const item = readRepoText("src/app/api/areas/[id]/route.ts");
  for (const token of [
    "requireApiManager",
    "updateAreaRecord",
    "deleteAreaRecord",
    "replacementAreaId",
    "searchParams",
  ]) {
    assert.ok(item.includes(token), `src/app/api/areas/[id]/route.ts must use ${token}`);
  }
  assert.match(
    item,
    /replacementAreaId/,
    "DELETE /api/areas/[id] must read the replacementAreaId query parameter",
  );

  const store = readRepoText("src/lib/store.ts");
  assert.ok(store.includes("listAreasWithUsage"), "src/lib/store.ts must export listAreasWithUsage");
  assert.match(store, /staffCount/, "store usage records must include staffCount");
  assert.match(store, /shiftCount/, "store usage records must include shiftCount");
  assert.match(store, /clockSessionCount/, "store usage records must include clockSessionCount");
  assert.match(store, /timesheetEntryCount/, "store usage records must include timesheetEntryCount");
});

test("AC-52: store usage counts, trimmed create/update duplicate guards, unused delete and atomic replace-then-delete across all four tables", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const code = `
      import assert from "node:assert/strict";
      const store = await import("./src/lib/store.ts");
      const { getDb } = await import("./src/lib/db.ts");
      assert.equal(typeof store.listAreas, "function", "listAreas must exist");
      assert.equal(typeof store.listAreasWithUsage, "function", "Phase 12 requires store.listAreasWithUsage()");
      assert.equal(typeof store.createArea, "function", "createArea must exist");
      assert.equal(typeof store.updateAreaRecord, "function", "updateAreaRecord must exist");
      assert.equal(typeof store.deleteAreaRecord, "function", "deleteAreaRecord must exist");

      const db = await getDb();
      const now = "2026-12-28T00:00:00.000Z";

      const plain = await store.listAreas();
      assert.equal(plain.length, 6);
      assert.deepEqual(
        plain.map((area) => ({ name: area.name, colour: String(area.colour).toLowerCase() })),
        ${JSON.stringify(DEFAULT_AREAS)},
      );
      for (const area of plain) {
        assert.deepEqual(
          Object.keys(area).sort(),
          ["colour", "id", "name"],
          "listAreas() employee/page shape must stay { id, name, colour }",
        );
      }

      const usage = await store.listAreasWithUsage();
      assert.equal(usage.length, 6);
      const usageByName = new Map(usage.map((area) => [area.name, area]));
      for (const [name, expectedStaff] of Object.entries(${JSON.stringify(SEED_STAFF_COUNTS)})) {
        const area = usageByName.get(name);
        assert.ok(area, "usage list must include " + name);
        assert.equal(Number(area.staffCount), expectedStaff, name + " staffCount");
        assert.equal(Number(area.shiftCount), 0, name + " shiftCount");
        assert.equal(Number(area.clockSessionCount), 0, name + " clockSessionCount");
        assert.equal(Number(area.timesheetEntryCount), 0, name + " timesheetEntryCount");
      }

      const countAreas = async () => Number((await db.prepare("SELECT COUNT(*) AS count FROM areas").first()).count);

      // create trims name, normalizes colour, and rejects case-insensitive duplicates 409 with no write.
      const created = await store.createArea({ name: "  New Area  ", colour: "#AbCdEf" });
      assert.equal(created.name, "New Area", "createArea must trim names");
      assert.equal(String(created.colour).toLowerCase(), "#abcdef", "createArea must normalize colour case");
      assert.notEqual(String(created.colour), "#AbCdEf", "colour should be stored lowercase");
      const afterCreate = await countAreas();
      assert.equal(afterCreate, 7);
      await assert.rejects(
        store.createArea({ name: "  retail ", colour: "#123456" }),
        (err) => {
          assert.equal(Number(err.status), 409, "duplicate area name must be 409");
          assert.match(String(err.message), /exist|duplicate|name/i);
          return true;
        },
        "case-insensitive duplicate area name must be rejected",
      );
      await assert.rejects(store.createArea({ name: "NEW area", colour: "#123456" }), (err) => Number(err.status) === 409);
      assert.equal(await countAreas(), afterCreate, "duplicate create must make no write");

      // update trims/normalizes, allows own case-only rename, rejects duplicate other names 409.
      const updated = await store.updateAreaRecord(Number(created.id), { name: "  NEW AREA  ", colour: "#00Ff00" });
      assert.equal(updated.name, "NEW AREA");
      assert.equal(String(updated.colour).toLowerCase(), "#00ff00");
      const beforeDupUpdate = JSON.stringify(await store.listAreas());
      await assert.rejects(
        store.updateAreaRecord(Number(created.id), { name: "  retail ", colour: "#00ff00" }),
        (err) => Number(err.status) === 409,
        "updating to another area's name case-insensitively must be 409",
      );
      assert.equal(JSON.stringify(await store.listAreas()), beforeDupUpdate, "duplicate update must not change any row");

      // Unused area delete succeeds with zero moved counts.
      const unusedDelete = await store.deleteAreaRecord(Number(created.id));
      assert.ok(unusedDelete && typeof unusedDelete === "object", "deleteAreaRecord must return a result object");
      assert.equal(unusedDelete.ok, true);
      assert.equal(Number(unusedDelete.deletedAreaId), Number(created.id));
      assert.equal(unusedDelete.replacementAreaId, null);
      assert.deepEqual(unusedDelete.moved, {
        staffCount: 0,
        shiftCount: 0,
        clockSessionCount: 0,
        timesheetEntryCount: 0,
      });
      assert.equal(await countAreas(), 6);

      // Create two temporary areas with rows in all four referencing tables.
      const source = await store.createArea({ name: "Phase12 Source", colour: "#112233" });
      const replacement = await store.createArea({ name: "Phase12 Replacement", colour: "#445566" });
      const sourceId = Number(source.id);
      const replacementId = Number(replacement.id);
      const userResult = await db
        .prepare("INSERT INTO users (email, password_hash, role, active, created_at, updated_at) VALUES (?, ?, 'employee', 1, ?, ?)")
        .bind("phase12.area.fixture@kestrel.test", "scrypt$fixture", now, now)
        .run();
      const userId = Number(userResult.lastInsertRowid);
      await db
        .prepare(
          "INSERT INTO employee_profiles (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date, primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days) VALUES (?, 'Fixture', 'Staff', 'Fixture', '', 'casual', '2026-12-28', 1, ?, 3000, 0, 0)",
        )
        .bind(userId, sourceId)
        .run();
      const shiftResult = await db
        .prepare(
          "INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes, notes, status, created_at, updated_at) VALUES (?, 1, ?, '2027-03-01', '09:00', '17:00', 30, 'phase12 fixture', 'published', ?, ?)",
        )
        .bind(userId, sourceId, now, now)
        .run();
      const shiftId = Number(shiftResult.lastInsertRowid);
      await db
        .prepare(
          "INSERT INTO clock_sessions (employee_id, shift_id, location_id, area_id, started_at, ended_at, notes, created_at, updated_at) VALUES (?, ?, 1, ?, ?, ?, 'fixture clock', ?, ?)",
        )
        .bind(userId, shiftId, sourceId, now, now, now, now)
        .run();
      await db
        .prepare(
          "INSERT INTO timesheet_entries (employee_id, shift_id, location_id, area_id, work_date, started_at, ended_at, break_minutes, payable_minutes, notes, status, source, created_at, updated_at) VALUES (?, ?, 1, ?, '2027-03-01', ?, ?, 30, 450, 'fixture timesheet', 'pending', 'clock', ?, ?)",
        )
        .bind(userId, shiftId, sourceId, now, now, now, now)
        .run();

      const usageAfterFixture = new Map((await store.listAreasWithUsage()).map((area) => [area.name, area]));
      assert.equal(Number(usageAfterFixture.get("Phase12 Source").staffCount), 1);
      assert.equal(Number(usageAfterFixture.get("Phase12 Source").shiftCount), 1);
      assert.equal(Number(usageAfterFixture.get("Phase12 Source").clockSessionCount), 1);
      assert.equal(Number(usageAfterFixture.get("Phase12 Source").timesheetEntryCount), 1);

      const refCounts = async (areaId) => {
        const rows = {};
        for (const table of ["employee_profiles", "shifts", "clock_sessions", "timesheet_entries"]) {
          const row = await db
            .prepare("SELECT COUNT(*) AS count FROM " + table + " WHERE area_id = ?")
            .bind(areaId)
            .first();
          rows[table] = Number(row.count);
        }
        return rows;
      };
      const sourceBefore = await refCounts(sourceId);
      assert.deepEqual(sourceBefore, {
        employee_profiles: 1,
        shifts: 1,
        clock_sessions: 1,
        timesheet_entries: 1,
      });

      // In-use delete without replacement -> 409 and zero changes.
      await assert.rejects(
        store.deleteAreaRecord(sourceId),
        (err) => {
          assert.equal(Number(err.status), 409, "in-use delete without replacement must be 409");
          assert.match(String(err.message), /in use|use|replacement/i);
          return true;
        },
      );
      assert.deepEqual(await refCounts(sourceId), sourceBefore, "rejected delete must not move references");
      assert.ok(await store.getAreaById(sourceId), "rejected delete must keep the area");

      // Invalid/same/nonexistent replacement rejections keep all rows intact.
      await assert.rejects(store.deleteAreaRecord(sourceId, sourceId), (err) => Number(err.status) === 400);
      await assert.rejects(store.deleteAreaRecord(sourceId, 999999), (err) => Number(err.status) === 404);
      assert.deepEqual(await refCounts(sourceId), sourceBefore);
      assert.ok(await store.getAreaById(sourceId));

      // Valid replacement moves all four tables and deletes in one atomic batch.
      const moved = await store.deleteAreaRecord(sourceId, replacementId);
      assert.equal(moved.ok, true);
      assert.equal(Number(moved.deletedAreaId), sourceId);
      assert.equal(Number(moved.replacementAreaId), replacementId);
      assert.deepEqual(moved.moved, {
        staffCount: 1,
        shiftCount: 1,
        clockSessionCount: 1,
        timesheetEntryCount: 1,
      });
      assert.equal(await store.getAreaById(sourceId), null, "deleted area must be gone");
      assert.ok(await store.getAreaById(replacementId), "replacement area must remain");
      assert.deepEqual(await refCounts(sourceId), {
        employee_profiles: 0,
        shifts: 0,
        clock_sessions: 0,
        timesheet_entries: 0,
      });
      assert.deepEqual(await refCounts(replacementId), {
        employee_profiles: 1,
        shifts: 1,
        clock_sessions: 1,
        timesheet_entries: 1,
      });

      // Atomic rollback: a failure in the final delete rolls back every move.
      const rollbackSource = await store.createArea({ name: "Phase12 Rollback Source", colour: "#778899" });
      const rollbackDest = await store.createArea({ name: "Phase12 Rollback Dest", colour: "#aabbcc" });
      const rbSourceId = Number(rollbackSource.id);
      const rbDestId = Number(rollbackDest.id);
      const rbUser = await db
        .prepare("INSERT INTO users (email, password_hash, role, active, created_at, updated_at) VALUES (?, ?, 'employee', 1, ?, ?)")
        .bind("phase12.rollback.fixture@kestrel.test", "scrypt$fixture", now, now)
        .run();
      const rbUserId = Number(rbUser.lastInsertRowid);
      await db
        .prepare(
          "INSERT INTO employee_profiles (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date, primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days) VALUES (?, 'Rollback', 'Staff', 'Rollback', '', 'casual', '2026-12-28', 1, ?, 3000, 0, 0)",
        )
        .bind(rbUserId, rbSourceId)
        .run();
      const rbShift = await db
        .prepare(
          "INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes, notes, status, created_at, updated_at) VALUES (?, 1, ?, '2027-03-02', '09:00', '17:00', 0, 'rollback fixture', 'draft', ?, ?)",
        )
        .bind(rbUserId, rbSourceId, now, now)
        .run();
      const rbShiftId = Number(rbShift.lastInsertRowid);
      await db
        .prepare(
          "INSERT INTO clock_sessions (employee_id, shift_id, location_id, area_id, started_at, ended_at, notes, created_at, updated_at) VALUES (?, ?, 1, ?, ?, ?, '', ?, ?)",
        )
        .bind(rbUserId, rbShiftId, rbSourceId, now, now, now, now)
        .run();
      await db
        .prepare(
          "INSERT INTO timesheet_entries (employee_id, shift_id, location_id, area_id, work_date, started_at, ended_at, break_minutes, payable_minutes, notes, status, source, created_at, updated_at) VALUES (?, ?, 1, ?, '2027-03-02', ?, ?, 0, 480, '', 'pending', 'clock', ?, ?)",
        )
        .bind(rbUserId, rbShiftId, rbSourceId, now, now, now, now)
        .run();
      await db
        .prepare("CREATE TRIGGER fail_phase12_area_delete BEFORE DELETE ON areas WHEN OLD.id = " + rbSourceId + " BEGIN SELECT RAISE(ABORT, 'simulated area delete failure'); END")
        .run();
      try {
        await assert.rejects(
          store.deleteAreaRecord(rbSourceId, rbDestId),
          /simulated area delete failure|abort|constraint/i,
          "forced delete failure must reject",
        );
      } finally {
        await db.prepare("DROP TRIGGER IF EXISTS fail_phase12_area_delete").run();
      }
      const rbBefore = await refCounts(rbSourceId);
      assert.deepEqual(rbBefore, {
        employee_profiles: 1,
        shifts: 1,
        clock_sessions: 1,
        timesheet_entries: 1,
      }, "failed replace-then-delete batch must roll back every moved reference");
      assert.deepEqual(await refCounts(rbDestId), {
        employee_profiles: 0,
        shifts: 0,
        clock_sessions: 0,
        timesheet_entries: 0,
      });
      assert.ok(await store.getAreaById(rbSourceId), "failed delete must keep the source area");
    `;
    runTsxCheck(code, {
      label: "AC-52 area store usage/delete/reassignment behavior",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-52: store refuses deleting the sole remaining area without changes", () => {
  const dir = makeTempDir("harbourline-ac52-last-area-");
  try {
    const dbPath = path.join(dir, "last-area.sqlite");
    createFreshMigratedDatabaseFile(dbPath);
    const raw = openDb(dbPath);
    try {
      const now = "2026-12-28T00:00:00.000Z";
      raw.exec("PRAGMA foreign_keys = ON;");
      raw.prepare("INSERT INTO business (id, name, timezone, currency, week_start) VALUES (1, 'Kestrel Pavilion', 'Australia/Sydney', 'AUD', 'monday')").run();
      raw.prepare("INSERT INTO locations (id, name, address, state) VALUES (1, 'Kestrel Pavilion', '1 Harbour Esplanade', 'NSW')").run();
      raw.prepare("INSERT INTO areas (id, name, colour) VALUES (1, 'Only Area', '#40406d')").run();
      raw.prepare("INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at) VALUES (1, 'manager@last.test', 'scrypt$fixture', 'manager', 1, ?, ?)").run(now, now);
      raw.prepare("INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at) VALUES (2, 'worker@last.test', 'scrypt$fixture', 'employee', 1, ?, ?)").run(now, now);
    } finally {
      raw.close();
    }
    const code = `
      import assert from "node:assert/strict";
      const store = await import("./src/lib/store.ts");
      assert.equal(typeof store.deleteAreaRecord, "function");
      assert.equal(typeof store.listAreasWithUsage, "function", "Phase 12 requires store.listAreasWithUsage()");
      const areasBefore = await store.listAreasWithUsage();
      assert.equal(areasBefore.length, 1, "fixture must have exactly one area");
      await assert.rejects(
        store.deleteAreaRecord(1),
        (err) => {
          assert.equal(Number(err.status), 409, "deleting the sole remaining area must be 409");
          assert.match(String(err.message), /last|only|remaining|at least one/i);
          return true;
        },
        "deleting the last remaining area must be refused",
      );
      const stillThere = await store.listAreas();
      assert.equal(stillThere.length, 1, "refused last-area delete must make no changes");
      assert.equal(String(stillThere[0].name), "Only Area");
    `;
    runTsxCheck(code, {
      label: "AC-52 last remaining area refusal",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});
