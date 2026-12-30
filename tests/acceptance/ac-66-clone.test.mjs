import test from "node:test";
import assert from "node:assert/strict";
import { cleanupDir, createSeededDatabase } from "./helpers.mjs";
import { assertRepoFile, readRepoText, runTsxCheck } from "./phase7-helpers.mjs";

// AC-66: manager-only POST /api/shifts/{id}/clone accepts exactly {} (unknown
// keys/malformed body 400, invalid id 400, missing source 404, 401/403) and
// atomically creates an unassigned draft copy with the same date/area/
// location/start/end/break/notes regardless of source assigned/open or draft/
// published status or linked timesheets, with no conflict checks, dedupe or
// notifications, returning 201 { shift, warnings: [] }. Existing duplicate
// behavior stays unchanged. Manager GET /api/schedule records include
// hasLinkedTimesheets (true iff timesheet entries reference the shift);
// employee schedule responses omit it and expose no draft/template/cost data.

test("AC-66 clone route/store source contract: manager-only exact {} body validation, 400/404/201 shapes, no raw SQL and unchanged duplicate route", () => {
  assertRepoFile("src/app/api/shifts/[id]/clone/route.ts", "Phase 15 requires POST /api/shifts/[id]/clone");
  assertRepoFile("src/app/api/shifts/[id]/duplicate/route.ts", "Phase 15 keeps POST /api/shifts/[id]/duplicate");

  const cloneRoute = readRepoText("src/app/api/shifts/[id]/clone/route.ts");
  for (const token of [
    "requireApiManager",
    "parseIdParam",
    "parseJsonBody",
    "rejectUnknownKeys",
    "cloneShift",
    "ApiError",
    "404",
    "warnings",
    "201",
  ]) {
    assert.ok(cloneRoute.includes(token), `/api/shifts/[id]/clone must use/export ${token}`);
  }
  assert.match(cloneRoute, /export\s+async\s+function\s+POST[\s\S]*?requireApiManager\s*\(/, "POST /api/shifts/[id]/clone must require a manager");
  assert.match(cloneRoute, /parseIdParam\s*\(/, "clone route must validate the shift id with parseIdParam");
  assert.match(
    cloneRoute,
    /rejectUnknownKeys\s*\(\s*body\s*,\s*\[\s*\]\s*\)/,
    "clone route must accept exactly {} (reject every unknown key with 400)",
  );
  assert.match(
    cloneRoute,
    /NextResponse\.json\(\s*\{\s*shift[^}]*warnings[^}]*\}\s*,\s*\{\s*status:\s*201\s*\}\s*\)/,
    "clone success must return 201 { shift, warnings }",
  );
  assert.doesNotMatch(cloneRoute, /\.exec\s*\(|\.run\s*\(|\.all\s*\(|\.first\s*\(/, "clone route must not execute raw SQL");
  assert.doesNotMatch(cloneRoute, /console\.(?:log|error|warn)/, "clone route must not log secrets or payloads");

  const duplicateRoute = readRepoText("src/app/api/shifts/[id]/duplicate/route.ts");
  assert.match(duplicateRoute, /duplicateShift\s*\(/, "duplicate route must still use duplicateShift");
  assert.match(
    duplicateRoute,
    /rejectUnknownKeys\s*\(\s*body\s*,\s*\[\s*"date"\s*,\s*"startTime"\s*,\s*"endTime"\s*,\s*"employeeId"\s*,\s*"status"\s*\]\s*\)/,
    "duplicate route must keep its existing override allow-list unchanged",
  );
  assert.doesNotMatch(duplicateRoute, /cloneShift/, "duplicate route must remain independent of clone");

  const scheduleStore = readRepoText("src/lib/schedule-store.ts");
  for (const token of ["cloneShift", "hasLinkedTimesheets", "timesheet_entries"]) {
    assert.ok(scheduleStore.includes(token), `schedule-store must include ${token}`);
  }
  assert.match(
    scheduleStore,
    /export\s+(?:async\s+)?function\s+cloneShift\b|export\s+const\s+cloneShift\b/,
    "schedule-store must export cloneShift",
  );
});

test("AC-66 clone store: assigned/open/draft/published/linked sources become same-date unassigned drafts preserving fields, no conflicts/notifications, source untouched, linked-draft delete guard, duplicate unchanged and manager-only hasLinkedTimesheets/employee privacy", () => {
  assertRepoFile("src/app/api/shifts/[id]/clone/route.ts", "Phase 15 requires POST /api/shifts/[id]/clone");
  const { dir, dbPath } = createSeededDatabase();
  try {
    const code = `
      import assert from "node:assert/strict";
      const scheduleStore = await import("./src/lib/schedule-store.ts");
      const { getDb } = await import("./src/lib/db.ts");
      assert.equal(typeof scheduleStore.cloneShift, "function", "schedule-store must export cloneShift");
      assert.equal(typeof scheduleStore.duplicateShift, "function", "schedule-store must keep duplicateShift");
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
            input.breakMinutes,
            input.notes,
            input.status,
            now,
            now,
          )
          .run();
        return Number(result.lastInsertRowid);
      };
      const countWhere = async (sql, ...params) => Number((await db.prepare(sql).bind(...params).first()).count);
      const readShift = async (id) => db.prepare("SELECT * FROM shifts WHERE id = ?").bind(id).first();
      const insertTimesheet = async (employeeId, shiftId) => {
        const result = await db
          .prepare("INSERT INTO timesheet_entries (employee_id, shift_id, created_at) VALUES (?, ?, ?)")
          .bind(employeeId, shiftId, now)
          .run();
        return Number(result.lastInsertRowid);
      };

      const s1 = await insertShift({ employeeId: 2, areaId: 1, workDate: "2032-06-07", startTime: "09:00", endTime: "17:00", breakMinutes: 30, notes: "clone assigned published", status: "published" });
      const s2 = await insertShift({ employeeId: null, areaId: 2, workDate: "2032-06-08", startTime: "10:00", endTime: "14:00", breakMinutes: 0, notes: "clone open published", status: "published" });
      const s3 = await insertShift({ employeeId: 3, areaId: 3, workDate: "2032-06-09", startTime: "11:00", endTime: "15:00", breakMinutes: 15, notes: "clone draft", status: "draft" });
      const s4 = await insertShift({ employeeId: 5, areaId: 4, workDate: "2032-06-10", startTime: "08:00", endTime: "12:00", breakMinutes: 0, notes: "clone linked published", status: "published" });
      const s5 = await insertShift({ employeeId: 3, areaId: 5, workDate: "2032-06-11", startTime: "09:00", endTime: "12:00", breakMinutes: 0, notes: "clone linked draft", status: "draft" });
      await insertTimesheet(5, s4);
      await insertTimesheet(3, s5);

      // Extra overlap + approved leave for Owen on S1's date must not block clone (no conflict validation).
      const overlapId = await insertShift({ employeeId: 2, areaId: 6, workDate: "2032-06-07", startTime: "13:00", endTime: "17:00", breakMinutes: 0, notes: "overlap for clone", status: "draft" });
      await db
        .prepare("INSERT INTO leave_requests (employee_id, type, start_date, end_date, reason, status, manager_note, decided_by, decided_at, created_at, updated_at) VALUES (2, 'annual', '2032-06-07', '2032-06-07', 'phase15 clone leave', 'approved', NULL, 1, ?, ?, ?)")
        .bind(now, now, now)
        .run();

      const sourceIds = [s1, s2, s3, s4, s5];
      const sourcesBefore = JSON.stringify(await db.prepare("SELECT * FROM shifts WHERE id IN (?, ?, ?, ?, ?, ?) ORDER BY id").bind(...sourceIds, overlapId).all());
      const notificationsBefore = await countWhere("SELECT COUNT(*) AS count FROM notifications");

      const clonePairs = [];
      for (const sourceId of [...sourceIds, s1]) {
        const result = await scheduleStore.cloneShift(sourceId);
        assert.deepEqual(Object.keys(result).sort(), ["shift", "warnings"], "cloneShift result must be { shift, warnings }");
        assert.deepEqual(result.warnings, [], "clone must return an empty warnings array");
        const sourceRow = await readShift(sourceId);
        const clone = result.shift;
        assert.ok(Number.isInteger(clone.id) && clone.id !== sourceId);
        assert.equal(clone.date, String(sourceRow.work_date), "clone must preserve same date");
        assert.equal(clone.areaId, Number(sourceRow.area_id), "clone must preserve area");
        assert.equal(clone.locationId, Number(sourceRow.location_id), "clone must preserve location");
        assert.equal(clone.startTime, String(sourceRow.start_time), "clone must preserve start time");
        assert.equal(clone.endTime, String(sourceRow.end_time), "clone must preserve end time");
        assert.equal(clone.breakMinutes, Number(sourceRow.break_minutes), "clone must preserve break minutes");
        assert.equal(clone.notes, String(sourceRow.notes ?? ""), "clone must preserve notes");
        assert.equal(clone.employeeId, null, "clone must always be unassigned");
        assert.equal(clone.status, "draft", "clone must always be a draft");
        assert.equal(clone.isOpen, false, "unassigned draft clone is not an open published shift");
        assert.equal(
          clone.durationMinutes,
          (() => {
            const [sh, sm] = String(sourceRow.start_time).split(":").map(Number);
            const [eh, em] = String(sourceRow.end_time).split(":").map(Number);
            const span = (eh * 60 + em) - (sh * 60 + sm);
            return (span > 0 ? span : span + 1440) - Number(sourceRow.break_minutes);
          })(),
          "clone must compute the same duration as its source",
        );
        clonePairs.push({ sourceId, cloneId: clone.id });
      }
      assert.equal(clonePairs.slice(0, 5).map((pair) => pair.sourceId).join(","), [s1, s2, s3, s4, s5].join(","));
      assert.equal(clonePairs[0].sourceId, s1);
      assert.equal(clonePairs[5].sourceId, s1, "cloning the same source twice must succeed without dedupe");
      assert.notEqual(clonePairs[0].cloneId, clonePairs[5].cloneId, "each clone must be a distinct shift row");
      assert.equal(
        JSON.stringify(await db.prepare("SELECT * FROM shifts WHERE id IN (?, ?, ?, ?, ?, ?) ORDER BY id").bind(...sourceIds, overlapId).all()),
        sourcesBefore,
        "clone must never modify any source shift",
      );
      assert.equal(await countWhere("SELECT COUNT(*) AS count FROM notifications"), notificationsBefore, "clone must create no notifications");

      const linkedClone = clonePairs.find((pair) => pair.sourceId === s4).cloneId;
      const draftLinkedClone = clonePairs.find((pair) => pair.sourceId === s5).cloneId;
      assert.equal(await countWhere("SELECT COUNT(*) AS count FROM timesheet_entries WHERE shift_id = ?", linkedClone), 0, "clone must not copy linked timesheet entries");
      assert.equal(await countWhere("SELECT COUNT(*) AS count FROM timesheet_entries WHERE shift_id = ?", draftLinkedClone), 0, "draft linked clone must not copy linked timesheet entries");

      // Server-side delete guard for draft with linked timesheet remains.
      await assert.rejects(
        scheduleStore.deleteShift(s5),
        (err) => Number(err.status) === 409 && /linked timesheet/i.test(String(err.message)),
        "draft with linked timesheet must remain 409-protected on delete",
      );
      assert.ok(await readShift(s5), "blocked draft delete must keep the row");
      await assert.rejects(
        scheduleStore.cloneShift(999999),
        (err) => Number(err.status) === 404,
        "clone missing source must reject 404",
      );

      // Existing duplicate behavior unchanged: keeps assigned employee by default, validates conflicts, override status publishes with notification, unassigned override allowed.
      const dup = await scheduleStore.duplicateShift(s1, { date: "2032-06-14" });
      assert.equal(dup.shift.employeeId, 2, "duplicate must keep source employee by default (unlike clone)");
      assert.equal(dup.shift.status, "draft");
      assert.equal(dup.shift.date, "2032-06-14");
      assert.equal(dup.shift.notes, "clone assigned published");
      assert.equal(await countWhere("SELECT COUNT(*) AS count FROM notifications"), notificationsBefore, "draft duplicate must not notify");
      await assert.rejects(
        scheduleStore.duplicateShift(s1, { date: "2032-06-07" }),
        (err) => Number(err.status) === 409 && /overlap|conflict/i.test(String(err.message)),
        "duplicate must still reject overlapping employee shifts",
      );
      const dupPub = await scheduleStore.duplicateShift(s1, { date: "2032-06-15", status: "published" });
      assert.equal(dupPub.shift.employeeId, 2);
      assert.equal(dupPub.shift.status, "published");
      assert.equal(await countWhere("SELECT COUNT(*) AS count FROM notifications"), notificationsBefore + 1, "published assigned duplicate keeps existing notification behavior");
      const dupOpen = await scheduleStore.duplicateShift(s1, { date: "2032-06-16", employeeId: null });
      assert.equal(dupOpen.shift.employeeId, null);
      assert.equal(dupOpen.shift.status, "draft");
      assert.equal(await countWhere("SELECT COUNT(*) AS count FROM notifications"), notificationsBefore + 1, "unassigned draft duplicate must not notify");

      // Manager schedule records expose hasLinkedTimesheets; employees omit it and see no draft/template/cost data.
      const managerSchedule = await scheduleStore.listSchedule({ role: "manager", weekStart: "2032-06-07", locationId: 1 });
      const managerShifts = managerSchedule.shifts;
      assert.ok(managerShifts.length >= 8);
      for (const shift of managerShifts) {
        assert.equal(typeof shift.hasLinkedTimesheets, "boolean", "every manager schedule shift must expose boolean hasLinkedTimesheets");
      }
      assert.equal(managerShifts.find((shift) => shift.id === s4).hasLinkedTimesheets, true, "shift with a timesheet entry must be hasLinkedTimesheets true");
      assert.equal(managerShifts.find((shift) => shift.id === s5).hasLinkedTimesheets, true, "draft shift with a timesheet entry must be hasLinkedTimesheets true");
      assert.equal(managerShifts.find((shift) => shift.id === s1).hasLinkedTimesheets, false, "shift without timesheet entries must be hasLinkedTimesheets false");
      assert.equal(managerShifts.find((shift) => shift.id === clonePairs.find((pair) => pair.sourceId === s4).cloneId).hasLinkedTimesheets, false, "clone must have hasLinkedTimesheets false");

      const employeeSchedule = await scheduleStore.listSchedule({ role: "employee", weekStart: "2032-06-07", locationId: 1 });
      assert.equal(employeeSchedule.costs, undefined, "employee schedule must not expose costs");
      assert.ok(employeeSchedule.shifts.length > 0, "employee schedule should include published shifts");
      for (const shift of employeeSchedule.shifts) {
        assert.equal(shift.status, "published", "employee schedule must never include drafts");
        assert.equal(
          Object.prototype.hasOwnProperty.call(shift, "hasLinkedTimesheets"),
          false,
          "employee schedule shifts must omit hasLinkedTimesheets",
        );
      }
      const employeeDraftIds = new Set([s3, s5, ...clonePairs.map((pair) => pair.cloneId)]);
      assert.equal(
        employeeSchedule.shifts.some((shift) => employeeDraftIds.has(shift.id)),
        false,
        "employee schedule must never expose draft/clone ids",
      );
      const employeeText = JSON.stringify(employeeSchedule);
      assert.equal(/hasLinkedTimesheets|weekTemplate|week_template|activeDays/.test(employeeText), false, "employee schedule must expose no template/hasLinkedTimesheets data");
    `;
    runTsxCheck(code, {
      label: "AC-66 clone store and hasLinkedTimesheets behavior",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});
