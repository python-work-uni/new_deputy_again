import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { cleanupDir, createSeededDatabase, repoPath } from "./helpers.mjs";
import { assertRepoFile, readRepoText, runTsxCheck } from "./phase7-helpers.mjs";

// AC-68: manager-only POST /api/shifts/publish-all accepts
// { weekStart, locationId?, mode? } with mode assigned (safe default when
// omitted) / assigned_and_delete_unassigned / all, validates/compares
// assigned drafts as before, scopes to the Monday-Sunday week and optional
// location, rejects unknown keys/invalid values 400, rejects deleting an
// unassigned draft with linked timesheets 409 with zero changes, executes
// updates/deletes/notifications in one atomic batch with all-or-nothing
// validation failures, and returns exact count fields. Schedule UI publishes
// immediately with mode assigned when no unassigned drafts exist, otherwise
// opens an accessible publish-all-dialog with counts, three radio modes, safe
// default, Cancel/Escape/backdrop no-write and error/status handling.

test("AC-68 publish-all route/store source contract: manager-only RBAC, exact allow-list/mode validation, count fields and atomic batch/notification/timesheet-guard tokens", () => {
  assertRepoFile("src/app/api/shifts/publish-all/route.ts", "Phase 15 extends POST /api/shifts/publish-all");
  assertRepoFile("src/lib/schedule-store.ts", "Phase 15 extends src/lib/schedule-store.ts");

  const route = readRepoText("src/app/api/shifts/publish-all/route.ts");
  for (const token of [
    "requireApiManager",
    "parseJsonBody",
    "rejectUnknownKeys",
    "parseWeekStartParam",
    "locationExists",
    "publishAllDrafts",
    "mode",
    "assigned_and_delete_unassigned",
    "ApiError",
    "400",
    "NextResponse.json",
  ]) {
    assert.ok(route.includes(token), `/api/shifts/publish-all must use/export ${token}`);
  }
  assert.match(route, /export\s+async\s+function\s+POST[\s\S]*?requireApiManager\s*\(/, "POST /api/shifts/publish-all must require a manager");
  assert.match(
    route,
    /rejectUnknownKeys\s*\(\s*body\s*,\s*\[\s*"weekStart"\s*,\s*"locationId"\s*,\s*"mode"\s*\]\s*\)/,
    "publish-all must accept exactly weekStart, locationId, mode",
  );
  assert.match(
    route,
    /typeof\s+body\.weekStart\s*!==\s*["']string["']|expectString\s*\(\s*body\.weekStart/,
    "publish-all must require a provided string weekStart",
  );
  assert.match(
    route,
    /expectEnum\s*\(|\[\s*"assigned"\s*,\s*"assigned_and_delete_unassigned"\s*,\s*"all"\s*\]/,
    "publish-all must validate mode assigned/assigned_and_delete_unassigned/all",
  );
  assert.match(route, /value\s*={0,1}\s*["']assigned["']|["']assigned["'][^;]{0,120}:\s*mode|mode\s*:\s*["']assigned["']/i, "publish-all omitted mode must default safely to assigned");
  assert.doesNotMatch(route, /\.exec\s*\(|\.run\s*\(|\.all\s*\(|\.first\s*\(/, "publish-all route must not execute raw SQL");

  const store = readRepoText("src/lib/schedule-store.ts");
  for (const token of [
    "publishAllDrafts",
    "assigned_and_delete_unassigned",
    "assignedPublished",
    "openPublished",
    "unassignedDeleted",
    "unassignedRemaining",
    "db.batch",
    "timesheet_entries",
    "linked timesheet",
  ]) {
    assert.ok(store.includes(token), `schedule-store publish-all must include ${token}`);
  }
  assert.doesNotMatch(store, /node:(?:sqlite|fs)/, "schedule-store must remain on the portable async SQL layer");
});

test("AC-68 publish-all store modes: omitted assigned-only safe default/legacy, assigned_and_delete_unassigned success + linked-timesheet 409 zero changes, all open publish, counts/notifications/location scope, validation atomicity and inactive employee guard", () => {
  assertRepoFile("src/app/api/shifts/publish-all/route.ts", "Phase 15 extends POST /api/shifts/publish-all");
  const { dir, dbPath } = createSeededDatabase();
  try {
    const code = `
      import assert from "node:assert/strict";
      const scheduleStore = await import("./src/lib/schedule-store.ts");
      const staffStore = await import("./src/lib/store.ts");
      const { getDb } = await import("./src/lib/db.ts");
      assert.equal(typeof scheduleStore.publishAllDrafts, "function", "schedule-store must export publishAllDrafts");
      const db = await getDb();
      const now = "2026-12-30T00:00:00.000Z";
      const insertShift = async (input) => {
        const result = await db
          .prepare(
            "INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes, notes, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          )
          .bind(
            input.employeeId,
            input.locationId ?? 1,
            input.areaId,
            input.workDate,
            input.startTime,
            input.endTime,
            input.breakMinutes ?? 0,
            input.notes ?? "",
            input.status,
            now,
            now,
          )
          .run();
        return Number(result.lastInsertRowid);
      };
      const readShift = async (id) => db.prepare("SELECT * FROM shifts WHERE id = ?").bind(id).first();
      const countTable = async (sql, ...params) => Number((await db.prepare(sql).bind(...params).first()).count);
      const notificationRowsFor = async (ids) => {
        if (ids.length === 0) return [];
        const placeholders = ids.map(() => "?").join(",");
        return db
          .prepare("SELECT user_id, type, entity_id FROM notifications WHERE entity_id IN (" + placeholders + ") ORDER BY id")
          .bind(...ids)
          .all()
          .then((rows) => rows.map((row) => ({ userId: Number(row.user_id), type: String(row.type), entityId: Number(row.entity_id) })));
      };
      const expectApiError = async (fn, status, label, pattern) => {
        let error = null;
        try {
          await fn();
        } catch (caught) {
          error = caught;
        }
        assert.ok(error, label + " must throw");
        assert.equal(Number(error.status), status, label + " must throw status " + status + " (got " + error.status + ": " + error.message + ")");
        if (pattern) assert.match(String(error.message), pattern, label + " error message");
      };

      // Validation on the store itself.
      for (const [label, input, pattern] of [
        ["Tuesday weekStart", { weekStart: "2032-01-06", locationId: 1 }, null],
        ["invalid weekStart", { weekStart: "nope", locationId: 1 }, null],
        ["missing weekStart", { weekStart: undefined, locationId: 1 }, null],
        ["unknown location", { weekStart: "2032-01-05", locationId: 999999 }, null],
        ["zero location", { weekStart: "2032-01-05", locationId: 0 }, null],
        ["invalid mode", { weekStart: "2032-01-05", locationId: 1, mode: "bogus" }, null],
        ["null mode", { weekStart: "2032-01-05", locationId: 1, mode: null }, null],
      ]) {
        await expectApiError(() => scheduleStore.publishAllDrafts(input), 400, "publish-all validation: " + label, pattern);
      }

      const RESPONSE_KEYS = [
        "assignedPublished",
        "mode",
        "openPublished",
        "published",
        "shifts",
        "unassignedDeleted",
        "unassignedRemaining",
        "warnings",
      ];
      const assertResponseShape = (result, label) => {
        assert.deepEqual(Object.keys(result).sort(), RESPONSE_KEYS, label + " response keys must be exact");
        assert.deepEqual(result.warnings, [], label + " warnings must be []");
      };

      // W1: omitted mode defaults safely to assigned; unassigned drafts remain draft and counted as remaining.
      const w1 = "2032-01-05";
      const a1 = await insertShift({ employeeId: 2, areaId: 1, workDate: w1, startTime: "09:00", endTime: "13:00", notes: "W1 A1", status: "draft" });
      const a2 = await insertShift({ employeeId: 3, areaId: 2, workDate: "2032-01-06", startTime: "10:00", endTime: "14:00", notes: "W1 A2", status: "draft" });
      const u1 = await insertShift({ employeeId: null, areaId: 3, workDate: "2032-01-07", startTime: "09:00", endTime: "12:00", notes: "W1 U1", status: "draft" });
      const u2 = await insertShift({ employeeId: null, areaId: 4, workDate: "2032-01-08", startTime: "10:00", endTime: "13:00", notes: "W1 U2", status: "draft" });
      const pOpen = await insertShift({ employeeId: null, areaId: 2, workDate: "2032-01-09", startTime: "09:00", endTime: "11:00", notes: "W1 published open", status: "published" });
      const pAssigned = await insertShift({ employeeId: 2, areaId: 1, workDate: "2032-01-09", startTime: "12:00", endTime: "16:00", notes: "W1 published assigned", status: "published" });
      const pOpenBefore = JSON.stringify(await readShift(pOpen));
      const pAssignedBefore = JSON.stringify(await readShift(pAssigned));
      const w1Result = await scheduleStore.publishAllDrafts({ weekStart: w1, locationId: 1 });
      assertResponseShape(w1Result, "W1 omitted mode");
      assert.equal(w1Result.mode, "assigned", "omitted mode must default to assigned");
      assert.equal(w1Result.published, 2);
      assert.equal(w1Result.assignedPublished, 2);
      assert.equal(w1Result.openPublished, 0);
      assert.equal(w1Result.unassignedDeleted, 0);
      assert.equal(w1Result.unassignedRemaining, 2);
      assert.deepEqual(w1Result.shifts.map((s) => s.id).sort((x, y) => x - y), [a1, a2].sort((x, y) => x - y));
      assert.ok(w1Result.shifts.every((s) => s.status === "published" && s.employeeId !== null));
      assert.equal(String((await readShift(u1)).status), "draft", "assigned mode must leave unassigned draft U1 untouched");
      assert.equal(String((await readShift(u2)).status), "draft", "assigned mode must leave unassigned draft U2 untouched");
      assert.equal(JSON.stringify(await readShift(pOpen)), pOpenBefore);
      assert.equal(JSON.stringify(await readShift(pAssigned)), pAssignedBefore);
      assert.deepEqual(
        await notificationRowsFor([a1, a2, u1, u2, pOpen, pAssigned]),
        [
          { userId: 2, type: "shift_published", entityId: a1 },
          { userId: 3, type: "shift_published", entityId: a2 },
        ],
        "assigned mode must notify only newly published assigned shifts",
      );

      // W2: assigned_and_delete_unassigned publishes assigned and deletes unassigned drafts, notifying only assigned.
      const w2 = "2032-01-12";
      const b1 = await insertShift({ employeeId: 2, areaId: 1, workDate: w2, startTime: "09:00", endTime: "13:00", notes: "W2 A1", status: "draft" });
      const b2 = await insertShift({ employeeId: null, areaId: 3, workDate: "2032-01-14", startTime: "09:00", endTime: "12:00", notes: "W2 U1", status: "draft" });
      const b3 = await insertShift({ employeeId: null, areaId: 4, workDate: "2032-01-15", startTime: "10:00", endTime: "13:00", breakMinutes: 15, notes: "W2 U2", status: "draft" });
      const w2Result = await scheduleStore.publishAllDrafts({ weekStart: w2, locationId: 1, mode: "assigned_and_delete_unassigned" });
      assertResponseShape(w2Result, "W2 delete-unassigned");
      assert.equal(w2Result.mode, "assigned_and_delete_unassigned");
      assert.equal(w2Result.published, 1);
      assert.equal(w2Result.assignedPublished, 1);
      assert.equal(w2Result.openPublished, 0);
      assert.equal(w2Result.unassignedDeleted, 2);
      assert.equal(w2Result.unassignedRemaining, 0);
      assert.deepEqual(w2Result.shifts.map((s) => s.id), [b1]);
      assert.equal(String((await readShift(b1)).status), "published");
      assert.equal(await readShift(b2), undefined, "unassigned draft U1 must be deleted");
      assert.equal(await readShift(b3), undefined, "unassigned draft U2 must be deleted");
      assert.deepEqual(
        await notificationRowsFor([b1, b2, b3]),
        [{ userId: 2, type: "shift_published", entityId: b1 }],
        "assigned_and_delete_unassigned must notify only assigned employees",
      );

      // W3: linked timesheet on any unassigned draft rejects 409 with zero changes.
      const w3 = "2032-01-19";
      const c1 = await insertShift({ employeeId: 2, areaId: 1, workDate: w3, startTime: "09:00", endTime: "13:00", notes: "W3 A1", status: "draft" });
      const c2 = await insertShift({ employeeId: null, areaId: 3, workDate: "2032-01-21", startTime: "09:00", endTime: "12:00", notes: "W3 U1 linked", status: "draft" });
      const linkedEntry = await db
        .prepare("INSERT INTO timesheet_entries (employee_id, shift_id, created_at) VALUES (?, ?, ?)")
        .bind(2, c2, now)
        .run();
      await expectApiError(
        () => scheduleStore.publishAllDrafts({ weekStart: w3, locationId: 1, mode: "assigned_and_delete_unassigned" }),
        409,
        "linked unassigned draft delete",
        /linked timesheet/i,
      );
      assert.equal(String((await readShift(c1)).status), "draft", "409 must leave assigned draft unpublished");
      assert.equal(String((await readShift(c2)).status), "draft", "409 must leave linked unassigned draft in place");
      assert.ok(await readShift(c2));
      assert.ok(await db.prepare("SELECT id FROM timesheet_entries WHERE id = ?").bind(Number(linkedEntry.lastInsertRowid)).first(), "409 must keep linked timesheet entry");
      assert.deepEqual(await notificationRowsFor([c1, c2]), [], "409 must create no notifications");

      // W4: all mode publishes assigned plus unassigned as Open shifts with no deletes.
      const w4 = "2032-01-26";
      const d1 = await insertShift({ employeeId: 2, areaId: 1, workDate: w4, startTime: "09:00", endTime: "13:00", notes: "W4 A1", status: "draft" });
      const d2 = await insertShift({ employeeId: null, areaId: 3, workDate: "2032-01-28", startTime: "09:00", endTime: "12:00", notes: "W4 U1", status: "draft" });
      const d3 = await insertShift({ employeeId: null, areaId: 4, workDate: "2032-01-29", startTime: "10:00", endTime: "13:00", notes: "W4 U2", status: "draft" });
      const w4Result = await scheduleStore.publishAllDrafts({ weekStart: w4, locationId: 1, mode: "all" });
      assertResponseShape(w4Result, "W4 all");
      assert.equal(w4Result.mode, "all");
      assert.equal(w4Result.published, 3);
      assert.equal(w4Result.assignedPublished, 1);
      assert.equal(w4Result.openPublished, 2);
      assert.equal(w4Result.unassignedDeleted, 0);
      assert.equal(w4Result.unassignedRemaining, 0);
      const w4ById = new Map(w4Result.shifts.map((s) => [s.id, s]));
      assert.equal(w4ById.get(d1).status, "published");
      assert.equal(w4ById.get(d1).isOpen, false);
      assert.equal(w4ById.get(d2).status, "published");
      assert.equal(w4ById.get(d2).isOpen, true, "unassigned draft published via all mode must become an open shift");
      assert.equal(w4ById.get(d3).status, "published");
      assert.equal(w4ById.get(d3).isOpen, true);
      assert.deepEqual(
        await notificationRowsFor([d1, d2, d3]),
        [{ userId: 2, type: "shift_published", entityId: d1 }],
        "all mode must notify only the assigned employee (no notifications for open shifts)",
      );

      // W5: legacy assigned-only omitted mode without location (all locations).
      const w5 = "2032-02-02";
      const e1 = await insertShift({ employeeId: 2, areaId: 1, workDate: w5, startTime: "09:00", endTime: "13:00", notes: "W5 A1", status: "draft" });
      const e2 = await insertShift({ employeeId: 3, areaId: 2, workDate: "2032-02-03", startTime: "10:00", endTime: "14:00", notes: "W5 A2", status: "draft" });
      const w5Result = await scheduleStore.publishAllDrafts({ weekStart: w5 });
      assertResponseShape(w5Result, "W5 legacy assigned-only");
      assert.equal(w5Result.mode, "assigned");
      assert.equal(w5Result.published, 2);
      assert.equal(w5Result.assignedPublished, 2);
      assert.equal(w5Result.openPublished, 0);
      assert.equal(w5Result.unassignedDeleted, 0);
      assert.equal(w5Result.unassignedRemaining, 0);
      assert.deepEqual(w5Result.shifts.map((s) => s.id).sort((x, y) => x - y), [e1, e2].sort((x, y) => x - y));
      assert.equal(String((await readShift(e1)).status), "published");
      assert.equal(String((await readShift(e2)).status), "published");

      // W6: pairwise overlap validation fails all-or-nothing for every mode (including deleting unassigned drafts).
      const w6 = "2032-02-09";
      const f1 = await insertShift({ employeeId: 2, areaId: 1, workDate: w6, startTime: "09:00", endTime: "13:00", notes: "W6 A1", status: "draft" });
      const f2 = await insertShift({ employeeId: 2, areaId: 2, workDate: w6, startTime: "11:00", endTime: "15:00", notes: "W6 A2 overlap", status: "draft" });
      const f3 = await insertShift({ employeeId: null, areaId: 3, workDate: "2032-02-10", startTime: "09:00", endTime: "12:00", notes: "W6 U1", status: "draft" });
      for (const mode of ["assigned", "assigned_and_delete_unassigned", "all"]) {
        await expectApiError(
          () => scheduleStore.publishAllDrafts({ weekStart: w6, locationId: 1, mode }),
          409,
          "pairwise overlap " + mode,
          /overlap|conflict/i,
        );
        assert.equal(String((await readShift(f1)).status), "draft", mode + " failure must keep A1 draft");
        assert.equal(String((await readShift(f2)).status), "draft", mode + " failure must keep A2 draft");
        assert.ok(await readShift(f3), mode + " failure must not delete unassigned draft");
        assert.equal(String((await readShift(f3)).status), "draft");
      }
      assert.deepEqual(await notificationRowsFor([f1, f2, f3]), [], "failed validation must create no notifications");

      // W7: invalid unassigned timing fails all mode atomically, but assigned mode ignores unassigned drafts.
      const w7 = "2032-02-16";
      const g1 = await insertShift({ employeeId: 2, areaId: 1, workDate: w7, startTime: "09:00", endTime: "13:00", notes: "W7 A1", status: "draft" });
      const g2 = await insertShift({ employeeId: null, areaId: 3, workDate: "2032-02-17", startTime: "09:00", endTime: "09:00", notes: "W7 invalid open", status: "draft" });
      await expectApiError(
        () => scheduleStore.publishAllDrafts({ weekStart: w7, locationId: 1, mode: "all" }),
        400,
        "all mode invalid unassigned timing",
      );
      assert.equal(String((await readShift(g1)).status), "draft", "all-mode timing failure must leave assigned draft unchanged");
      assert.equal(String((await readShift(g2)).status), "draft", "all-mode timing failure must leave unassigned draft unchanged");
      assert.deepEqual(await notificationRowsFor([g1, g2]), []);
      const gAssigned = await scheduleStore.publishAllDrafts({ weekStart: w7, locationId: 1, mode: "assigned" });
      assert.equal(gAssigned.mode, "assigned");
      assert.equal(gAssigned.published, 1);
      assert.equal(gAssigned.assignedPublished, 1);
      assert.equal(gAssigned.unassignedRemaining, 1);
      assert.equal(String((await readShift(g1)).status), "published");
      assert.equal(String((await readShift(g2)).status), "draft", "assigned mode must ignore invalid unassigned drafts");
      assert.deepEqual(await notificationRowsFor([g1, g2]), [{ userId: 2, type: "shift_published", entityId: g1 }]);

      // W8: inactive assigned employee rejects 409 with zero changes in assigned/all modes.
      const w8 = "2032-02-23";
      const inactiveUser = await db
        .prepare("INSERT INTO users (email, password_hash, role, active, created_at, updated_at) VALUES (?, ?, 'employee', 0, ?, ?)")
        .bind("phase15.inactive.publish@kestrel.test", "scrypt$fixture", now, now)
        .run();
      const inactiveId = Number(inactiveUser.lastInsertRowid);
      await db
        .prepare("INSERT INTO employee_profiles (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date, primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days) VALUES (?, 'Inactive', 'Publish', 'Inactive', '', 'casual', '2026-12-30', 1, 1, 3000, 0, 0)")
        .bind(inactiveId)
        .run();
      const h1 = await insertShift({ employeeId: inactiveId, areaId: 1, workDate: w8, startTime: "09:00", endTime: "13:00", notes: "W8 inactive", status: "draft" });
      const h2 = await insertShift({ employeeId: null, areaId: 2, workDate: "2032-02-24", startTime: "09:00", endTime: "12:00", notes: "W8 U1", status: "draft" });
      for (const mode of ["assigned", "all", "assigned_and_delete_unassigned"]) {
        await expectApiError(
          () => scheduleStore.publishAllDrafts({ weekStart: w8, locationId: 1, mode }),
          409,
          "inactive assigned " + mode,
          /inactive/i,
        );
        assert.equal(String((await readShift(h1)).status), "draft");
        assert.equal(String((await readShift(h2)).status), "draft");
      }
      assert.deepEqual(await notificationRowsFor([h1, h2]), []);

      // W9: location scope applies to counts/publishing; omitted location covers all locations.
      const w9 = "2032-03-01";
      const tempLocation = await staffStore.createLocation({ name: "Phase15 Publish Temp", address: "7 Test Rd", state: "NSW" });
      const tempId = Number(tempLocation.id);
      const i1 = await insertShift({ employeeId: 2, areaId: 1, workDate: w9, startTime: "09:00", endTime: "13:00", notes: "W9 A1 loc1", status: "draft" });
      const i2 = await insertShift({ employeeId: null, areaId: 3, workDate: w9, startTime: "10:00", endTime: "11:00", notes: "W9 U1 loc1", status: "draft" });
      const i3 = await insertShift({ employeeId: null, areaId: 4, locationId: tempId, workDate: "2032-03-02", startTime: "10:00", endTime: "11:00", notes: "W9 U2 loc2", status: "draft" });
      const scoped = await scheduleStore.publishAllDrafts({ weekStart: w9, locationId: 1, mode: "assigned" });
      assert.equal(scoped.published, 1);
      assert.equal(scoped.assignedPublished, 1);
      assert.equal(scoped.unassignedRemaining, 1, "location-scoped remaining counts only unassigned drafts in that location");
      assert.equal(String((await readShift(i1)).status), "published");
      assert.equal(String((await readShift(i2)).status), "draft");
      assert.equal(String((await readShift(i3)).status), "draft");
      const allLocations = await scheduleStore.publishAllDrafts({ weekStart: w9, mode: "assigned" });
      assert.equal(allLocations.published, 0, "assigned shift already published; no remaining assigned drafts");
      assert.equal(allLocations.unassignedRemaining, 2, "omitted locationId scopes across all locations");
      assert.equal(String((await readShift(i2)).status), "draft");
      assert.equal(String((await readShift(i3)).status), "draft");
    `;
    runTsxCheck(code, {
      label: "AC-68 publish-all store modes and atomicity",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-68 publish-all UI source: mixed-scope dialog counts, three radio options/default, immediate assigned-only path, Cancel/Escape/backdrop no-write, role alert/status and exact modes", () => {
  assertRepoFile("src/components/ScheduleClient.tsx", "Phase 15 UI lives in ScheduleClient.tsx");
  const dir = repoPath("src/components");
  const source = readdirSync(dir)
    .filter((name) => name.endsWith(".tsx"))
    .map((name) => readRepoText(`src/components/${name}`))
    .join("\n");

  for (const token of [
    "publish-all-dialog",
    "publish-all-counts",
    "Publish all drafts",
    "Publish assigned shifts only",
    "Publish assigned shifts & delete unassigned drafts",
    "Publish all (including unassigned as Open shifts)",
    "assigned",
    "assigned_and_delete_unassigned",
    "all",
    "confirm-publish-all",
    "Confirm publish",
    "Cancel",
    "assignedDrafts",
    "unassignedDrafts",
    "/api/shifts/publish-all",
    "role=\"alert\"",
    "role=\"status\"",
  ]) {
    assert.ok(source.includes(token), `Schedule publish-all UI must include ${token}`);
  }
  assert.match(
    source,
    /unassignedDrafts\s*===\s*0|unassignedDrafts\s*<\s*1|!\s*unassignedDrafts/,
    "publish-all must detect the no-unassigned-drafts immediate path",
  );
  assert.match(
    source,
    /mode:\s*["']assigned["']|mode\s*=\s*["']assigned["']/,
    "publish-all must send mode assigned for the immediate/assigned-only path",
  );
  assert.match(
    source,
    /defaultChecked|checked=\{\s*[^}]*["']assigned["']|value\s*=\s*["']assigned["']/,
    "publish-all dialog must default to the assigned-only radio option",
  );
  assert.ok(
    source.includes("publish-all-dialog") && source.includes("Modal"),
    "publish-all dialog must use the accessible Modal (role dialog, Escape/backdrop/Cancel close)",
  );
});
