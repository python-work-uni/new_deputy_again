import test from "node:test";
import assert from "node:assert/strict";
import { cleanupDir, columns, createSeededDatabase, openDb, tableExists } from "./helpers.mjs";
import { assertRepoFile, runTsxCheck } from "./phase7-helpers.mjs";

// AC-62: category day rates drive Schedule cost and Payroll.
// Pure schedule-cost: Public holiday (configured date) > Sunday > weekday/
// Saturday = Normal category rate; Math.round(durationMinutes * dayRateCents /
// 60) per shift; daily/weekly sums; draft+published assigned included, open
// excluded, location-scoped, search ignored; uncategorized staff keep the
// normal-rate estimate every day.
// Pure payroll: category assigned ordinary =
// roundHalfUpRatio(ordinaryMinutes * dayRateCents, 60), overtime =
// roundHalfUpRatio(overtimeMinutes * dayRateCents * overtimeMultiplierBps,
// 60 * 10000) on top of the day's effective category rate; Saturday=Normal;
// super/PAYG unchanged; Casual 3305/4600/7200 goldens (8h weekday $264.40,
// 8h Sunday $368.00, 8h PH $576.00, 9h weekday $264.40 + $49.58 half-up);
// uncategorized $30/hr golden regression; draft previews recompute current
// rates; finalised payslips stay immutable snapshots and record effective day
// rates on payslip lines.

const CASUAL = { normalRateCents: 3305, sundayRateCents: 4600, publicHolidayRateCents: 7200 };

function requirePhase14Schema(dbPath) {
  const db = openDb(dbPath);
  try {
    assert.ok(tableExists(db, "pay_categories"), "Phase 14 requires the pay_categories table");
    assert.ok(columns(db, "employee_profiles").includes("pay_category_id"), "Phase 14 requires employee_profiles.pay_category_id");
  } finally {
    db.close();
  }
}

test("AC-62 schedule-cost pure helper: category day rates (PH > Sunday > weekday/Saturday Normal), per-shift rounding, daily/weekly sums and uncategorized fallback", () => {
  assertRepoFile("src/lib/schedule-cost.ts", "Phase 12/14 requires src/lib/schedule-cost.ts");
  const code = `
    import assert from "node:assert/strict";
    const cost = await import("./src/lib/schedule-cost.ts");
    const casual = ${JSON.stringify(CASUAL)};
    const weekStart = "2028-03-06"; // Monday .. Sunday 2028-03-12

    const shifts = [
      { date: "2028-03-06", durationMinutes: 480, employeeId: 2 }, // Mon 8h category Normal
      { date: "2028-03-07", durationMinutes: 1, employeeId: 2 },   // Tue 1m 3305 -> 55.08 -> 55
      { date: "2028-03-08", durationMinutes: 7, employeeId: 2 },   // Wed 7m 3305 -> 385.58 -> 386
      { date: "2028-03-10", durationMinutes: 480, employeeId: 2 }, // Fri public holiday -> PH rate
      { date: "2028-03-11", durationMinutes: 480, employeeId: 2 }, // Sat -> Normal rate
      { date: "2028-03-12", durationMinutes: 480, employeeId: 2 }, // Sun -> Sunday rate
      { date: "2028-03-12", durationMinutes: 480, employeeId: null }, // open excluded
      { date: "2028-03-11", durationMinutes: 480, employeeId: 1 }, // uncategorized $30/hr normal estimate every day
      { date: "2028-03-10", durationMinutes: 480, employeeId: 1 }, // uncategorized on PH keeps normal estimate
      { date: "2028-03-06", durationMinutes: 480, employeeId: 3 }, // category rates missing -> falls back to hourlyRatesByEmployeeId
      { date: "2028-03-09", durationMinutes: 30, employeeId: 4 },  // 30m @ 4600 (weekday max? normal 4600 -> 2300)
    ];
    const result = cost.computeScheduleCosts({
      weekStart,
      shifts,
      hourlyRatesByEmployeeId: { 1: 3000, 2: 9999, 3: 3100, 4: 4600 },
      categoryRatesByEmployeeId: {
        2: casual,
        3: null,
        4: { normalRateCents: 4600, sundayRateCents: 4600, publicHolidayRateCents: 4600 },
      },
      publicHolidays: ["2028-03-10"],
    });

    assert.deepEqual(Object.keys(result).sort(), ["currency", "dailyCents", "weeklyCents"], "costs shape must stay currency/dailyCents/weeklyCents");
    assert.equal(result.currency, "AUD");
    assert.deepEqual(Object.keys(result.dailyCents).sort(), [
      "2028-03-06",
      "2028-03-07",
      "2028-03-08",
      "2028-03-09",
      "2028-03-10",
      "2028-03-11",
      "2028-03-12",
    ]);
    for (const [date, cents] of Object.entries(result.dailyCents)) {
      assert.ok(Number.isInteger(cents) && cents >= 0, "daily cents must be non-negative integer for " + date);
    }
    // Mon: 8h @3305 = 26440 + 8h @3100 = 24800.
    assert.equal(result.dailyCents["2028-03-06"], 26440 + 24800);
    // Tue: 1m @3305 = Math.round(55.0833) = 55.
    assert.equal(result.dailyCents["2028-03-07"], 55);
    // Wed: 7m @3305 = Math.round(385.5833) = 386.
    assert.equal(result.dailyCents["2028-03-08"], 386);
    // Thu: 30m @4600 = 2300.
    assert.equal(result.dailyCents["2028-03-09"], 2300);
    // Fri PH: Owen 8h @7200 = 57600 + uncategorized 8h @3000 = 24000.
    assert.equal(result.dailyCents["2028-03-10"], 57600 + 24000, "public holiday uses PH category rate; uncategorized keeps normal estimate");
    // Sat: Owen 8h Normal 3305 = 26440 (not Saturday 1.25 multiplier) + uncategorized 8h @3000 = 24000.
    assert.equal(result.dailyCents["2028-03-11"], 26440 + 24000, "Saturday uses category Normal rate; uncategorized keeps normal estimate");
    // Sun: Owen 8h Sunday 4600 = 36800.
    assert.equal(result.dailyCents["2028-03-12"], 36800);
    assert.equal(
      result.weeklyCents,
      (26440 + 24800) + 55 + 386 + 2300 + (57600 + 24000) + (26440 + 24000) + 36800,
    );
    assert.equal(
      result.weeklyCents,
      Object.values(result.dailyCents).reduce((sum, value) => sum + value, 0),
      "weekly total must equal the sum of daily totals",
    );

    // Public holiday priority over Sunday when configured on a Sunday; PH rate wins.
    const holidaySunday = cost.computeScheduleCosts({
      weekStart: "2028-03-06",
      shifts: [{ date: "2028-03-12", durationMinutes: 480, employeeId: 2 }],
      hourlyRatesByEmployeeId: { 2: 9999 },
      categoryRatesByEmployeeId: { 2: casual },
      publicHolidays: ["2028-03-12"],
    });
    assert.equal(holidaySunday.dailyCents["2028-03-12"], 57600, "public holiday takes priority over Sunday category rate");

    // 9h weekday is still costed as duration * Normal / 60 (schedule cost does not model overtime).
    const nineHours = cost.computeScheduleCosts({
      weekStart: "2028-03-06",
      shifts: [{ date: "2028-03-06", durationMinutes: 540, employeeId: 2 }],
      hourlyRatesByEmployeeId: { 2: 9999 },
      categoryRatesByEmployeeId: { 2: casual },
    });
    assert.equal(nineHours.dailyCents["2028-03-06"], 29745);
    console.log("AC62_SCHEDULE_COST_OK");
  `;
  runTsxCheck(code, { label: "AC-62 schedule-cost category day rates" });
});

test("AC-62 payroll pure calculatePayslip: Casual 3305/4600/7200 goldens (8h weekday/Sunday/PH, 9h weekday OT), half-up rounding, PH priority, Saturday Normal and uncategorized $30/hr regression", () => {
  assertRepoFile("src/lib/payroll.ts", "Phase 14 extends src/lib/payroll.ts");
  const code = `
    import assert from "node:assert/strict";
    import { localToUtc } from "./src/lib/rostering.ts";
    import { calculatePayslip, calculatePaygEstimate, roundHalfUpRatio } from "./src/lib/payroll.ts";
    const casual = ${JSON.stringify(CASUAL)};
    const P = { periodStart: "2028-03-06", periodEnd: "2028-03-12" };
    const pay = (date, start, end, opts = {}) =>
      calculatePayslip({
        hourlyRateCents: opts.hourlyRateCents ?? 1234,
        ...P,
        entries: [{ startedAt: localToUtc(date, start), endedAt: localToUtc(date, end), breakMinutes: opts.breakMinutes ?? 0 }],
        adjustments: opts.adjustments ?? [],
        settings: opts.settings ?? {},
        publicHolidays: opts.publicHolidays ?? [],
        categoryRates: opts.categoryRates,
      });

    // Casual 8h weekday = 26440 ordinary, $264.40.
    const weekday8 = pay("2028-03-06", "09:00", "17:00", { categoryRates: casual });
    assert.equal(weekday8.ordinaryMinutes, 480);
    assert.equal(weekday8.overtimeMinutes, 0);
    assert.equal(weekday8.ordinaryPayCents, 26440);
    assert.equal(weekday8.overtimePayCents, 0);
    assert.equal(weekday8.grossCents, 26440);
    assert.equal(weekday8.superCents, 3173, "12% of 26440 = 3172.8 rounds half-up to 3173");
    assert.equal(weekday8.paygCents, calculatePaygEstimate({ taxableGrossCents: 26440, periodDays: 7 }).paygCents);
    assert.equal(weekday8.netCents, 26440 - weekday8.paygCents);
    assert.deepEqual(Object.keys(weekday8.days[0]).sort(), [
      "dayType",
      "minutes",
      "ordinaryMinutes",
      "ordinaryPayCents",
      "overtimeMinutes",
      "overtimePayCents",
      "workDate",
    ], "PayslipDay shape must remain unchanged for regression compatibility");
    assert.deepEqual(weekday8.days, [{
      workDate: "2028-03-06",
      dayType: "weekday",
      minutes: 480,
      ordinaryMinutes: 480,
      overtimeMinutes: 0,
      ordinaryPayCents: 26440,
      overtimePayCents: 0,
    }]);

    // Casual 8h Saturday uses Normal 3305 (no global Saturday 1.25 multiplier) = $264.40.
    const saturday8 = pay("2028-03-11", "09:00", "17:00", { categoryRates: casual });
    assert.equal(saturday8.days[0].dayType, "saturday");
    assert.equal(saturday8.ordinaryPayCents, 26440, "Saturday category rate is Normal 3305");
    assert.equal(saturday8.overtimePayCents, 0);

    // Casual 8h Sunday = 4600 * 8 = $368.00.
    const sunday8 = pay("2028-03-12", "09:00", "17:00", { categoryRates: casual });
    assert.equal(sunday8.days[0].dayType, "sunday");
    assert.equal(sunday8.ordinaryPayCents, 36800);
    assert.equal(sunday8.superCents, 4416);

    // Casual 8h public holiday = 7200 * 8 = $576.00.
    const holiday8 = pay("2028-03-10", "09:00", "17:00", {
      categoryRates: casual,
      publicHolidays: ["2028-03-10"],
    });
    assert.equal(holiday8.days[0].dayType, "public_holiday");
    assert.equal(holiday8.ordinaryPayCents, 57600);
    assert.equal(holiday8.superCents, 6912);

    // Public holiday priority over Sunday = 7200 rate.
    const holidaySunday = pay("2028-03-12", "09:00", "17:00", {
      categoryRates: casual,
      publicHolidays: ["2028-03-12"],
    });
    assert.equal(holidaySunday.days[0].dayType, "public_holiday");
    assert.equal(holidaySunday.ordinaryPayCents, 57600);

    // Casual 9h weekday = 480m * 3305 / 60 = 26440 ordinary + 60m * 3305 * 15000 / (60*10000) = 4957.5 -> 4958 half-up ($49.58).
    const weekday9 = pay("2028-03-06", "09:00", "18:00", { categoryRates: casual });
    assert.equal(weekday9.ordinaryMinutes, 480);
    assert.equal(weekday9.overtimeMinutes, 60);
    assert.equal(weekday9.ordinaryPayCents, 26440);
    assert.equal(weekday9.overtimePayCents, 4958);
    assert.equal(weekday9.grossCents, 31398);
    assert.equal(weekday9.superCents, 3173, "super excludes overtime");
    assert.equal(weekday9.paygCents, calculatePaygEstimate({ taxableGrossCents: 31398, periodDays: 7 }).paygCents);
    assert.equal(weekday9.days[0].overtimePayCents, 4958);
    assert.equal(roundHalfUpRatio(60 * 3305 * 15000, 60 * 10000), 4958);

    // Overtime on Sunday applies the global 1.5x multiplier on top of the Sunday rate (4600*8 + 4600*1.5).
    const sunday9 = pay("2028-03-12", "09:00", "18:00", { categoryRates: casual });
    assert.equal(sunday9.ordinaryPayCents, 36800);
    assert.equal(sunday9.overtimePayCents, 6900);
    assert.equal(sunday9.grossCents, 43700);

    // Custom threshold (60m) and custom overtime multiplier (2.0x) apply on top of category rate.
    const custom = pay("2028-03-06", "09:00", "11:00", {
      categoryRates: casual,
      settings: { overtimeThresholdMinutes: 60, overtimeMultiplierBps: 20000 },
    });
    assert.equal(custom.ordinaryMinutes, 60);
    assert.equal(custom.overtimeMinutes, 60);
    assert.equal(custom.ordinaryPayCents, 3305);
    assert.equal(custom.overtimePayCents, 6610, "3305 * 2.0 for 1h overtime");

    // Half-up category rounding: 30m @3305 = 1652.5 -> 1653; 1m overtime @3305 *1.5 = 82.625 -> 83.
    const halfCent = pay("2028-03-06", "09:00", "09:30", { categoryRates: casual });
    assert.equal(halfCent.ordinaryPayCents, 1653);
    const oneMinuteOt = pay("2028-03-06", "09:00", "09:01", {
      categoryRates: casual,
      settings: { overtimeThresholdMinutes: 0 },
    });
    assert.equal(oneMinuteOt.ordinaryMinutes, 0);
    assert.equal(oneMinuteOt.overtimeMinutes, 1);
    assert.equal(oneMinuteOt.overtimePayCents, 83);

    // Uncategorized $30/hr regression is unchanged (categoryRates omitted/null).
    const uncatWeekday8 = pay("2028-03-06", "09:00", "17:00", { hourlyRateCents: 3000 });
    assert.equal(uncatWeekday8.ordinaryPayCents, 24000);
    assert.equal(uncatWeekday8.overtimePayCents, 0);
    assert.equal(uncatWeekday8.superCents, 2880);
    const uncatWeekday9 = pay("2028-03-06", "09:00", "18:00", { hourlyRateCents: 3000 });
    assert.equal(uncatWeekday9.ordinaryPayCents, 24000);
    assert.equal(uncatWeekday9.overtimePayCents, 4500);
    assert.equal(uncatWeekday9.superCents, 2880);
    const uncatSaturday = pay("2028-03-11", "09:00", "17:00", { hourlyRateCents: 3000 });
    assert.equal(uncatSaturday.ordinaryPayCents, 30000, "uncategorized Saturday keeps 1.25x multiplier");
    const uncatSunday = pay("2028-03-12", "09:00", "17:00", { hourlyRateCents: 3000 });
    assert.equal(uncatSunday.ordinaryPayCents, 36000, "uncategorized Sunday keeps 1.5x multiplier");
    const uncatHoliday = pay("2028-03-10", "09:00", "17:00", {
      hourlyRateCents: 3000,
      publicHolidays: ["2028-03-10"],
    });
    assert.equal(uncatHoliday.ordinaryPayCents, 60000, "uncategorized public holiday keeps 2.5x multiplier");
    const nullCategory = pay("2028-03-12", "09:00", "17:00", { hourlyRateCents: 3000, categoryRates: null });
    assert.equal(nullCategory.ordinaryPayCents, 36000, "null categoryRates behaves as uncategorized");
    console.log("AC62_PAYROLL_PURE_OK");
  `;
  runTsxCheck(code, { label: "AC-62 payroll category goldens" });
});

test("AC-62 schedule store: manager costs use category rates per day type from DB/holidays, draft+published/location scoping, search ignored, rate edits reload and employee responses omit cost/rate/category", () => {
  assertRepoFile("src/lib/pay-categories-store.ts", "Phase 14 requires src/lib/pay-categories-store.ts");
  const { dir, dbPath } = createSeededDatabase();
  try {
    requirePhase14Schema(dbPath);
    const code = `
      import assert from "node:assert/strict";
      const store = await import("./src/lib/pay-categories-store.ts");
      const staffStore = await import("./src/lib/store.ts");
      const scheduleStore = await import("./src/lib/schedule-store.ts");
      const payrollStore = await import("./src/lib/payroll-store.ts");
      const { getDb } = await import("./src/lib/db.ts");
      const db = await getDb();
      const now = "2026-12-30T00:00:00.000Z";
      const userId = async (email) => Number((await db.prepare("SELECT id FROM users WHERE email = ?").bind(email).first()).id);
      const owenId = await userId("owen@kestrel.test");
      const tessaId = await userId("tessa@kestrel.test");
      const areaId = Number((await db.prepare("SELECT id FROM areas WHERE name = 'Manager/Supervisor'").first()).id);

      // Assign Owen to Casual (3305/4600/7200); Tessa remains uncategorized $30/hr.
      await store.assignPayCategoryEmployees(1, [owenId]);
      const tempLocation = await staffStore.createLocation({ name: "AC62 Temp Site", address: "2 Test Rd", state: "NSW" });
      const tempLocationId = Number(tempLocation.id);
      await payrollStore.createPublicHoliday({ date: "2028-03-10", name: "AC62 Test Holiday" });

      const insertShift = async (input) => {
        const result = await db
          .prepare(
            "INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes, notes, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          )
          .bind(
            input.employeeId,
            input.locationId,
            areaId,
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

      // Week 2028-03-06 (Mon) .. 2028-03-12 (Sun).
      const owenMon = await insertShift({ employeeId: owenId, locationId: 1, date: "2028-03-06", startTime: "09:00", endTime: "17:00", breakMinutes: 0, status: "draft" }); // 26440
      const owenFri = await insertShift({ employeeId: owenId, locationId: 1, date: "2028-03-10", startTime: "09:00", endTime: "17:00", breakMinutes: 0, status: "published" }); // PH 57600
      const owenSat = await insertShift({ employeeId: owenId, locationId: tempLocationId, date: "2028-03-11", startTime: "09:00", endTime: "17:00", breakMinutes: 0, status: "published" }); // Normal 26440 (temp location)
      const owenSun = await insertShift({ employeeId: owenId, locationId: 1, date: "2028-03-12", startTime: "09:00", endTime: "17:00", breakMinutes: 0, status: "published" }); // Sunday 36800
      await insertShift({ employeeId: null, locationId: 1, date: "2028-03-10", startTime: "09:00", endTime: "17:00", breakMinutes: 0, status: "published" }); // open excluded
      const tessaSun = await insertShift({ employeeId: tessaId, locationId: 1, date: "2028-03-12", startTime: "09:00", endTime: "17:00", breakMinutes: 0, status: "published" }); // uncategorized 24000

      const week = "2028-03-06";
      const all = await scheduleStore.listSchedule({ role: "manager", weekStart: week });
      assert.ok(all.costs, "manager schedule must include costs");
      assert.deepEqual(Object.keys(all.costs).sort(), ["currency", "dailyCents", "weeklyCents"]);
      assert.equal(all.costs.currency, "AUD");
      assert.deepEqual(Object.keys(all.costs.dailyCents).sort(), [
        "2028-03-06", "2028-03-07", "2028-03-08", "2028-03-09", "2028-03-10", "2028-03-11", "2028-03-12",
      ]);
      assert.equal(all.costs.dailyCents["2028-03-06"], 26440, "draft assigned category weekday included");
      assert.equal(all.costs.dailyCents["2028-03-10"], 57600, "public holiday category rate; open excluded");
      assert.equal(all.costs.dailyCents["2028-03-11"], 26440, "Saturday category Normal rate");
      assert.equal(all.costs.dailyCents["2028-03-12"], 36800 + 24000, "Sunday category rate + uncategorized normal estimate");
      assert.equal(all.costs.weeklyCents, 26440 + 57600 + 26440 + 36800 + 24000);
      for (const date of ["2028-03-07", "2028-03-08", "2028-03-09"]) {
        assert.equal(all.costs.dailyCents[date], 0);
      }

      // Location filter scopes costs; search/employee/area display filters do not change totals.
      const loc1 = await scheduleStore.listSchedule({ role: "manager", weekStart: week, locationId: 1 });
      assert.equal(loc1.costs.dailyCents["2028-03-11"], 0, "temp location shift excluded by location 1");
      assert.equal(loc1.costs.weeklyCents, (26440 + 57600 + 36800 + 24000));
      const tempFiltered = await scheduleStore.listSchedule({ role: "manager", weekStart: week, locationId: tempLocationId });
      assert.equal(tempFiltered.costs.weeklyCents, 26440);
      assert.equal(tempFiltered.costs.dailyCents["2028-03-11"], 26440);
      const searched = await scheduleStore.listSchedule({ role: "manager", weekStart: week, q: "Owen" });
      assert.deepEqual(searched.costs, all.costs, "employee search must not alter costs");
      const employeeFiltered = await scheduleStore.listSchedule({ role: "manager", weekStart: week, employeeId: owenId });
      assert.deepEqual(employeeFiltered.costs, all.costs, "employee display filter must not alter costs");
      const areaFiltered = await scheduleStore.listSchedule({ role: "manager", weekStart: week, areaId: areaId });
      assert.deepEqual(areaFiltered.costs, all.costs, "area display filter must not alter costs");

      // Category rate edits take effect on the next schedule load (no stale conversion).
      const updated = await store.updatePayCategory(1, {
        normalRateCents: 3500,
        sundayRateCents: 4800,
        publicHolidayRateCents: 7500,
      });
      assert.equal(updated.normalRateCents, 3500);
      assert.equal((await staffStore.getStaffById(owenId)).hourlyRateCents, 3500, "normal edit syncs staff hourly rate");
      const afterEdit = await scheduleStore.listSchedule({ role: "manager", weekStart: week });
      assert.equal(afterEdit.costs.dailyCents["2028-03-06"], 28000, "Mon 8h at updated normal 3500");
      assert.equal(afterEdit.costs.dailyCents["2028-03-10"], 60000, "Fri PH 8h at updated PH 7500");
      assert.equal(afterEdit.costs.dailyCents["2028-03-11"], 28000, "Sat 8h at updated normal 3500");
      assert.equal(afterEdit.costs.dailyCents["2028-03-12"], 38400 + 24000, "Sun 8h at updated Sunday 4800 + uncategorized normal");
      assert.equal(afterEdit.costs.weeklyCents, 28000 + 60000 + 28000 + 38400 + 24000);

      // Draft+published status switch keeps costs; edit/reassignment recompute.
      await db.prepare("UPDATE shifts SET status = 'published' WHERE id = ?").bind(owenMon).run();
      const published = await scheduleStore.listSchedule({ role: "manager", weekStart: week });
      assert.equal(published.costs.weeklyCents, afterEdit.costs.weeklyCents, "publishing a draft must not change included cost");
      await db.prepare("UPDATE shifts SET employee_id = NULL WHERE id = ?").bind(owenSun).run();
      const unassigned = await scheduleStore.listSchedule({ role: "manager", weekStart: week });
      assert.equal(unassigned.costs.dailyCents["2028-03-12"], 24000, "unassigned shift excluded");
      await db.prepare("UPDATE shifts SET employee_id = ? WHERE id = ?").bind(owenId, owenSun).run();
      await db.prepare("UPDATE shifts SET break_minutes = 30 WHERE id = ?").bind(owenMon).run(); // 450m
      const edited = await scheduleStore.listSchedule({ role: "manager", weekStart: week });
      assert.equal(edited.costs.dailyCents["2028-03-06"], Math.round(450 * 3500 / 60), "duration edit recomputes");

      // Employee-facing responses omit costs, rates and category data.
      const employeeSchedule = await scheduleStore.listSchedule({ role: "employee", weekStart: week });
      assert.equal(Object.prototype.hasOwnProperty.call(employeeSchedule, "costs"), false, "employee schedule omits costs");
      const employeeJson = JSON.stringify(employeeSchedule);
      for (const forbidden of ["costs", "hourlyRateCents", "hourly_rate_cents", "costCents", "payCategory", "pay_category", "normalRateCents", "sundayRateCents", "publicHolidayRateCents"]) {
        assert.ok(!employeeJson.includes(forbidden), "employee schedule must not expose " + forbidden);
      }
      const calendar = await scheduleStore.listCalendar(owenId, week);
      const calendarJson = JSON.stringify(calendar);
      for (const forbidden of ["costs", "hourlyRateCents", "hourly_rate_cents", "costCents", "payCategory", "normalRateCents"]) {
        assert.ok(!calendarJson.includes(forbidden), "employee calendar must not expose " + forbidden);
      }
      for (const shiftId of [owenMon, owenSun, tessaSun]) {
        const shift = await scheduleStore.getShiftById(shiftId);
        assert.ok(shift);
        assert.equal(Object.prototype.hasOwnProperty.call(shift, "costs"), false);
        assert.equal(Object.prototype.hasOwnProperty.call(shift, "hourlyRateCents"), false);
        assert.equal(Object.prototype.hasOwnProperty.call(shift, "payCategoryId"), false);
        assert.equal(Object.prototype.hasOwnProperty.call(shift, "payCategoryName"), false);
      }
      console.log("AC62_SCHEDULE_STORE_OK");
    `;
    runTsxCheck(code, {
      label: "AC-62 schedule store category costs",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-62 payroll store: draft previews use category day rates and recompute on category edits, finalised payslips freeze snapshots/lines with effective day rate, uncategorized $30/hr regression stays intact", () => {
  assertRepoFile("src/lib/pay-categories-store.ts", "Phase 14 requires src/lib/pay-categories-store.ts");
  const { dir, dbPath } = createSeededDatabase();
  try {
    requirePhase14Schema(dbPath);
    const code = `
      import assert from "node:assert/strict";
      import { localToUtc } from "./src/lib/rostering.ts";
      import { calculatePaygEstimate } from "./src/lib/payroll.ts";
      const store = await import("./src/lib/pay-categories-store.ts");
      const payrollStore = await import("./src/lib/payroll-store.ts");
      const staffStore = await import("./src/lib/store.ts");
      const { getDb } = await import("./src/lib/db.ts");
      const db = await getDb();
      const now = "2026-12-30T00:00:00.000Z";
      const userId = async (email) => Number((await db.prepare("SELECT id FROM users WHERE email = ?").bind(email).first()).id);
      const owenId = await userId("owen@kestrel.test");
      const tessaId = await userId("tessa@kestrel.test");
      const managerId = await userId("maya@kestrel.test");
      await store.assignPayCategoryEmployees(1, [owenId]);
      await payrollStore.createPublicHoliday({ date: "2028-03-10", name: "AC62 Payroll Holiday" });

      const insertApproved = async (employeeId, date, startTime, endTime, breakMinutes = 0) => {
        const startedAt = localToUtc(date, startTime);
        const endedAt = localToUtc(date, endTime);
        const minutes = Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 60000) - breakMinutes;
        const result = await db
          .prepare(
            \`INSERT INTO timesheet_entries
               (employee_id, shift_id, location_id, area_id, work_date, started_at, ended_at,
                break_minutes, payable_minutes, notes, status, source, created_at, updated_at)
             VALUES (?, NULL, 1, 1, ?, ?, ?, ?, ?, 'AC62 fixture', 'approved', 'manual', ?, ?)\`,
          )
          .bind(employeeId, date, startedAt, endedAt, breakMinutes, minutes, now, now)
          .run();
        return Number(result.lastInsertRowid);
      };

      // Owen (Casual 3305/4600/7200): 8h weekday, 9h weekday, 8h PH, 8h Sunday.
      const entryMon = await insertApproved(owenId, "2028-03-06", "09:00", "17:00");
      const entryTue = await insertApproved(owenId, "2028-03-07", "09:00", "18:00");
      const entryFri = await insertApproved(owenId, "2028-03-10", "09:00", "17:00");
      const entrySun = await insertApproved(owenId, "2028-03-12", "09:00", "17:00");
      assert.ok(entryMon && entryTue && entryFri && entrySun);

      const draft = await payrollStore.createPayRunDraft({
        periodStart: "2028-03-06",
        periodEnd: "2028-03-12",
        createdBy: managerId,
      });
      const getOwen = (run) => {
        const emp = run.employees.find((row) => Number(row.employeeId) === owenId);
        assert.ok(emp, "draft preview must contain Owen");
        return emp;
      };
      let run = await payrollStore.getPayRunDetail(draft.id);
      let owen = getOwen(run);
      assert.equal(owen.ordinaryMinutes, 480 * 4);
      assert.equal(owen.overtimeMinutes, 60);
      assert.equal(owen.ordinaryPayCents, 26440 + 26440 + 57600 + 36800);
      assert.equal(owen.overtimePayCents, 4958);
      assert.equal(owen.grossCents, (26440 + 26440 + 57600 + 36800) + 4958);
      assert.equal(owen.superCents, 17674, "12% of ordinary 147280 = 17673.6 -> 17674");
      const payg1 = calculatePaygEstimate({ taxableGrossCents: owen.grossCents, periodDays: 7 }).paygCents;
      assert.equal(owen.paygCents, payg1);
      assert.equal(owen.netCents, owen.grossCents - payg1);
      const daysByDate = Object.fromEntries(owen.days.map((day) => [day.workDate, day]));
      assert.equal(daysByDate["2028-03-06"].dayType, "weekday");
      assert.equal(daysByDate["2028-03-06"].ordinaryPayCents, 26440);
      assert.equal(daysByDate["2028-03-07"].dayType, "weekday");
      assert.equal(daysByDate["2028-03-07"].ordinaryPayCents, 26440);
      assert.equal(daysByDate["2028-03-07"].overtimePayCents, 4958);
      assert.equal(daysByDate["2028-03-10"].dayType, "public_holiday");
      assert.equal(daysByDate["2028-03-10"].ordinaryPayCents, 57600);
      assert.equal(daysByDate["2028-03-12"].dayType, "sunday");
      assert.equal(daysByDate["2028-03-12"].ordinaryPayCents, 36800);

      // Draft preview recomputes against current category rates.
      await store.updatePayCategory(1, {
        normalRateCents: 3400,
        sundayRateCents: 4800,
        publicHolidayRateCents: 7500,
      });
      assert.equal((await staffStore.getStaffById(owenId)).hourlyRateCents, 3400);
      run = await payrollStore.getPayRunDetail(draft.id);
      owen = getOwen(run);
      assert.equal(owen.ordinaryMinutes, 480 * 4);
      assert.equal(owen.overtimeMinutes, 60);
      assert.equal(
        owen.ordinaryPayCents,
        27200 + 27200 + 60000 + 38400,
        "draft preview must recompute Mon/Tue/Sun/PH at updated category rates",
      );
      assert.equal(owen.overtimePayCents, 5100, "9h weekday OT at updated Normal 3400 x1.5");
      assert.equal(owen.grossCents, (27200 + 27200 + 60000 + 38400) + 5100);
      assert.equal(owen.superCents, 18336, "12% of 152800 = 18336");
      const payg2 = calculatePaygEstimate({ taxableGrossCents: owen.grossCents, periodDays: 7 }).paygCents;
      assert.equal(owen.paygCents, payg2);

      // Finalise: immutable snapshot + payslip lines recording effective day rates.
      const finalised = await payrollStore.finalisePayRun(draft.id, managerId);
      assert.equal(finalised.status, "finalised");
      assert.equal(finalised.runNumber, 1);
      owen = getOwen(finalised);
      assert.equal(owen.ordinaryPayCents, 152800);
      assert.equal(owen.overtimePayCents, 5100);
      assert.equal(owen.grossCents, 157900);
      assert.ok(owen.payslipId, "finalised employee must have a payslip id");
      const payslipId = Number(owen.payslipId);

      // Change category rates again after finalise; finalised run/payslip stays frozen.
      await store.updatePayCategory(1, {
        normalRateCents: 4000,
        sundayRateCents: 5200,
        publicHolidayRateCents: 8200,
      });
      const afterRates = await payrollStore.getPayRunDetail(draft.id);
      assert.equal(afterRates.status, "finalised");
      const owenFrozen = afterRates.employees.find((row) => Number(row.employeeId) === owenId);
      assert.equal(owenFrozen.ordinaryPayCents, 152800, "finalised run snapshot must not change with category rates");
      assert.equal(owenFrozen.overtimePayCents, 5100);
      assert.equal(owenFrozen.grossCents, 157900);

      const payslip = await payrollStore.getPayslipDetail(payslipId);
      assert.ok(payslip, "finalised payslip must be retrievable");
      assert.equal(payslip.ordinaryPayCents, 152800);
      assert.equal(payslip.overtimePayCents, 5100);
      assert.equal(payslip.grossCents, 157900);
      assert.equal(payslip.hourlyRateCents, 3400, "payslip base hourly rate snapshots employee Normal rate at finalise");

      const dayLines = payslip.lines.filter((line) => line.lineType === "ordinary" || line.lineType === "overtime");
      const ordinaryLines = dayLines.filter((line) => line.lineType === "ordinary");
      const byDate = Object.fromEntries(ordinaryLines.map((line) => [line.workDate, line]));
      assert.equal(byDate["2028-03-06"].hourlyRateCents, 3400, "weekday ordinary line records effective day rate 3400");
      assert.equal(byDate["2028-03-07"].hourlyRateCents, 3400);
      assert.equal(byDate["2028-03-10"].hourlyRateCents, 7500, "public holiday line records effective day rate 7500");
      assert.equal(byDate["2028-03-12"].hourlyRateCents, 4800, "Sunday line records effective day rate 4800");
      for (const line of ordinaryLines) {
        assert.equal(line.dayMultiplierBps, 10000, "category day rate line multiplier is 1.0x (effective rate on hourly_rate_cents)");
      }
      const overtimeLine = dayLines.find((line) => line.lineType === "overtime");
      assert.ok(overtimeLine, "overtime line must exist");
      assert.equal(overtimeLine.workDate, "2028-03-07");
      assert.equal(overtimeLine.hourlyRateCents, 3400);
      assert.equal(overtimeLine.dayMultiplierBps, 10000);
      assert.equal(overtimeLine.overtimeMultiplierBps, 15000);
      assert.equal(overtimeLine.amountCents, 5100);

      // CSV/payslip flow still reads finalised snapshot (list owned payslips).
      const payslips = await payrollStore.listPayslipRecords();
      assert.ok(payslips.some((row) => Number(row.id) === payslipId && Number(row.grossCents) === 157900));

      // Uncategorized staff keep global multiplier behavior in draft previews (Tessa $30/hr).
      const entryWeek2Mon = await insertApproved(tessaId, "2028-03-13", "09:00", "17:00"); // 8h weekday @1.0 = 24000
      const entryWeek2Sat = await insertApproved(tessaId, "2028-03-18", "09:00", "17:00"); // 8h Saturday @1.25 = 30000
      assert.ok(entryWeek2Mon && entryWeek2Sat);
      const uncatDraft = await payrollStore.createPayRunDraft({
        periodStart: "2028-03-13",
        periodEnd: "2028-03-19",
        createdBy: managerId,
      });
      const uncatRun = await payrollStore.getPayRunDetail(uncatDraft.id);
      const tessa = uncatRun.employees.find((row) => Number(row.employeeId) === tessaId);
      assert.ok(tessa, "uncategorized draft preview must contain Tessa");
      assert.equal(tessa.ordinaryMinutes, 960);
      assert.equal(tessa.overtimeMinutes, 0);
      assert.equal(tessa.ordinaryPayCents, 54000, "uncategorized keeps $30/hr weekday 1.0x + Saturday 1.25x goldens");
      assert.equal(tessa.superCents, 6480);

      // Category-assigned draft for the new week uses the new rates immediately.
      const entryWeek2Cat = await insertApproved(owenId, "2028-03-13", "09:00", "17:00");
      assert.ok(entryWeek2Cat);
      const catRun = await payrollStore.getPayRunDetail(uncatDraft.id);
      const owenNew = catRun.employees.find((row) => Number(row.employeeId) === owenId);
      assert.ok(owenNew, "new draft preview includes Owen's new entry");
      assert.equal(owenNew.ordinaryPayCents, 32000, "8h weekday at new 4000 Normal rate");
      console.log("AC62_PAYROLL_STORE_OK");
    `;
    runTsxCheck(code, {
      label: "AC-62 payroll store category preview/finalise",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});
