import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { cleanupDir, createSeededDatabase, repoPath } from "./helpers.mjs";
import { assertRepoFile, readRepoText, runTsxCheck } from "./phase7-helpers.mjs";

// AC-65: pure template expansion/active-day/identity/dedupe/copy-conflict
// helpers; manager-only Load default shifts (exact { weekStart, locationId },
// active-day expansion, location scope, exact-slot skip, repeated-call
// idempotency, unassigned drafts, no notifications, atomic rollback, cost/
// hours neutrality); manager-only Copy previous week (exact { weekStart,
// locationId, mode }, previous-week source, exact-slot skip, slots vs
// assigned modes, field/notes preservation, inactive/leave/hard-conflict
// matrix including earlier same-request overlap and unassigned summary,
// atomicity); manager-only schedule template/load/copy/banner UI controls and
// employee absence.

const WEEK_START_2032_01_05 = "2032-01-05";
const WEEK_START_2032_04_05 = "2032-04-05";
const WEEK_START_2032_06_07 = "2032-06-07";

test("AC-65 pure helpers: active-day normalize/serialize/parse, Monday-Sunday expansion, exact-slot identity/dedupe and copy-week conflict matrix", () => {
  assertRepoFile("src/lib/schedule-template.ts", "Phase 15 requires src/lib/schedule-template.ts pure helpers");
  const code = `
    import assert from "node:assert/strict";
    const helper = await import("./src/lib/schedule-template.ts");
    for (const name of [
      "normalizeActiveDays",
      "serializeActiveDays",
      "parseActiveDays",
      "expandTemplateSlotsForWeek",
      "templateSlotIdentity",
      "dedupeTemplateCandidates",
      "resolveCopyWeekAssignee",
    ]) {
      assert.equal(typeof helper[name], "function", "schedule-template.ts must export " + name);
    }
    assert.deepEqual(helper.WEEKDAY_ORDER, ["monday","tuesday","wednesday","thursday","friday","saturday","sunday"]);

    const expect400 = (fn, label) => {
      let error = null;
      try {
        fn();
      } catch (caught) {
        error = caught;
      }
      assert.ok(error, label + " must throw");
      assert.equal(Number(error.status), 400, label + " must throw ApiError 400 (got " + error.status + ": " + error.message + ")");
    };

    assert.deepEqual(helper.normalizeActiveDays(["sunday", "monday", "friday"]), ["monday", "friday", "sunday"]);
    assert.deepEqual(helper.normalizeActiveDays(["monday", "tuesday", "wednesday", "thursday", "friday"]), ["monday", "tuesday", "wednesday", "thursday", "friday"]);
    for (const invalid of [[], ["monday", "monday"], ["Monday"], ["funday"], "monday", "1111100", [1], null, undefined]) {
      expect400(() => helper.normalizeActiveDays(invalid), "normalizeActiveDays " + JSON.stringify(invalid));
    }
    assert.equal(helper.serializeActiveDays(["sunday", "monday", "friday"]), "1000101");
    assert.equal(helper.serializeActiveDays(["monday", "tuesday", "wednesday", "thursday", "friday"]), "1111100");
    assert.equal(helper.serializeActiveDays(["friday", "saturday", "sunday"]), "0000111");
    assert.equal(helper.serializeActiveDays(["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]), "1111111");
    assert.deepEqual(helper.parseActiveDays("1111100"), ["monday", "tuesday", "wednesday", "thursday", "friday"]);
    assert.deepEqual(helper.parseActiveDays("0000111"), ["friday", "saturday", "sunday"]);
    for (const invalid of ["111111", "0000000", "1111112", "", null]) {
      expect400(() => helper.parseActiveDays(invalid), "parseActiveDays " + JSON.stringify(invalid));
    }

    const slots = [
      { id: 1, areaId: 2, startTime: "09:00", endTime: "17:00", breakMinutes: 30, activeDays: ["monday", "wednesday", "friday"] },
      { id: 2, areaId: 3, startTime: "10:00", endTime: "16:00", breakMinutes: 0, activeDays: ["saturday", "sunday"] },
      { id: 3, areaId: 4, startTime: "09:00", endTime: "17:00", breakMinutes: 30, activeDays: "1111100" },
    ];
    const expanded = helper.expandTemplateSlotsForWeek("2032-01-05", slots);
    assert.equal(expanded.length, 3 + 2 + 5, "expansion must emit one candidate per active weekday across all slots");
    assert.deepEqual(
      Object.keys(expanded[0]).sort(),
      ["areaId", "breakMinutes", "date", "endTime", "startTime"],
      "expanded candidate must expose exactly date/areaId/startTime/endTime/breakMinutes",
    );
    assert.deepEqual(
      expanded.slice(0, 3).map((c) => [c.date, c.areaId, c.startTime, c.endTime, c.breakMinutes]),
      [
        ["2032-01-05", 2, "09:00", "17:00", 30],
        ["2032-01-07", 2, "09:00", "17:00", 30],
        ["2032-01-09", 2, "09:00", "17:00", 30],
      ],
      "first slot must expand Monday/Wednesday/Friday in date order",
    );
    assert.deepEqual(
      expanded.slice(3, 5).map((c) => [c.date, c.areaId]),
      [["2032-01-10", 3], ["2032-01-11", 3]],
      "second slot must expand Saturday/Sunday",
    );
    assert.deepEqual(
      expanded.slice(5).map((c) => c.date),
      ["2032-01-05", "2032-01-06", "2032-01-07", "2032-01-08", "2032-01-09"],
      "bit-string activeDays must expand Monday-Friday",
    );
    expect400(() => helper.expandTemplateSlotsForWeek("2032-01-06", slots), "non-Monday weekStart expansion");

    const idA = helper.templateSlotIdentity({ locationId: 1, date: "2032-01-07", areaId: 2, startTime: "09:00", endTime: "17:00", breakMinutes: 30 });
    assert.equal(idA, "1|2032-01-07|2|09:00|17:00|30", "templateSlotIdentity must be the exact pinned six-field identity string");
    for (const change of [
      { locationId: 2 },
      { date: "2032-01-08" },
      { areaId: 3 },
      { startTime: "09:30" },
      { endTime: "17:30" },
      { breakMinutes: 0 },
    ]) {
      const changed = helper.templateSlotIdentity({ locationId: 1, date: "2032-01-07", areaId: 2, startTime: "09:00", endTime: "17:00", breakMinutes: 30, ...change });
      assert.notEqual(changed, idA, "identity must change when " + JSON.stringify(change));
    }

    const candidates = [
      { locationId: 1, date: "2032-01-05", areaId: 2, startTime: "09:00", endTime: "17:00", breakMinutes: 30, label: "c1" },
      { locationId: 1, date: "2032-01-06", areaId: 2, startTime: "09:00", endTime: "17:00", breakMinutes: 30, label: "c2" },
      { locationId: 1, date: "2032-01-07", areaId: 2, startTime: "09:00", endTime: "17:00", breakMinutes: 30, label: "c3" },
    ];
    const existing = [
      { locationId: 1, date: "2032-01-06", areaId: 2, startTime: "09:00", endTime: "17:00", breakMinutes: 30, employeeId: 4, status: "published", notes: "different employee/status/notes" },
    ];
    const deduped = helper.dedupeTemplateCandidates(candidates, existing);
    assert.deepEqual(deduped.toCreate.map((c) => c.label), ["c1", "c3"], "dedupe must skip exact identity matches and preserve candidate order");
    assert.equal(deduped.skippedCount, 1);
    assert.deepEqual(helper.dedupeTemplateCandidates(candidates, []), { toCreate: candidates, skippedCount: 0 });

    const baseAssignee = {
      sourceEmployeeId: 2,
      employee: { id: 2, active: true },
      hasApprovedLeaveOnTargetDate: false,
      targetDate: "2032-06-07",
      startTime: "09:00",
      endTime: "17:00",
      existingShifts: [],
      earlierAssignedCopies: [],
    };
    assert.deepEqual(
      helper.resolveCopyWeekAssignee({ ...baseAssignee, sourceEmployeeId: null }),
      { employeeId: null, reason: null },
      "source-unassigned shifts remain unassigned without a conflict entry",
    );
    assert.deepEqual(
      helper.resolveCopyWeekAssignee({ ...baseAssignee, employee: null }),
      { employeeId: null, reason: "inactive" },
      "missing employee -> inactive",
    );
    assert.deepEqual(
      helper.resolveCopyWeekAssignee({ ...baseAssignee, employee: { id: 2, active: false }, hasApprovedLeaveOnTargetDate: true, existingShifts: [{ employeeId: 2, date: "2032-06-07", startTime: "10:00", endTime: "14:00" }] }),
      { employeeId: null, reason: "inactive" },
      "inactive takes precedence over leave/conflict",
    );
    assert.deepEqual(
      helper.resolveCopyWeekAssignee({ ...baseAssignee, hasApprovedLeaveOnTargetDate: true, existingShifts: [{ employeeId: 2, date: "2032-06-07", startTime: "10:00", endTime: "14:00" }] }),
      { employeeId: null, reason: "leave" },
      "leave takes precedence over conflict",
    );
    assert.deepEqual(
      helper.resolveCopyWeekAssignee({ ...baseAssignee, existingShifts: [{ employeeId: 2, date: "2032-06-07", startTime: "16:00", endTime: "20:00" }] }),
      { employeeId: null, reason: "conflict" },
      "overlapping existing shift for same employee -> hard conflict",
    );
    assert.deepEqual(
      helper.resolveCopyWeekAssignee({ ...baseAssignee, existingShifts: [{ employeeId: 2, date: "2032-06-07", startTime: "17:00", endTime: "21:00" }] }),
      { employeeId: 2, reason: null },
      "adjacent non-overlapping shift does not conflict",
    );
    assert.deepEqual(
      helper.resolveCopyWeekAssignee({ ...baseAssignee, existingShifts: [{ employeeId: 9, date: "2032-06-07", startTime: "10:00", endTime: "14:00" }] }),
      { employeeId: 2, reason: null },
      "overlap for another employee does not conflict",
    );
    assert.deepEqual(
      helper.resolveCopyWeekAssignee({ ...baseAssignee, existingShifts: [{ employeeId: 2, date: "2032-06-08", startTime: "10:00", endTime: "14:00" }] }),
      { employeeId: 2, reason: null },
      "overlap on another date does not conflict",
    );
    assert.deepEqual(
      helper.resolveCopyWeekAssignee({ ...baseAssignee, earlierAssignedCopies: [{ employeeId: 2, date: "2032-06-07", startTime: "11:00", endTime: "15:00" }] }),
      { employeeId: null, reason: "conflict" },
      "overlap with an earlier assigned copy in the same request -> conflict",
    );
    assert.deepEqual(
      helper.resolveCopyWeekAssignee({ ...baseAssignee, earlierAssignedCopies: [{ employeeId: null, date: "2032-06-07", startTime: "11:00", endTime: "15:00" }] }),
      { employeeId: 2, reason: null },
      "earlier unassigned copy does not conflict",
    );
  `;
  runTsxCheck(code, { label: "AC-65 schedule-template pure helpers" });
});

test("AC-65 load-defaults route/store: manager-only exact-body contract, active-day expansion, location scope, exact-slot skip, repeated-load idempotency, unassigned drafts, no notifications, atomic rollback and cost/hours neutrality", () => {
  assertRepoFile("src/lib/week-template-store.ts", "Phase 15 requires src/lib/week-template-store.ts");
  assertRepoFile("src/app/api/schedule/load-defaults/route.ts", "Phase 15 requires POST /api/schedule/load-defaults");
  assertRepoFile("src/lib/schedule-template.ts", "Phase 15 requires src/lib/schedule-template.ts");

  const route = readRepoText("src/app/api/schedule/load-defaults/route.ts");
  for (const token of [
    "requireApiManager",
    "parseJsonBody",
    "rejectUnknownKeys",
    "parseWeekStartParam",
    "locationExists",
    "loadDefaultShifts",
    "ApiError",
    "400",
    "NextResponse.json",
  ]) {
    assert.ok(route.includes(token), `/api/schedule/load-defaults must use/export ${token}`);
  }
  assert.match(route, /export\s+async\s+function\s+POST[\s\S]*?requireApiManager\s*\(/, "POST /api/schedule/load-defaults must require a manager");
  assert.match(
    route,
    /rejectUnknownKeys\s*\(\s*body\s*,\s*\[\s*"weekStart"\s*,\s*"locationId"\s*\]\s*\)/,
    "load-defaults must accept exactly { weekStart, locationId }",
  );
  assert.match(
    route,
    /typeof\s+body\.weekStart\s*!==\s*["']string["']|expectString\s*\(\s*body\.weekStart/,
    "load-defaults must require a provided string weekStart (no current-week default on missing/invalid)",
  );
  assert.doesNotMatch(route, /\.exec\s*\(|\.run\s*\(|\.all\s*\(|\.first\s*\(/, "load-defaults route must not execute raw SQL");

  const { dir, dbPath } = createSeededDatabase();
  try {
    const code = `
      import assert from "node:assert/strict";
      const template = await import("./src/lib/week-template-store.ts");
      const scheduleStore = await import("./src/lib/schedule-store.ts");
      const staffStore = await import("./src/lib/store.ts");
      const cost = await import("./src/lib/schedule-cost.ts");
      const hours = await import("./src/lib/schedule-hours.ts");
      const { getDb } = await import("./src/lib/db.ts");
      assert.equal(typeof scheduleStore.loadDefaultShifts, "function", "schedule-store must export loadDefaultShifts");
      const db = await getDb();
      const expectApiError = async (fn, status, label) => {
        let error = null;
        try {
          await fn();
        } catch (caught) {
          error = caught;
        }
        assert.ok(error, label + " must throw");
        assert.equal(Number(error.status), status, label + " must throw status " + status + " (got " + error.status + ": " + error.message + ")");
      };
      const now = "2026-12-30T00:00:00.000Z";
      const countTable = async (sql) => Number((await db.prepare(sql).first()).count);

      // Start from an empty template to get deterministic counts.
      await db.prepare("DELETE FROM week_template_slots").run();
      await template.createWeekTemplateSlot({
        areaId: 1,
        startTime: "09:00",
        endTime: "17:00",
        breakMinutes: 30,
        activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
      });
      await template.createWeekTemplateSlot({
        areaId: 3,
        startTime: "10:00",
        endTime: "16:00",
        breakMinutes: 0,
        activeDays: ["friday", "saturday", "sunday"],
      });

      const weekStart = ${JSON.stringify(WEEK_START_2032_01_05)};
      const locationId = 1;
      await db
        .prepare(
          "INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes, notes, status, created_at, updated_at) VALUES (2, 1, 1, ?, '09:00', '17:00', 30, 'existing shift keep', 'published', ?, ?)",
        )
        .bind("2032-01-05", now, now)
        .run();
      const existingBefore = JSON.stringify(
        await db.prepare("SELECT * FROM shifts WHERE notes = 'existing shift keep'").all(),
      );
      const notificationsBefore = await countTable("SELECT COUNT(*) AS count FROM notifications");

      await expectApiError(() => scheduleStore.loadDefaultShifts({ weekStart: "2032-01-06", locationId }), 400, "Tuesday weekStart");
      await expectApiError(() => scheduleStore.loadDefaultShifts({ weekStart: "not-a-date", locationId }), 400, "invalid weekStart");
      await expectApiError(() => scheduleStore.loadDefaultShifts({ weekStart: undefined, locationId }), 400, "missing weekStart");
      await expectApiError(() => scheduleStore.loadDefaultShifts({ weekStart, locationId: 999999 }), 400, "unknown location");
      await expectApiError(() => scheduleStore.loadDefaultShifts({ weekStart, locationId: 0 }), 400, "invalid location");

      const first = await scheduleStore.loadDefaultShifts({ weekStart, locationId });
      assert.equal(first.createdCount, 7, "5 weekday slots + 3 Fri-Sun slots minus 1 existing exact-slot skip = 7 created");
      assert.equal(first.skippedCount, 1, "existing exact slot at Monday 09:00-17:00 break 30 must be skipped");
      assert.equal(first.shifts.length, 7, "returned shifts must be exactly the newly created records");
      for (const shift of first.shifts) {
        assert.equal(shift.employeeId, null, "loaded shifts must be unassigned drafts");
        assert.equal(shift.status, "draft");
        assert.equal(shift.locationId, locationId);
        assert.equal(shift.notes, "");
      }
      assert.deepEqual(
        first.shifts.map((shift) => [shift.date, shift.areaId, shift.startTime, shift.endTime, shift.breakMinutes]).sort(),
        [
          ["2032-01-06", 1, "09:00", "17:00", 30],
          ["2032-01-07", 1, "09:00", "17:00", 30],
          ["2032-01-08", 1, "09:00", "17:00", 30],
          ["2032-01-09", 1, "09:00", "17:00", 30],
          ["2032-01-09", 3, "10:00", "16:00", 0],
          ["2032-01-10", 3, "10:00", "16:00", 0],
          ["2032-01-11", 3, "10:00", "16:00", 0],
        ].sort(),
        "active-day expansion must create only active weekdays for each slot at the requested location",
      );
      assert.equal(JSON.stringify(await db.prepare("SELECT * FROM shifts WHERE notes = 'existing shift keep'").all()), existingBefore, "existing shifts must never be modified");
      assert.equal(await countTable("SELECT COUNT(*) AS count FROM notifications"), notificationsBefore, "load-defaults must create no notifications");

      const second = await scheduleStore.loadDefaultShifts({ weekStart, locationId });
      assert.equal(second.createdCount, 0, "repeated load-defaults must create zero shifts");
      assert.equal(second.skippedCount, 8, "repeated load-defaults must skip all 8 candidates");
      assert.deepEqual(second.shifts, []);
      assert.equal(
        await countTable("SELECT COUNT(*) AS count FROM shifts WHERE work_date >= '2032-01-05' AND work_date <= '2032-01-11' AND location_id = 1"),
        8,
        "repeated load-defaults must not duplicate shifts",
      );

      const tempLocation = await staffStore.createLocation({ name: "Phase15 Load Temp", address: "5 Test St", state: "NSW" });
      const tempId = Number(tempLocation.id);
      const tempLoad = await scheduleStore.loadDefaultShifts({ weekStart, locationId: tempId });
      assert.equal(tempLoad.createdCount, 8, "location scope must create all 8 candidates at the requested location");
      assert.equal(tempLoad.skippedCount, 0);
      assert.ok(tempLoad.shifts.every((shift) => shift.locationId === tempId && shift.employeeId === null && shift.status === "draft"));
      assert.equal(
        await countTable("SELECT COUNT(*) AS count FROM shifts WHERE work_date >= '2032-01-05' AND work_date <= '2032-01-11' AND location_id = 1"),
        8,
        "loading another location must not touch this location's shifts",
      );

      // Cost/hours neutrality: unassigned drafts contribute $0.00 and 0.00 hrs.
      const costShifts = first.shifts.map((shift) => ({
        date: shift.date,
        durationMinutes: shift.durationMinutes,
        employeeId: shift.employeeId,
      }));
      const costs = cost.computeScheduleCosts({
        weekStart,
        shifts: costShifts,
        hourlyRatesByEmployeeId: { 2: 4500 },
      });
      assert.equal(costs.weeklyCents, 0, "unassigned loaded drafts must contribute $0.00 weekly cost");
      assert.ok(Object.values(costs.dailyCents).every((cents) => cents === 0), "unassigned loaded drafts must keep every daily cost $0.00");
      const loadedTotals = hours.computeAssignedPaidMinutes({ weekStart, shifts: first.shifts, locationId });
      assert.deepEqual(loadedTotals, {}, "unassigned loaded drafts must not change employee hours");
      assert.equal(hours.formatAssignedHours(0), "0.00 hrs");
      const withExisting = hours.computeAssignedPaidMinutes({
        weekStart,
        locationId,
        shifts: [
          ...first.shifts,
          { employeeId: 2, date: "2032-01-05", durationMinutes: 450, locationId, status: "published" },
        ],
      });
      assert.deepEqual(withExisting, { 2: 450 }, "only the assigned shift counts toward hours");

      // Empty template creates zero shifts.
      await db.prepare("DELETE FROM week_template_slots").run();
      const empty = await scheduleStore.loadDefaultShifts({ weekStart: "2032-02-02", locationId });
      assert.deepEqual({ createdCount: empty.createdCount, skippedCount: empty.skippedCount, shifts: empty.shifts }, { createdCount: 0, skippedCount: 0, shifts: [] }, "empty template must create zero shifts");

      // Atomic failure rollback: first insert rolls back when a later insert fails.
      await template.createWeekTemplateSlot({
        areaId: 1,
        startTime: "18:00",
        endTime: "20:00",
        breakMinutes: 0,
        activeDays: ["monday", "tuesday"],
      });
      await db
        .prepare("CREATE TRIGGER fail_load_defaults BEFORE INSERT ON shifts WHEN NEW.work_date = '2032-03-02' BEGIN SELECT RAISE(ABORT, 'simulated load-defaults failure'); END")
        .run();
      try {
        await assert.rejects(
          scheduleStore.loadDefaultShifts({ weekStart: "2032-03-01", locationId }),
          /simulated load-defaults failure|abort|constraint/i,
          "load-defaults batch failure must reject",
        );
      } finally {
        await db.prepare("DROP TRIGGER IF EXISTS fail_load_defaults").run();
      }
      assert.equal(
        await countTable("SELECT COUNT(*) AS count FROM shifts WHERE work_date >= '2032-03-01' AND work_date <= '2032-03-07'"),
        0,
        "failed load-defaults batch must roll back every inserted shift",
      );
      assert.equal(await countTable("SELECT COUNT(*) AS count FROM notifications"), notificationsBefore, "failed load-defaults must create no notifications");
    `;
    runTsxCheck(code, {
      label: "AC-65 load-defaults store behavior",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-65 copy-week route/slots mode: manager-only exact-body contract, previous-week source, field/notes preservation, exact-slot skip, repeated/empty shapes, atomic rollback and store validation", () => {
  assertRepoFile("src/app/api/schedule/copy-week/route.ts", "Phase 15 requires POST /api/schedule/copy-week");
  const route = readRepoText("src/app/api/schedule/copy-week/route.ts");
  for (const token of [
    "requireApiManager",
    "parseJsonBody",
    "rejectUnknownKeys",
    "parseWeekStartParam",
    "locationExists",
    "copyPreviousWeek",
    "slots",
    "assigned",
    "ApiError",
    "400",
    "NextResponse.json",
  ]) {
    assert.ok(route.includes(token), `POST /api/schedule/copy-week must use/export ${token}`);
  }
  assert.match(route, /export\s+async\s+function\s+POST[\s\S]*?requireApiManager\s*\(/, "POST /api/schedule/copy-week must require a manager");
  assert.match(
    route,
    /rejectUnknownKeys\s*\(\s*body\s*,\s*\[\s*"weekStart"\s*,\s*"locationId"\s*,\s*"mode"\s*\]\s*\)/,
    "copy-week must accept exactly { weekStart, locationId, mode }",
  );
  assert.match(
    route,
    /typeof\s+body\.weekStart\s*!==\s*["']string["']|expectString\s*\(\s*body\.weekStart/,
    "copy-week must require a provided string weekStart",
  );
  assert.match(route, /expectEnum\s*\(|\[\s*"slots"\s*,\s*"assigned"\s*\]/, "copy-week must validate mode enum slots/assigned");
  assert.doesNotMatch(route, /\.exec\s*\(|\.run\s*\(|\.all\s*\(|\.first\s*\(/, "copy-week route must not execute raw SQL");

  const { dir, dbPath } = createSeededDatabase();
  try {
    const code = `
      import assert from "node:assert/strict";
      const scheduleStore = await import("./src/lib/schedule-store.ts");
      const { getDb } = await import("./src/lib/db.ts");
      assert.equal(typeof scheduleStore.copyPreviousWeek, "function", "schedule-store must export copyPreviousWeek");
      const db = await getDb();
      const now = "2026-12-30T00:00:00.000Z";
      const expectApiError = async (fn, status, label) => {
        let error = null;
        try {
          await fn();
        } catch (caught) {
          error = caught;
        }
        assert.ok(error, label + " must throw");
        assert.equal(Number(error.status), status, label + " must throw status " + status + " (got " + error.status + ": " + error.message + ")");
      };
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

      const weekStart = ${JSON.stringify(WEEK_START_2032_04_05)};
      const locationId = 1;
      const s1 = await insertShift({ employeeId: 2, areaId: 1, workDate: "2032-03-29", startTime: "09:00", endTime: "13:00", breakMinutes: 0, notes: "copy S1 note", status: "published" });
      const s2 = await insertShift({ employeeId: null, areaId: 2, workDate: "2032-03-30", startTime: "10:00", endTime: "14:00", breakMinutes: 15, notes: "copy S2 open", status: "draft" });
      const s3 = await insertShift({ employeeId: 3, areaId: 4, workDate: "2032-03-31", startTime: "09:00", endTime: "12:00", breakMinutes: 0, notes: "copy S3 skipped", status: "published" });
      const existingTarget = await insertShift({ employeeId: 8, areaId: 4, workDate: "2032-04-07", startTime: "09:00", endTime: "12:00", breakMinutes: 0, notes: "existing target keep", status: "published" });
      const existingTargetBefore = JSON.stringify(await readShift(existingTarget));
      const sourcesBefore = JSON.stringify(await db.prepare("SELECT * FROM shifts WHERE id IN (?, ?, ?) ORDER BY id").bind(s1, s2, s3).all());
      const notificationsBefore = await countWhere("SELECT COUNT(*) AS count FROM notifications");

      for (const [label, input] of [
        ["Tuesday weekStart", { weekStart: "2032-04-06", locationId, mode: "slots" }],
        ["invalid weekStart", { weekStart: "nope", locationId, mode: "slots" }],
        ["missing weekStart", { weekStart: undefined, locationId, mode: "slots" }],
        ["unknown location", { weekStart, locationId: 999999, mode: "slots" }],
        ["zero location", { weekStart, locationId: 0, mode: "slots" }],
        ["invalid mode", { weekStart, locationId, mode: "bogus" }],
        ["missing mode", { weekStart, locationId }],
      ]) {
        await expectApiError(() => scheduleStore.copyPreviousWeek(input), 400, "copy-week validation: " + label);
      }

      const slots = await scheduleStore.copyPreviousWeek({ weekStart, locationId, mode: "slots" });
      assert.deepEqual(Object.keys(slots).sort(), ["created", "createdCount", "mode", "skippedExistingCount", "unassigned"], "copy-week response keys must be exact");
      assert.equal(slots.mode, "slots");
      assert.equal(slots.createdCount, 2, "two source shifts copied; existing exact target slot skipped");
      assert.equal(slots.skippedExistingCount, 1, "existing target exact slot counts as skippedExistingCount");
      assert.equal(slots.created.length, 2);
      assert.deepEqual(slots.unassigned, [], "slots mode has no assigned conflicts");
      const byNotes = new Map(slots.created.map((shift) => [shift.notes, shift]));
      const copy1 = byNotes.get("copy S1 note");
      const copy2 = byNotes.get("copy S2 open");
      assert.ok(copy1, "assigned source must be copied");
      assert.ok(copy2, "unassigned draft source must be copied");
      assert.deepEqual(
        {
          employeeId: copy1.employeeId,
          status: copy1.status,
          date: copy1.date,
          areaId: copy1.areaId,
          locationId: copy1.locationId,
          startTime: copy1.startTime,
          endTime: copy1.endTime,
          breakMinutes: copy1.breakMinutes,
          notes: copy1.notes,
        },
        { employeeId: null, status: "draft", date: "2032-04-05", areaId: 1, locationId: 1, startTime: "09:00", endTime: "13:00", breakMinutes: 0, notes: "copy S1 note" },
        "slots mode must copy assigned published source as an unassigned same-week+7 draft preserving fields/notes",
      );
      assert.deepEqual(
        {
          employeeId: copy2.employeeId,
          status: copy2.status,
          date: copy2.date,
          areaId: copy2.areaId,
          locationId: copy2.locationId,
          startTime: copy2.startTime,
          endTime: copy2.endTime,
          breakMinutes: copy2.breakMinutes,
          notes: copy2.notes,
        },
        { employeeId: null, status: "draft", date: "2032-04-06", areaId: 2, locationId: 1, startTime: "10:00", endTime: "14:00", breakMinutes: 15, notes: "copy S2 open" },
        "unassigned source must stay an unassigned draft preserving fields/notes",
      );
      assert.equal(JSON.stringify(await readShift(existingTarget)), existingTargetBefore, "existing target shift must not be modified");
      assert.equal(JSON.stringify(await db.prepare("SELECT * FROM shifts WHERE id IN (?, ?, ?) ORDER BY id").bind(s1, s2, s3).all()), sourcesBefore, "source shifts must not be modified");
      assert.equal(await countWhere("SELECT COUNT(*) AS count FROM notifications"), notificationsBefore, "copy-week must create no notifications");

      const repeat = await scheduleStore.copyPreviousWeek({ weekStart, locationId, mode: "slots" });
      assert.equal(repeat.createdCount, 0, "repeated copy-week must create zero shifts");
      assert.equal(repeat.skippedExistingCount, 3, "repeated copy-week must skip every source identity now present at target");
      assert.deepEqual(repeat.created, []);
      assert.deepEqual(repeat.unassigned, []);

      const empty = await scheduleStore.copyPreviousWeek({ weekStart: "2032-05-03", locationId, mode: "slots" });
      assert.deepEqual(empty, { mode: "slots", createdCount: 0, skippedExistingCount: 0, created: [], unassigned: [] }, "empty previous week must return zero counts/arrays");

      // Atomic rollback: a later insert failure rolls back earlier inserts in the same batch.
      await insertShift({ employeeId: null, areaId: 1, workDate: "2032-05-03", startTime: "09:00", endTime: "11:00", breakMinutes: 0, notes: "atomic source A", status: "draft" });
      await insertShift({ employeeId: null, areaId: 1, workDate: "2032-05-04", startTime: "09:00", endTime: "11:00", breakMinutes: 0, notes: "atomic source B", status: "draft" });
      await db
        .prepare("CREATE TRIGGER fail_copy_week BEFORE INSERT ON shifts WHEN NEW.work_date = '2032-05-11' BEGIN SELECT RAISE(ABORT, 'simulated copy-week failure'); END")
        .run();
      try {
        await assert.rejects(
          scheduleStore.copyPreviousWeek({ weekStart: "2032-05-10", locationId, mode: "slots" }),
          /simulated copy-week failure|abort|constraint/i,
          "copy-week batch failure must reject",
        );
      } finally {
        await db.prepare("DROP TRIGGER IF EXISTS fail_copy_week").run();
      }
      assert.equal(
        await countWhere("SELECT COUNT(*) AS count FROM shifts WHERE work_date >= '2032-05-10' AND work_date <= '2032-05-16'"),
        0,
        "failed copy-week batch must roll back every inserted copy",
      );
      assert.equal(await countWhere("SELECT COUNT(*) AS count FROM notifications"), notificationsBefore, "failed copy-week must create no notifications");
    `;
    runTsxCheck(code, {
      label: "AC-65 copy-week slots mode",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-65 copy-week assigned mode: active keep, unassigned source, inactive/leave/hard-conflict reasons with precedence, earlier same-request overlap and exact unassigned summary", () => {
  assertRepoFile("src/app/api/schedule/copy-week/route.ts", "Phase 15 requires POST /api/schedule/copy-week");
  const { dir, dbPath } = createSeededDatabase();
  try {
    const code = `
      import assert from "node:assert/strict";
      const scheduleStore = await import("./src/lib/schedule-store.ts");
      const { getDb } = await import("./src/lib/db.ts");
      assert.equal(typeof scheduleStore.copyPreviousWeek, "function", "schedule-store must export copyPreviousWeek");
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

      const weekStart = ${JSON.stringify(WEEK_START_2032_06_07)};
      const locationId = 1;

      // Temporary inactive employee (exists but inactive).
      const inactiveUser = await db
        .prepare("INSERT INTO users (email, password_hash, role, active, created_at, updated_at) VALUES (?, ?, 'employee', 0, ?, ?)")
        .bind("phase15.inactive.copy@kestrel.test", "scrypt$fixture", now, now)
        .run();
      const inactiveId = Number(inactiveUser.lastInsertRowid);
      await db
        .prepare("INSERT INTO employee_profiles (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date, primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days) VALUES (?, 'Inactive', 'Temp', 'Inactive', '', 'casual', '2026-12-30', 1, 1, 3000, 0, 0)")
        .bind(inactiveId)
        .run();

      const s1 = await insertShift({ employeeId: 2, areaId: 1, workDate: "2032-05-31", startTime: "09:00", endTime: "13:00", breakMinutes: 0, notes: "assigned keep", status: "published" });
      const s2 = await insertShift({ employeeId: null, areaId: 2, workDate: "2032-06-01", startTime: "10:00", endTime: "14:00", breakMinutes: 15, notes: "unassigned source", status: "published" });
      const s3 = await insertShift({ employeeId: 3, areaId: 3, workDate: "2032-06-02", startTime: "09:00", endTime: "17:00", breakMinutes: 30, notes: "leave source", status: "draft" });
      const s4 = await insertShift({ employeeId: inactiveId, areaId: 4, workDate: "2032-06-03", startTime: "10:00", endTime: "14:00", breakMinutes: 0, notes: "inactive source", status: "published" });
      const s5 = await insertShift({ employeeId: 2, areaId: 5, workDate: "2032-06-04", startTime: "09:00", endTime: "13:00", breakMinutes: 0, notes: "existing conflict source", status: "published" });
      const s6a = await insertShift({ employeeId: 5, areaId: 1, workDate: "2032-06-05", startTime: "09:00", endTime: "13:00", breakMinutes: 0, notes: "earlier copy source", status: "draft" });
      const s6b = await insertShift({ employeeId: 5, areaId: 2, workDate: "2032-06-05", startTime: "11:00", endTime: "15:00", breakMinutes: 0, notes: "later copy source", status: "draft" });

      // Approved leave for Tessa on the target date of S3.
      await db
        .prepare(
          "INSERT INTO leave_requests (employee_id, type, start_date, end_date, reason, status, manager_note, decided_by, decided_at, created_at, updated_at) VALUES (3, 'annual', '2032-06-09', '2032-06-09', 'phase15 copy leave', 'approved', NULL, 1, ?, ?, ?)",
        )
        .bind(now, now, now)
        .run();
      // Hard-conflict existing target shift for Owen on S5's target date (different identity from S5 so it is not skipped).
      const existingConflict = await insertShift({ employeeId: 2, areaId: 6, workDate: "2032-06-11", startTime: "12:00", endTime: "16:00", breakMinutes: 0, notes: "target existing conflict", status: "published" });
      const existingConflictBefore = JSON.stringify(await readShift(existingConflict));
      const sourcesBefore = JSON.stringify(await db.prepare("SELECT * FROM shifts WHERE id IN (?, ?, ?, ?, ?, ?, ?) ORDER BY id").bind(s1, s2, s3, s4, s5, s6a, s6b).all());
      const notificationsBefore = await countWhere("SELECT COUNT(*) AS count FROM notifications");

      const result = await scheduleStore.copyPreviousWeek({ weekStart, locationId, mode: "assigned" });
      assert.equal(result.mode, "assigned");
      assert.equal(result.createdCount, 7, "all seven source shifts must be copied as drafts");
      assert.equal(result.skippedExistingCount, 0);
      assert.equal(result.created.length, 7);
      const byNotes = new Map(result.created.map((shift) => [shift.notes, shift]));
      for (const shift of result.created) {
        assert.equal(shift.status, "draft", "every copied shift must be a draft");
        assert.equal(shift.locationId, locationId);
      }
      const copy = (note) => {
        const found = byNotes.get(note);
        assert.ok(found, "missing copy for " + note);
        return found;
      };
      assert.deepEqual(
        (({ employeeId, date, areaId, startTime, endTime, breakMinutes }) => ({ employeeId, date, areaId, startTime, endTime, breakMinutes }))(copy("assigned keep")),
        { employeeId: 2, date: "2032-06-07", areaId: 1, startTime: "09:00", endTime: "13:00", breakMinutes: 0 },
        "active employee source must keep employeeId on the target date and preserve fields",
      );
      const unassignedCopy = copy("unassigned source");
      assert.equal(unassignedCopy.employeeId, null);
      assert.equal(unassignedCopy.date, "2032-06-08");
      assert.equal(unassignedCopy.areaId, 2);
      assert.equal(unassignedCopy.startTime, "10:00");
      assert.equal(unassignedCopy.endTime, "14:00");
      assert.equal(unassignedCopy.breakMinutes, 15);
      const leaveCopy = copy("leave source");
      assert.equal(leaveCopy.employeeId, null);
      assert.equal(leaveCopy.date, "2032-06-09");
      assert.equal(leaveCopy.areaId, 3);
      assert.equal(leaveCopy.startTime, "09:00");
      assert.equal(leaveCopy.endTime, "17:00");
      assert.equal(leaveCopy.breakMinutes, 30);
      assert.equal(copy("inactive source").employeeId, null);
      assert.equal(copy("inactive source").date, "2032-06-10");
      assert.equal(copy("existing conflict source").employeeId, null);
      assert.equal(copy("existing conflict source").date, "2032-06-11");
      assert.equal(copy("earlier copy source").employeeId, 5, "first Sora copy keeps employee");
      assert.equal(copy("earlier copy source").date, "2032-06-12");
      assert.equal(copy("later copy source").employeeId, null, "later overlapping Sora copy in same request becomes unassigned");
      assert.equal(copy("later copy source").date, "2032-06-12");

      assert.deepEqual(
        Object.keys(result.unassigned[0]).sort(),
        ["date", "employeeId", "employeeName", "reason", "sourceShiftId"],
        "unassigned conflict entry must expose exact keys",
      );
      assert.deepEqual(
        result.unassigned,
        [
          { sourceShiftId: s3, date: "2032-06-09", employeeId: 3, employeeName: "Tessa Brooks", reason: "leave" },
          { sourceShiftId: s4, date: "2032-06-10", employeeId: inactiveId, employeeName: "Inactive Temp", reason: "inactive" },
          { sourceShiftId: s5, date: "2032-06-11", employeeId: 2, employeeName: "Owen Patel", reason: "conflict" },
          { sourceShiftId: s6b, date: "2032-06-12", employeeId: 5, employeeName: "Sora Chen", reason: "conflict" },
        ],
        "unassigned summary must list inactive/leave/conflict entries in source order with source id/target date/employee/reason",
      );
      assert.equal(
        result.unassigned.some((entry) => entry.sourceShiftId === s2),
        false,
        "source-unassigned shifts must not be reported as conflict entries",
      );
      assert.equal(JSON.stringify(await readShift(existingConflict)), existingConflictBefore, "existing target conflict shift must not be modified");
      assert.equal(JSON.stringify(await db.prepare("SELECT * FROM shifts WHERE id IN (?, ?, ?, ?, ?, ?, ?) ORDER BY id").bind(s1, s2, s3, s4, s5, s6a, s6b).all()), sourcesBefore, "source shifts must not be modified");
      assert.equal(await countWhere("SELECT COUNT(*) AS count FROM notifications"), notificationsBefore, "copy-week must create no notifications");
    `;
    runTsxCheck(code, {
      label: "AC-65 copy-week assigned mode matrix",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-65 UI/server source contract: manager-only Week template/Load/Copy/banner/dialog controls and employee absence", () => {
  assertRepoFile("src/components/ScheduleClient.tsx", "Phase 15 UI lives in ScheduleClient.tsx");
  const componentsDir = repoPath("src/components");
  const componentSources = readdirSync(componentsDir)
    .filter((name) => name.endsWith(".tsx"))
    .map((name) => readRepoText(`src/components/${name}`))
    .join("\n");
  const scheduleSource = readRepoText("src/components/ScheduleClient.tsx");
  for (const token of [
    "week-template-button",
    "manage-week-template-button",
    "week-template-dialog",
    "week-template-slot-list",
    "week-template-slot-area",
    "week-template-slot-time",
    "week-template-slot-break",
    "week-template-slot-days",
    "add-template-slot",
    "week-template-form",
    "week-template-close",
    "Save slot",
    "Delete slot",
    "Edit slot",
    "Add slot",
    "load-default-shifts-button",
    "copy-previous-week-button",
    "empty-week-banner",
    "empty-week-load-defaults-button",
    "empty-week-copy-previous-week-button",
    "empty-week-target-location",
    "schedule-action-status",
    "schedule-action-alert",
    "copy-week-dialog",
    "confirm-copy-week",
    "copy-week-target-summary",
    "Slots only (Recommended)",
    "Include assigned staff",
    "Confirm copy",
    "/api/week-template",
    "/api/schedule/load-defaults",
    "/api/schedule/copy-week",
  ]) {
    assert.ok(componentSources.includes(token), `Schedule template/load/copy UI must include ${token}`);
  }
  assert.ok(scheduleSource.includes("isManager"), "ScheduleClient must gate manager controls by isManager role");
  assert.match(scheduleSource, /role="status"/, "ScheduleClient must render success summaries with role=status");
  assert.match(scheduleSource, /role="alert"/, "ScheduleClient must render errors with role=alert");
  assert.match(
    componentSources,
    /Week template/i,
    "Manager template trigger/dialog must expose the accessible name Week template",
  );
  const page = readRepoText("src/app/(app)/schedule/page.tsx");
  assert.ok(page.includes("requirePageUser"), "schedule page must remain protected by requirePageUser");
  assert.ok(page.includes("role={user.role}"), "schedule page must pass the authenticated role to ScheduleClient");
  assert.ok(page.includes("initialAreas"), "schedule page must keep loading initial areas (including custom areas) for manager template UI");
});
