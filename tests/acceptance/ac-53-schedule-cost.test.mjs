import test from "node:test";
import assert from "node:assert/strict";
import { cleanupDir, createSeededDatabase } from "./helpers.mjs";
import { assertRepoFile, readRepoText, runTsxCheck } from "./phase7-helpers.mjs";

// AC-53: manager-only daily/weekly schedule cost. Pure helper
// Math.round(durationMinutes * hourlyRateCents / 60) per assigned shift
// (draft + published), summed per work date and across Mon-Sun, excluding
// open/unassigned shifts; listSchedule/GET /api/schedule adds costs only for
// managers, scoped by location, ignoring employee search and other display
// filters; employee responses expose no costs/rates; amounts format as AUD.

const WEEK_START = "2027-03-01";
const WEEK_DATES = [
  "2027-03-01",
  "2027-03-02",
  "2027-03-03",
  "2027-03-04",
  "2027-03-05",
  "2027-03-06",
  "2027-03-07",
];

test("AC-53: pure schedule-cost helper computes per-shift Math.round cents, seven-day daily map, weekly total and AUD formatting", () => {
  assertRepoFile("src/lib/schedule-cost.ts", "Phase 12 requires src/lib/schedule-cost.ts pure schedule cost helper module");
  const code = `
    import assert from "node:assert/strict";
    const cost = await import("./src/lib/schedule-cost.ts");
    for (const name of ["SCHEDULE_COST_CURRENCY", "computeShiftCostCents", "computeScheduleCosts", "formatAudCents"]) {
      assert.notEqual(cost[name], undefined, "Phase 12 schedule-cost must export " + name);
    }
    assert.equal(cost.SCHEDULE_COST_CURRENCY, "AUD");
    assert.equal(typeof cost.computeShiftCostCents, "function");
    assert.equal(typeof cost.computeScheduleCosts, "function");
    assert.equal(typeof cost.formatAudCents, "function");

    // 8h at $32.50 = $260.00; 30-min unpaid break already subtracted in durationMinutes.
    assert.equal(cost.computeShiftCostCents(480, 3250), 26000);
    assert.equal(cost.computeShiftCostCents(450, 3250), 24375);
    // Fractional cents round half-up (Math.round) per shift.
    assert.equal(cost.computeShiftCostCents(1, 30), 1);
    assert.equal(cost.computeShiftCostCents(1, 90), 2);
    assert.equal(cost.computeShiftCostCents(3, 50), 3);
    assert.equal(cost.computeShiftCostCents(1, 100), 2);
    assert.equal(cost.computeShiftCostCents(5, 100), 8);
    assert.equal(cost.computeShiftCostCents(7, 100), 12);
    assert.equal(cost.computeShiftCostCents(480, 0), 0);
    assert.equal(cost.computeShiftCostCents(0, 3250), 0);

    assert.equal(cost.formatAudCents(0), "$0.00");
    assert.equal(cost.formatAudCents(5), "$0.05");
    assert.equal(cost.formatAudCents(99), "$0.99");
    assert.equal(cost.formatAudCents(26000), "$260.00");
    assert.equal(cost.formatAudCents(123450), "$1,234.50");
    assert.equal(cost.formatAudCents(100000), "$1,000.00");

    const shifts = [
      { date: "2026-12-28", durationMinutes: 450, employeeId: 1 },
      { date: "2026-12-28", durationMinutes: 480, employeeId: 2 },
      { date: "2026-12-28", durationMinutes: 480, employeeId: null },
      { date: "2026-12-28", durationMinutes: 120, employeeId: 1 },
      { date: "2026-12-29", durationMinutes: 480, employeeId: 3 },
      { date: "2026-12-30", durationMinutes: 1, employeeId: 1 },
      { date: "2026-12-30", durationMinutes: 1, employeeId: 1 },
      { date: "2027-01-04", durationMinutes: 480, employeeId: 1 },
    ];
    const rates = { 1: 3250, 2: 3000, 3: 2850 };
    const result = cost.computeScheduleCosts({
      weekStart: "2026-12-28",
      shifts,
      hourlyRatesByEmployeeId: rates,
    });
    assert.deepEqual(Object.keys(result.dailyCents).sort(), [
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
    // 450m@3250=24375 + 480m@3000=24000 + 120m@3250=6500; open null excluded.
    assert.equal(result.dailyCents["2026-12-28"], 54875);
    assert.equal(result.dailyCents["2026-12-29"], 22800);
    // Two 1m@3250 shifts each round to 54 cents -> 108 (per-shift rounding before summing).
    assert.equal(result.dailyCents["2026-12-30"], 108);
    for (const date of ["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]) {
      assert.equal(result.dailyCents[date], 0, "empty date " + date + " must default to 0");
    }
    assert.equal(result.currency, "AUD");
    assert.equal(result.weeklyCents, 54875 + 22800 + 108);
    assert.equal(
      result.weeklyCents,
      Object.values(result.dailyCents).reduce((sum, value) => sum + value, 0),
      "weekly total must equal the sum of daily totals",
    );
  `;
  runTsxCheck(code, { label: "AC-53 schedule cost pure helper" });
});

test("AC-53: listSchedule manager costs cover all seven dates, drafts/published assigned, break/overnight, location scope, search/filter ignore and rate/reassignment/update behavior", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const code = `
      import assert from "node:assert/strict";
      const { getDb } = await import("./src/lib/db.ts");
      const store = await import("./src/lib/store.ts");
      const { listSchedule, getShiftById } = await import("./src/lib/schedule-store.ts");
      const { listCalendar } = await import("./src/lib/schedule-store.ts");
      const db = await getDb();
      const now = "2026-12-28T00:00:00.000Z";
      const userId = async (email) => {
        const row = await db.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
        assert.ok(row, "missing seeded user " + email);
        return Number(row.id);
      };
      const owenId = await userId("owen@kestrel.test");
      const tessaId = await userId("tessa@kestrel.test");
      const soraId = await userId("sora@kestrel.test");
      const nadiaId = await userId("nadia@kestrel.test");
      const areaIdByName = async (name, fallback) => {
        const row = await db.prepare("SELECT id FROM areas WHERE name = ?").bind(name).first();
        return row ? Number(row.id) : fallback;
      };
      const managerArea = await areaIdByName("Manager/Supervisor", 1);
      const guestArea = await areaIdByName("Guest Experience", 2);
      const receptionArea = await areaIdByName("Reception and 7D Cinema", 3);
      const insertShift = async (input) => {
        const result = await db
          .prepare(
            "INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes, notes, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          )
          .bind(
            input.employeeId,
            input.locationId,
            input.areaId,
            input.date,
            input.startTime,
            input.endTime,
            input.breakMinutes,
            input.notes ?? "",
            input.status,
            now,
            now,
          )
          .run();
        return Number(result.lastInsertRowid);
      };
      // Owen (3250): 09-17 minus 30 break = 450m => 24375, draft.
      const owenShift = await insertShift({ employeeId: owenId, locationId: 1, areaId: managerArea, date: "2027-03-01", startTime: "09:00", endTime: "17:00", breakMinutes: 30, status: "draft" });
      // Tessa (3000): 10-16 = 360m => 18000, published.
      const tessaShift = await insertShift({ employeeId: tessaId, locationId: 1, areaId: guestArea, date: "2027-03-01", startTime: "10:00", endTime: "16:00", breakMinutes: 0, status: "published" });
      // Open/unassigned published shift excluded.
      await insertShift({ employeeId: null, locationId: 1, areaId: managerArea, date: "2027-03-01", startTime: "09:00", endTime: "12:00", breakMinutes: 0, status: "published" });
      // Sora (2900): 09-13 = 240m => 11600, location 1.
      const soraShift = await insertShift({ employeeId: soraId, locationId: 1, areaId: guestArea, date: "2027-03-03", startTime: "09:00", endTime: "13:00", breakMinutes: 0, status: "published" });
      // Nadia (2850): overnight 22:00-06:00 = 480m => 22800 on work_date, at a temporary second location.
      const tempLocation = await store.createLocation({ name: "AC53 Temporary Site", address: "9 Test Way", state: "NSW" });
      const tempLocationId = Number(tempLocation.id);
      assert.notEqual(tempLocationId, 1, "temporary location must be separate from Digipark Sydney");
      const nadiaShift = await insertShift({ employeeId: nadiaId, locationId: tempLocationId, areaId: receptionArea, date: "2027-03-02", startTime: "22:00", endTime: "06:00", breakMinutes: 0, status: "published" });
      // Outside viewed week excluded (fixture date kept outside the following week too).
      await insertShift({ employeeId: owenId, locationId: 1, areaId: managerArea, date: "2027-03-15", startTime: "09:00", endTime: "17:00", breakMinutes: 0, status: "published" });

      const expectedDates = ${JSON.stringify(WEEK_DATES)};
      const assertSevenDates = (costs) => {
        assert.equal(costs.currency, "AUD");
        assert.deepEqual(Object.keys(costs.dailyCents).sort(), expectedDates);
        for (const date of expectedDates) {
          assert.equal(Number.isInteger(costs.dailyCents[date]), true, "daily cents must be integer for " + date);
          assert.ok(costs.dailyCents[date] >= 0);
        }
        const sum = expectedDates.reduce((total, date) => total + costs.dailyCents[date], 0);
        assert.equal(costs.weeklyCents, sum, "weeklyCents must equal sum of seven dailyCents");
      };

      const all = await listSchedule({ role: "manager", weekStart: ${JSON.stringify(WEEK_START)} });
      assert.ok(all.costs, "manager listSchedule must include costs");
      assertSevenDates(all.costs);
      assert.equal(all.costs.dailyCents["2027-03-01"], 42375, "draft+published assigned Monday total");
      assert.equal(all.costs.dailyCents["2027-03-02"], 22800, "overnight Tuesday total");
      assert.equal(all.costs.dailyCents["2027-03-03"], 11600, "Wednesday total");
      assert.equal(all.costs.weeklyCents, 76775, "weekly total");

      const locationScoped = await listSchedule({ role: "manager", weekStart: ${JSON.stringify(WEEK_START)}, locationId: 1 });
      assert.ok(locationScoped.costs);
      assertSevenDates(locationScoped.costs);
      assert.equal(locationScoped.costs.dailyCents["2027-03-01"], 42375);
      assert.equal(locationScoped.costs.dailyCents["2027-03-02"], 0, "temporary second-location shift excluded by location");
      assert.equal(locationScoped.costs.dailyCents["2027-03-03"], 11600);
      assert.equal(locationScoped.costs.weeklyCents, 53975);

      const searched = await listSchedule({ role: "manager", weekStart: ${JSON.stringify(WEEK_START)}, q: "Owen" });
      assert.deepEqual(searched.costs, all.costs, "employee search text must not change cost totals");
      const employeeFiltered = await listSchedule({ role: "manager", weekStart: ${JSON.stringify(WEEK_START)}, employeeId: owenId });
      assert.deepEqual(employeeFiltered.costs, all.costs, "employeeId display filter must not change cost totals");
      const areaFiltered = await listSchedule({ role: "manager", weekStart: ${JSON.stringify(WEEK_START)}, areaId: managerArea });
      assert.deepEqual(areaFiltered.costs, all.costs, "areaId display filter must not change cost totals");

      // Employee response omits costs and all cost/rate fields.
      const employeeView = await listSchedule({ role: "employee", weekStart: ${JSON.stringify(WEEK_START)} });
      assert.equal(Object.prototype.hasOwnProperty.call(employeeView, "costs"), false, "employee schedule must omit costs");
      const employeeJson = JSON.stringify(employeeView);
      for (const forbidden of ["costs", "hourlyRateCents", "hourly_rate_cents", "costCents"]) {
        assert.ok(!employeeJson.includes(forbidden), "employee schedule must not expose " + forbidden);
      }
      const singleShift = await getShiftById(owenShift);
      assert.ok(singleShift);
      assert.equal(Object.prototype.hasOwnProperty.call(singleShift, "costs"), false);
      assert.equal(Object.prototype.hasOwnProperty.call(singleShift, "costCents"), false);
      assert.equal(Object.prototype.hasOwnProperty.call(singleShift, "hourlyRateCents"), false);
      const calendar = await listCalendar(owenId, ${JSON.stringify(WEEK_START)});
      assert.ok(!JSON.stringify(calendar).includes("hourlyRateCents"));
      assert.ok(!JSON.stringify(calendar).includes("costCents"));

      // Current rate change updates totals (Owen 3250 -> 4000: 450m => 30000).
      await db.prepare("UPDATE employee_profiles SET hourly_rate_cents = 4000 WHERE user_id = ?").bind(owenId).run();
      let updated = await listSchedule({ role: "manager", weekStart: ${JSON.stringify(WEEK_START)} });
      assert.equal(updated.costs.dailyCents["2027-03-01"], 30000 + 18000, "rate change must update Monday cost");
      assert.equal(updated.costs.weeklyCents, 82400);

      // Reassignment updates totals using the incoming employee's current rate (Sora 2900: 450m => 21750).
      await db.prepare("UPDATE shifts SET employee_id = ? WHERE id = ?").bind(soraId, owenShift).run();
      updated = await listSchedule({ role: "manager", weekStart: ${JSON.stringify(WEEK_START)} });
      assert.equal(updated.costs.dailyCents["2027-03-01"], 21750 + 18000, "reassignment must recompute at incoming rate");
      assert.equal(updated.costs.weeklyCents, 74150);

      // Delete updates totals; edit duration updates totals; draft/published status does not matter.
      await db.prepare("DELETE FROM shifts WHERE id = ?").bind(tessaShift).run();
      updated = await listSchedule({ role: "manager", weekStart: ${JSON.stringify(WEEK_START)} });
      assert.equal(updated.costs.dailyCents["2027-03-01"], 21750);
      assert.equal(updated.costs.weeklyCents, 56150);

      await db.prepare("UPDATE shifts SET break_minutes = 0 WHERE id = ?").bind(owenShift).run();
      updated = await listSchedule({ role: "manager", weekStart: ${JSON.stringify(WEEK_START)} });
      // 480m @ 2900 = 23200 Monday.
      assert.equal(updated.costs.dailyCents["2027-03-01"], 23200, "edit duration updates daily cost");
      assert.equal(updated.costs.weeklyCents, 23200 + 22800 + 11600);

      await db.prepare("UPDATE shifts SET status = 'published' WHERE id = ?").bind(owenShift).run();
      const published = await listSchedule({ role: "manager", weekStart: ${JSON.stringify(WEEK_START)} });
      assert.equal(published.costs.weeklyCents, updated.costs.weeklyCents, "publishing must keep draft+published assigned costs");

      const nextWeek = await listSchedule({ role: "manager", weekStart: "2027-03-08" });
      assert.equal(nextWeek.costs.weeklyCents, 0, "new week starts with zero costs before its shifts");
      assert.equal(nextWeek.costs.dailyCents["2027-03-08"], 0);
      assert.equal(Object.keys(nextWeek.costs.dailyCents).length, 7);

      // A shift added in the next week updates totals.
      await insertShift({ employeeId: soraId, locationId: 1, areaId: managerArea, date: "2027-03-08", startTime: "09:00", endTime: "11:00", breakMinutes: 0, status: "draft" });
      const nextWeekAfter = await listSchedule({ role: "manager", weekStart: "2027-03-08" });
      // 120m @ 2900 = 5800.
      assert.equal(nextWeekAfter.costs.dailyCents["2027-03-08"], 5800);
      assert.equal(nextWeekAfter.costs.weeklyCents, 5800);

      // Keep variables exercised.
      assert.equal(Number(soraShift) > 0, true);
      assert.equal(Number(nadiaShift) > 0, true);
    `;
    runTsxCheck(code, {
      label: "AC-53 listSchedule manager costs and employee privacy",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-53: /api/schedule route passes role/week/location and exposes costs only through listSchedule", () => {
  const route = readRepoText("src/app/api/schedule/route.ts");
  for (const token of ["requireApiUser", "listSchedule", "weekStart", "locationId", "q"]) {
    assert.ok(route.includes(token), `src/app/api/schedule/route.ts must keep ${token}`);
  }
  assert.match(route, /role\s*:\s*user\.role/, "/api/schedule must pass the authenticated role to listSchedule");
});
