import test from "node:test";
import assert from "node:assert/strict";
import { cleanupDir, createSeededDatabase } from "./helpers.mjs";
import { assertRepoFile, readRepoText, runTsxCheck } from "./phase7-helpers.mjs";

// AC-56: desktop manager employee-strip assigned-hours counter. Pure helper
// src/lib/schedule-hours.ts computes per-employee paid minutes for the viewed
// Monday-Sunday week from assigned draft+published shifts only (open/unassigned,
// leave and unavailable excluded), scoped by the Schedule location filter,
// ignoring employee search, with non-finite/non-positive durations contributing
// zero and deterministic nearest-0.01 hours formatting from total paid minutes
// (0m -> 0.00 hrs, 60m -> 1.00 hrs, 450m -> 7.50 hrs, 460m -> 7.67 hrs,
// 1m -> 0.02 hrs). ScheduleClient renders data-testid="employee-hours" inline
// beside each active employee name in the desktop strip only; no employee/mobile
// counter and no new API response fields.

const WEEK_START = "2027-03-01";

test("AC-56: pure schedule-hours helper exports exact computation and formatting with deterministic rounding and exclusions", () => {
  assertRepoFile(
    "src/lib/schedule-hours.ts",
    "Phase 13 requires src/lib/schedule-hours.ts pure assigned-hours helper module",
  );
  const code = `
    import assert from "node:assert/strict";
    const hours = await import("./src/lib/schedule-hours.ts");
    for (const name of ["computeAssignedPaidMinutes", "formatAssignedHours"]) {
      assert.notEqual(hours[name], undefined, "Phase 13 schedule-hours must export " + name);
      assert.equal(typeof hours[name], "function", "schedule-hours export " + name + " must be a function");
    }

    // Exact formatting examples pinned by AC-56 and the Board answer.
    assert.equal(hours.formatAssignedHours(0), "0.00 hrs");
    assert.equal(hours.formatAssignedHours(60), "1.00 hrs");
    assert.equal(hours.formatAssignedHours(450), "7.50 hrs");
    assert.equal(hours.formatAssignedHours(460), "7.67 hrs");
    assert.equal(hours.formatAssignedHours(1), "0.02 hrs");
    assert.equal(hours.formatAssignedHours(2), "0.03 hrs");
    assert.equal(hours.formatAssignedHours(40), "0.67 hrs");
    assert.equal(hours.formatAssignedHours(30), "0.50 hrs");
    assert.equal(hours.formatAssignedHours(540), "9.00 hrs");
    assert.equal(hours.formatAssignedHours(1000), "16.67 hrs");
    assert.equal(hours.formatAssignedHours(Number.NaN), "0.00 hrs");
    assert.equal(hours.formatAssignedHours(Number.POSITIVE_INFINITY), "0.00 hrs");
    assert.equal(hours.formatAssignedHours(Number.NEGATIVE_INFINITY), "0.00 hrs");
    assert.equal(hours.formatAssignedHours(-30), "0.00 hrs");
    assert.equal(hours.formatAssignedHours(undefined), "0.00 hrs");

    const shifts = [
      // Employee 1: draft Monday + published Sunday = 930m total => 15.50 hrs.
      { employeeId: 1, date: "2027-03-01", durationMinutes: 450, locationId: 1, status: "draft" },
      { employeeId: 1, date: "2027-03-07", durationMinutes: 480, locationId: 1, status: "published" },
      // Out of the viewed Monday-Sunday week: excluded.
      { employeeId: 1, date: "2027-03-08", durationMinutes: 480, locationId: 1, status: "published" },
      { employeeId: 1, date: "2027-02-28", durationMinutes: 60, locationId: 1, status: "published" },
      // Employee 2: 60m at location 2.
      { employeeId: 2, date: "2027-03-03", durationMinutes: 60, locationId: 2, status: "published" },
      // Employee 3: 460m draft at location 2.
      { employeeId: 3, date: "2027-03-04", durationMinutes: 460, locationId: 2, status: "draft" },
      // Open/unassigned shifts are excluded even when published/draft.
      { employeeId: null, date: "2027-03-02", durationMinutes: 480, locationId: 1, status: "published" },
      { employeeId: undefined, date: "2027-03-02", durationMinutes: 240, locationId: 1, status: "draft" },
      // Leave/unavailable entries and invalid/non-positive durations contribute zero.
      { employeeId: 2, date: "2027-03-02", type: "leave", locationId: 1, status: "approved" },
      { employeeId: 2, date: "2027-03-02", unavailable: true, locationId: 1 },
      { employeeId: 4, date: "2027-03-02", durationMinutes: Number.NaN, locationId: 1, status: "published" },
      { employeeId: 4, date: "2027-03-02", durationMinutes: Number.POSITIVE_INFINITY, locationId: 1, status: "published" },
      { employeeId: 4, date: "2027-03-02", durationMinutes: 0, locationId: 1, status: "published" },
      { employeeId: 4, date: "2027-03-02", durationMinutes: -30, locationId: 1, status: "published" },
      { employeeId: 4, date: "2027-03-02", durationMinutes: 120, locationId: 1, status: "published" },
      // Two 1-minute shifts sum before rounding: 2m => 0.03 hrs (not 0.02 + 0.02).
      { employeeId: 5, date: "2027-03-05", durationMinutes: 1, locationId: 1, status: "published" },
      { employeeId: 5, date: "2027-03-06", durationMinutes: 1, locationId: 1, status: "published" },
    ];

    const all = hours.computeAssignedPaidMinutes({ weekStart: ${JSON.stringify(WEEK_START)}, shifts });
    assert.equal(typeof all, "object");
    assert.ok(all !== null);
    assert.deepEqual(
      all,
      { "1": 930, "2": 60, "3": 460, "4": 120, "5": 2 },
      "helper must sum only assigned in-week shifts, include draft+published, exclude open/out-of-week/leave/unavailable and ignore non-positive durations",
    );
    assert.equal(hours.formatAssignedHours(all["1"]), "15.50 hrs");
    assert.equal(hours.formatAssignedHours(all["2"]), "1.00 hrs");
    assert.equal(hours.formatAssignedHours(all["3"]), "7.67 hrs");
    assert.equal(hours.formatAssignedHours(all["5"]), "0.03 hrs");

    // Location filter scopes totals; All locations (undefined/null) totals every location.
    assert.deepEqual(
      hours.computeAssignedPaidMinutes({ weekStart: ${JSON.stringify(WEEK_START)}, shifts, locationId: 1 }),
      { "1": 930, "4": 120, "5": 2 },
      "locationId must scope counters to shifts at that location",
    );
    assert.deepEqual(
      hours.computeAssignedPaidMinutes({ weekStart: ${JSON.stringify(WEEK_START)}, shifts, locationId: 2 }),
      { "2": 60, "3": 460 },
      "second location scope",
    );
    assert.deepEqual(
      hours.computeAssignedPaidMinutes({ weekStart: ${JSON.stringify(WEEK_START)}, shifts, locationId: null }),
      all,
      "null locationId (All locations) must include every location",
    );
    assert.deepEqual(
      hours.computeAssignedPaidMinutes({ weekStart: ${JSON.stringify(WEEK_START)}, shifts, locationId: undefined }),
      all,
      "undefined locationId (All locations) must include every location",
    );

    // Search text has no effect on counters.
    assert.deepEqual(
      hours.computeAssignedPaidMinutes({ weekStart: ${JSON.stringify(WEEK_START)}, shifts, q: "Owen" }),
      all,
      "employee search text must not change assigned-hours totals",
    );

    // Next week starts empty until shifts exist there.
    assert.deepEqual(
      hours.computeAssignedPaidMinutes({ weekStart: "2027-03-08", shifts }),
      { "1": 480 },
      "viewed week must follow weekStart rather than a fixed calendar week",
    );
  `;
  runTsxCheck(code, { label: "AC-56 schedule hours pure helper" });
});

test("AC-56: schedule API/store adds no hours response fields and employee responses stay privacy-safe", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const code = `
      import assert from "node:assert/strict";
      const { listSchedule } = await import("./src/lib/schedule-store.ts");
      const managerView = await listSchedule({ role: "manager", weekStart: ${JSON.stringify(WEEK_START)} });
      const employeeView = await listSchedule({ role: "employee", weekStart: ${JSON.stringify(WEEK_START)} });
      assert.deepEqual(
        Object.keys(managerView).sort(),
        ["costs", "leave", "locationId", "openShifts", "shifts", "unavailable", "weekEnd", "weekStart"],
        "manager schedule response must not gain new hours API fields",
      );
      assert.deepEqual(
        Object.keys(employeeView).sort(),
        ["leave", "locationId", "openShifts", "shifts", "unavailable", "weekEnd", "weekStart"],
        "employee schedule response must not gain new hours/cost API fields",
      );
      for (const view of [managerView, employeeView]) {
        for (const key of [
          "assignedHours",
          "employeeHours",
          "employeeHoursByEmployeeId",
          "hoursByEmployee",
          "paidMinutesByEmployee",
          "hours",
        ]) {
          assert.equal(Object.prototype.hasOwnProperty.call(view, key), false, "schedule response must not expose " + key);
        }
      }
      const employeeText = JSON.stringify(employeeView);
      for (const forbidden of ["assignedHours", "employeeHours", "paidMinutesByEmployee", "hourlyRateCents", "costs"]) {
        assert.ok(!employeeText.includes(forbidden), "employee schedule must not contain " + forbidden);
      }
    `;
    runTsxCheck(code, {
      label: "AC-56 schedule API no new fields and employee privacy",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-56: ScheduleClient renders employee-hours only inside the desktop employee strip and documents no new API fields", () => {
  const source = readRepoText("src/components/ScheduleClient.tsx");
  assert.match(
    source,
    /from\s+["'](?:@\/lib\/schedule-hours|\.\.\/lib\/schedule-hours)["']/,
    "ScheduleClient must import the pure schedule-hours helper",
  );
  assert.ok(
    source.includes("computeAssignedPaidMinutes") || source.includes("formatAssignedHours"),
    "ScheduleClient must use the schedule-hours helper",
  );
  const testIdOccurrences = source.split('data-testid="employee-hours"').length - 1;
  assert.equal(
    testIdOccurrences,
    1,
    'ScheduleClient must render exactly one data-testid="employee-hours" occurrence (desktop manager employee strip)',
  );
  const itemIndex = source.indexOf('data-testid="employee-list-item"');
  assert.ok(itemIndex >= 0, "desktop employee-list-item must remain");
  const hoursIndex = source.indexOf('data-testid="employee-hours"');
  assert.ok(hoursIndex > itemIndex, "employee-hours must be rendered inside the desktop employee-list-item block");
  const between = source.slice(itemIndex, hoursIndex);
  assert.ok(
    between.length < 1600,
    "employee-hours must appear inside the same employee-list-item element as the employee name (not in a distant picker)",
  );
  // No employee/mobile picker branch may render the counter: find all occurrences
  // of the test id and ensure none appear inside the mobile employee renderer or
  // assign chooser dialog sections.
  assert.equal(
    (source.match(/data-hours=/g) ?? []).length <= 1,
    true,
    "optional data-hours attribute should only be attached to the single employee-hours counter",
  );
  const css = readRepoText("src/app/globals.css");
  assert.match(
    css,
    /\.[A-Za-z0-9_-]*employee[A-Za-z0-9_-]*[^{}]*\{[^{}]*font-variant-numeric\s*:\s*tabular-nums/i,
    "globals.css must style the employee strip/counter with tabular numerals",
  );
});
