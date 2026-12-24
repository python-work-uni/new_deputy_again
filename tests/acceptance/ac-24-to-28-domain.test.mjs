import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { repoPath, repoRoot } from "./helpers.mjs";

// AC-24..AC-28 domain groundwork (P4-T1): pure payroll helpers in
// src/lib/payroll.ts — settings/tax defaults, segment allocation in
// Australia/Sydney (DST-aware), per-employee/local-day aggregation,
// ordinary/overtime/penalty earnings, integer half-up rounding, super base,
// PAYG annualise/de-annualise + Medicare levy, adjustments and net pay.

const DOMAIN_MODULE = "src/lib/payroll.ts";

function runTsxCheck(code) {
  return spawnSync("npx", ["tsx", "-e", code], {
    cwd: repoRoot,
    encoding: "utf8",
    timeout: 120_000,
  });
}

function assertTsxOk(result, label) {
  assert.equal(
    result.status,
    0,
    `${label} failed:\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
  );
}

test("AC-24 / AC-26 domain: src/lib/payroll.ts exists and exports pinned constants and pure helpers", () => {
  assert.ok(
    existsSync(repoPath(DOMAIN_MODULE)),
    `Phase 4 payroll domain module ${DOMAIN_MODULE} must exist`,
  );
  const script = `
    import assert from "node:assert/strict";
    import * as payroll from "./src/lib/payroll.ts";
    const required = [
      "DEFAULT_PAYROLL_SETTINGS",
      "DEFAULT_TAX_BRACKETS",
      "roundHalfUpRatio",
      "getPeriodDays",
      "classifyDayType",
      "allocateEntrySegments",
      "calculatePaygEstimate",
      "calculatePayslip",
    ];
    for (const name of required) {
      if (payroll[name] === undefined) {
        console.error("MISSING_EXPORT:" + name);
        process.exit(2);
      }
    }
    const s = payroll.DEFAULT_PAYROLL_SETTINGS;
    assert.equal(s.superRateBps, 1200, "default super 12%");
    assert.equal(s.overtimeThresholdMinutes, 480, "default daily overtime threshold 8h");
    assert.equal(s.overtimeMultiplierBps, 15000, "default overtime multiplier 1.5x");
    assert.equal(s.weekdayMultiplierBps, 10000, "default weekday 1.0x");
    assert.equal(s.saturdayMultiplierBps, 12500, "default Saturday 1.25x");
    assert.equal(s.sundayMultiplierBps, 15000, "default Sunday 1.5x");
    assert.equal(s.publicHolidayMultiplierBps, 25000, "default public holiday 2.5x");
    assert.equal(s.medicareLevyBps, 200, "default Medicare levy 2%");

    assert.ok(Array.isArray(payroll.DEFAULT_TAX_BRACKETS), "DEFAULT_TAX_BRACKETS must be an array");
    assert.equal(payroll.DEFAULT_TAX_BRACKETS.length, 5);
    const expectedBrackets = [
      [0, 1820000, 0, 0],
      [1820000, 4500000, 0, 1600],
      [4500000, 13500000, 428800, 3000],
      [13500000, 19000000, 3128800, 3700],
      [19000000, null, 5163800, 4500],
    ];
    expectedBrackets.forEach(([lower, upper, base, rate], index) => {
      const b = payroll.DEFAULT_TAX_BRACKETS[index];
      assert.equal(b.taxYear, "2025-26");
      assert.equal(b.lowerBoundCents, lower);
      assert.equal(b.upperBoundCents, upper);
      assert.equal(b.baseTaxCents, base);
      assert.equal(b.rateBps, rate);
    });
    console.log("EXPORTS_OK");
  `;
  const result = runTsxCheck(script);
  assertTsxOk(result, "src/lib/payroll.ts exports");
  assert.match(result.stdout, /EXPORTS_OK/);
});

test("AC-25 domain: golden vectors cover weekday, Saturday, Sunday, public holiday, weekday/weekend overtime, overnight split, multiple entries, day priority and break allocation", () => {
  assert.ok(existsSync(repoPath(DOMAIN_MODULE)), `Phase 4 payroll domain module ${DOMAIN_MODULE} must exist`);
  const script = `
    import assert from "node:assert/strict";
    import { localToUtc } from "./src/lib/rostering.ts";
    import {
      classifyDayType,
      allocateEntrySegments,
      calculatePayslip,
    } from "./src/lib/payroll.ts";

    // 2028-03-06 Monday .. 2028-03-12 Sunday (Sydney local week).
    const week = (periodStart = "2028-03-06", periodEnd = "2028-03-12") => ({ periodStart, periodEnd });
    const pay = (date, start, end, opts = {}) =>
      calculatePayslip({
        hourlyRateCents: 3000,
        ...week(opts.periodStart, opts.periodEnd),
        entries: [{ startedAt: localToUtc(date, start), endedAt: localToUtc(date, end), breakMinutes: opts.breakMinutes ?? 0 }],
        adjustments: opts.adjustments ?? [],
        settings: opts.settings ?? {},
        publicHolidays: opts.publicHolidays ?? [],
      });

    // Day type priority: public holiday > Saturday > Sunday > weekday.
    assert.equal(classifyDayType("2028-03-10"), "weekday");
    assert.equal(classifyDayType("2028-03-11"), "saturday");
    assert.equal(classifyDayType("2028-03-12"), "sunday");
    assert.equal(classifyDayType("2028-03-11", []), "saturday");
    assert.equal(classifyDayType("2028-03-11", ["2028-03-11"]), "public_holiday");
    assert.equal(classifyDayType("2028-03-12", ["2028-03-12"]), "public_holiday");
    assert.equal(classifyDayType("2028-03-10", ["2028-03-10"]), "public_holiday");

    // Weekday 8h at $30.00 = $240.00 ordinary, $0 overtime, super $28.80.
    const weekday8 = pay("2028-03-06", "09:00", "17:00");
    assert.equal(weekday8.ordinaryMinutes, 480);
    assert.equal(weekday8.overtimeMinutes, 0);
    assert.equal(weekday8.ordinaryPayCents, 24000);
    assert.equal(weekday8.overtimePayCents, 0);
    assert.equal(weekday8.grossCents, 24000);
    assert.equal(weekday8.taxableGrossCents, 24000);
    assert.equal(weekday8.superCents, 2880);
    assert.equal(weekday8.paygCents, 480);
    assert.equal(weekday8.netCents, 23520);
    assert.deepEqual(weekday8.days, [
      {
        workDate: "2028-03-06",
        dayType: "weekday",
        minutes: 480,
        ordinaryMinutes: 480,
        overtimeMinutes: 0,
        ordinaryPayCents: 24000,
        overtimePayCents: 0,
      },
    ]);

    // Weekday 9h at $30.00 = $240.00 + $45.00 overtime, super still $28.80.
    const weekday9 = pay("2028-03-06", "09:00", "18:00");
    assert.equal(weekday9.ordinaryMinutes, 480);
    assert.equal(weekday9.overtimeMinutes, 60);
    assert.equal(weekday9.ordinaryPayCents, 24000);
    assert.equal(weekday9.overtimePayCents, 4500);
    assert.equal(weekday9.grossCents, 28500);
    assert.equal(weekday9.superCents, 2880, "super must exclude overtime");
    assert.equal(weekday9.paygCents, 570);
    assert.equal(weekday9.netCents, 27930);

    // Saturday 8h = $300.00; Sunday 8h = $360.00; configured public holiday 8h = $600.00.
    const saturday8 = pay("2028-03-11", "09:00", "17:00");
    assert.equal(saturday8.ordinaryPayCents, 30000);
    assert.equal(saturday8.overtimePayCents, 0);
    assert.equal(saturday8.superCents, 3600);

    const sunday8 = pay("2028-03-12", "09:00", "17:00");
    assert.equal(sunday8.ordinaryPayCents, 36000);
    assert.equal(sunday8.overtimePayCents, 0);
    assert.equal(sunday8.superCents, 4320);

    const holiday8 = pay("2028-03-11", "09:00", "17:00", { publicHolidays: ["2028-03-11"] });
    assert.equal(holiday8.days[0].dayType, "public_holiday");
    assert.equal(holiday8.ordinaryPayCents, 60000);
    assert.equal(holiday8.superCents, 7200);

    const holidaySunday = pay("2028-03-12", "09:00", "17:00", { publicHolidays: ["2028-03-12"] });
    assert.equal(holidaySunday.ordinaryPayCents, 60000, "public holiday priority over Sunday");

    // Saturday 10h overtime: 8h @1.25 = $300.00 + 2h @1.5x1.25 = $112.50.
    const weekendOt = pay("2028-03-11", "09:00", "19:00");
    assert.equal(weekendOt.ordinaryMinutes, 480);
    assert.equal(weekendOt.overtimeMinutes, 120);
    assert.equal(weekendOt.ordinaryPayCents, 30000);
    assert.equal(weekendOt.overtimePayCents, 11250);
    assert.equal(weekendOt.grossCents, 41250);

    // Overnight split: Friday 2028-03-10 22:00 -> Saturday 06:00 = 120m weekday + 360m Saturday.
    const start = localToUtc("2028-03-10", "22:00");
    const end = localToUtc("2028-03-11", "06:00");
    const segments = allocateEntrySegments({ startedAt: start, endedAt: end, breakMinutes: 0 });
    assert.deepEqual(segments, [
      { workDate: "2028-03-10", dayType: "weekday", minutes: 120 },
      { workDate: "2028-03-11", dayType: "saturday", minutes: 360 },
    ]);
    const overnight = calculatePayslip({
      hourlyRateCents: 3000,
      periodStart: "2028-03-06",
      periodEnd: "2028-03-12",
      entries: [{ startedAt: start, endedAt: end, breakMinutes: 0 }],
    });
    assert.deepEqual(
      overnight.days.map((d) => [d.workDate, d.dayType, d.minutes, d.ordinaryPayCents, d.overtimePayCents]),
      [
        ["2028-03-10", "weekday", 120, 6000, 0],
        ["2028-03-11", "saturday", 360, 22500, 0],
      ],
    );
    assert.equal(overnight.ordinaryMinutes, 480);
    assert.equal(overnight.overtimeMinutes, 0);
    assert.equal(overnight.ordinaryPayCents, 28500);
    assert.equal(overnight.superCents, 3420);

    // Overnight with break deducted before allocation: 22:00 -> 06:00 less 60m = 420m.
    assert.deepEqual(
      allocateEntrySegments({ startedAt: start, endedAt: end, breakMinutes: 60 }),
      [
        { workDate: "2028-03-10", dayType: "weekday", minutes: 120 },
        { workDate: "2028-03-11", dayType: "saturday", minutes: 300 },
      ],
    );

    // Friday 22:00 -> Saturday 10:00 = 120m Friday + 600m Saturday (480 ordinary + 120 overtime).
    const longOvernight = allocateEntrySegments({
      startedAt: start,
      endedAt: localToUtc("2028-03-11", "10:00"),
      breakMinutes: 0,
    });
    assert.deepEqual(longOvernight, [
      { workDate: "2028-03-10", dayType: "weekday", minutes: 120 },
      { workDate: "2028-03-11", dayType: "saturday", minutes: 600 },
    ]);
    const longOvernightPay = calculatePayslip({
      hourlyRateCents: 3000,
      periodStart: "2028-03-06",
      periodEnd: "2028-03-12",
      entries: [{ startedAt: start, endedAt: localToUtc("2028-03-11", "10:00"), breakMinutes: 0 }],
    });
    assert.deepEqual(
      longOvernightPay.days.map((d) => [d.workDate, d.ordinaryMinutes, d.overtimeMinutes, d.ordinaryPayCents, d.overtimePayCents]),
      [
        ["2028-03-10", 120, 0, 6000, 0],
        ["2028-03-11", 480, 120, 30000, 11250],
      ],
    );
    assert.equal(longOvernightPay.ordinaryMinutes, 600);
    assert.equal(longOvernightPay.overtimeMinutes, 120);
    assert.equal(longOvernightPay.ordinaryPayCents, 36000);
    assert.equal(longOvernightPay.overtimePayCents, 11250);
    assert.equal(longOvernightPay.superCents, 4320, "super base is ordinary-time earnings only");

    // Multiple entries on the same weekday aggregate before the daily overtime threshold:
    // 4h (08:00-12:00) + 5h (13:00-18:00) = 9h -> 8h ordinary + 1h overtime.
    const multiple = calculatePayslip({
      hourlyRateCents: 3000,
      periodStart: "2028-03-06",
      periodEnd: "2028-03-12",
      entries: [
        { startedAt: localToUtc("2028-03-06", "08:00"), endedAt: localToUtc("2028-03-06", "12:00"), breakMinutes: 0 },
        { startedAt: localToUtc("2028-03-06", "13:00"), endedAt: localToUtc("2028-03-06", "18:00"), breakMinutes: 0 },
      ],
    });
    assert.equal(multiple.days.length, 1, "multiple entries on one local day aggregate into one day");
    assert.equal(multiple.days[0].minutes, 540);
    assert.equal(multiple.days[0].ordinaryMinutes, 480);
    assert.equal(multiple.days[0].overtimeMinutes, 60);
    assert.equal(multiple.ordinaryPayCents, 24000);
    assert.equal(multiple.overtimePayCents, 4500);
    assert.equal(multiple.grossCents, 28500);

    // Custom threshold and overtime multiplier settings apply: 1h threshold, 2.0x overtime.
    const custom = calculatePayslip({
      hourlyRateCents: 3000,
      periodStart: "2028-03-06",
      periodEnd: "2028-03-12",
      entries: [{ startedAt: localToUtc("2028-03-06", "09:00"), endedAt: localToUtc("2028-03-06", "11:00"), breakMinutes: 0 }],
      settings: { overtimeThresholdMinutes: 60, overtimeMultiplierBps: 20000 },
    });
    assert.equal(custom.ordinaryMinutes, 60);
    assert.equal(custom.overtimeMinutes, 60);
    assert.equal(custom.ordinaryPayCents, 3000);
    assert.equal(custom.overtimePayCents, 6000);

    console.log("GOLDEN_VECTORS_OK");
  `;
  const result = runTsxCheck(script);
  assertTsxOk(result, "payroll golden vectors");
  assert.match(result.stdout, /GOLDEN_VECTORS_OK/);
});

test("AC-25 / AC-26 domain: integer half-up rounding, period days and DST-boundary allocation are deterministic", () => {
  assert.ok(existsSync(repoPath(DOMAIN_MODULE)), `Phase 4 payroll domain module ${DOMAIN_MODULE} must exist`);
  const script = `
    import assert from "node:assert/strict";
    import { localToUtc } from "./src/lib/rostering.ts";
    import {
      roundHalfUpRatio,
      getPeriodDays,
      allocateEntrySegments,
      calculatePayslip,
    } from "./src/lib/payroll.ts";

    assert.equal(roundHalfUpRatio(1, 2), 1, "0.5 rounds half up");
    assert.equal(roundHalfUpRatio(3, 2), 2, "1.5 rounds half up");
    assert.equal(roundHalfUpRatio(5, 2), 3, "2.5 rounds half up");
    assert.equal(roundHalfUpRatio(2, 3), 1, "0.666.. rounds to 1");
    assert.equal(roundHalfUpRatio(1, 3), 0, "0.333.. rounds to 0");
    assert.equal(roundHalfUpRatio(15005, 10000), 2, "1.5005 rounds to 2");
    assert.equal(roundHalfUpRatio(0, 7), 0);

    assert.equal(getPeriodDays("2029-03-05", "2029-03-11"), 7);
    assert.equal(getPeriodDays("2029-03-05", "2029-03-05"), 1);
    assert.equal(getPeriodDays("2029-03-11", "2029-03-05"), 0);
    assert.equal(getPeriodDays("2026-04-04", "2026-04-06"), 3, "inclusive across DST end");
    assert.equal(getPeriodDays("2026-10-03", "2026-10-05"), 3, "inclusive across DST start");

    // Cent rounding: 30m at 3001 cents/hour = 1500.5 cents -> 1501 half-up.
    const halfCent = calculatePayslip({
      hourlyRateCents: 3001,
      periodStart: "2028-03-06",
      periodEnd: "2028-03-12",
      entries: [{ startedAt: localToUtc("2028-03-06", "09:00"), endedAt: localToUtc("2028-03-06", "09:30"), breakMinutes: 0 }],
    });
    assert.equal(halfCent.ordinaryMinutes, 30);
    assert.equal(halfCent.ordinaryPayCents, 1501, "ordinary pay half-up rounding");
    assert.equal(halfCent.superCents, 180, "12% of 1501 = 180.12 -> 180");

    // Overtime component rounding: 60m at 3001 cents/hour x 1.5 = 4501.5 -> 4502.
    const overtimeRounding = calculatePayslip({
      hourlyRateCents: 3001,
      periodStart: "2028-03-06",
      periodEnd: "2028-03-12",
      entries: [{ startedAt: localToUtc("2028-03-06", "09:00"), endedAt: localToUtc("2028-03-06", "18:00"), breakMinutes: 0 }],
    });
    assert.equal(overtimeRounding.ordinaryPayCents, 24008, "480m at 3001/hr = 24008 exact");
    assert.equal(overtimeRounding.overtimePayCents, 4502, "overtime half-up rounding");

    // Super rounding: custom 12.5% super on 100 cents ordinary = 12.5 -> 13.
    const superRounding = calculatePayslip({
      hourlyRateCents: 100,
      periodStart: "2028-03-06",
      periodEnd: "2028-03-12",
      entries: [{ startedAt: localToUtc("2028-03-06", "09:00"), endedAt: localToUtc("2028-03-06", "10:00"), breakMinutes: 0 }],
      settings: { superRateBps: 1250 },
    });
    assert.equal(superRounding.ordinaryPayCents, 100);
    assert.equal(superRounding.superCents, 13, "super rounded half-up");

    // DST end: 2026-04-05 clocks fall back (AEDT -> AEST); 22:00 Sat -> 06:00 Sun is 540 real minutes.
    const dstEndStart = localToUtc("2026-04-04", "22:00");
    const dstEndFinish = localToUtc("2026-04-05", "06:00");
    assert.equal((Date.parse(dstEndFinish) - Date.parse(dstEndStart)) / 60000, 540);
    assert.deepEqual(
      allocateEntrySegments({ startedAt: dstEndStart, endedAt: dstEndFinish, breakMinutes: 0 }),
      [
        { workDate: "2026-04-04", dayType: "saturday", minutes: 120 },
        { workDate: "2026-04-05", dayType: "sunday", minutes: 420 },
      ],
      "DST-end overnight must use real elapsed minutes split at local midnight",
    );

    // DST start: 2026-10-04 clocks spring forward (AEST -> AEDT); 22:00 Sat -> 06:00 Sun is 420 real minutes.
    const dstStartStart = localToUtc("2026-10-03", "22:00");
    const dstStartFinish = localToUtc("2026-10-04", "06:00");
    assert.equal((Date.parse(dstStartFinish) - Date.parse(dstStartStart)) / 60000, 420);
    assert.deepEqual(
      allocateEntrySegments({ startedAt: dstStartStart, endedAt: dstStartFinish, breakMinutes: 0 }),
      [
        { workDate: "2026-10-03", dayType: "saturday", minutes: 120 },
        { workDate: "2026-10-04", dayType: "sunday", minutes: 300 },
      ],
      "DST-start overnight must use real elapsed minutes split at local midnight",
    );
    const dstEndPay = calculatePayslip({
      hourlyRateCents: 3000,
      periodStart: "2026-04-04",
      periodEnd: "2026-04-05",
      entries: [{ startedAt: dstEndStart, endedAt: dstEndFinish, breakMinutes: 0 }],
    });
    assert.equal(dstEndPay.periodDays, 2);
    assert.equal(dstEndPay.ordinaryMinutes, 540);
    assert.equal(
      dstEndPay.ordinaryPayCents,
      39000,
      "120m Saturday @1.25 (7500) + 420m Sunday @1.5 (31500)",
    );
    console.log("ROUNDING_DST_OK");
  `;
  const result = runTsxCheck(script);
  assertTsxOk(result, "rounding/period/DST");
  assert.match(result.stdout, /ROUNDING_DST_OK/);
});

test("AC-26 domain: adjustments, super base, PAYG annualise/de-annualise, brackets, Medicare levy and net pay", () => {
  assert.ok(existsSync(repoPath(DOMAIN_MODULE)), `Phase 4 payroll domain module ${DOMAIN_MODULE} must exist`);
  const script = `
    import assert from "node:assert/strict";
    import { localToUtc } from "./src/lib/rostering.ts";
    import { calculatePaygEstimate, calculatePayslip } from "./src/lib/payroll.ts";

    // --- PAYG estimator golden vectors ---
    // Annual period (365 days) exercises every resident bracket + 2% Medicare levy.
    const annualCases = [
      { taxableGrossCents: 1820000, annualTaxCents: 0, medicareLevyCents: 36400, paygCents: 36400 },
      { taxableGrossCents: 4500000, annualTaxCents: 428800, medicareLevyCents: 90000, paygCents: 518800 },
      { taxableGrossCents: 13500000, annualTaxCents: 3128800, medicareLevyCents: 270000, paygCents: 3398800 },
      { taxableGrossCents: 19000000, annualTaxCents: 5163800, medicareLevyCents: 380000, paygCents: 5543800 },
      { taxableGrossCents: 20000000, annualTaxCents: 5613800, medicareLevyCents: 400000, paygCents: 6013800 },
    ];
    for (const item of annualCases) {
      const r = calculatePaygEstimate({ taxableGrossCents: item.taxableGrossCents, periodDays: 365 });
      assert.equal(r.annualisedTaxableCents, item.taxableGrossCents);
      assert.equal(r.annualTaxCents, item.annualTaxCents, "annual tax at " + item.taxableGrossCents);
      assert.equal(r.medicareLevyCents, item.medicareLevyCents, "medicare at " + item.taxableGrossCents);
      assert.equal(r.annualPaygCents, r.annualTaxCents + r.medicareLevyCents);
      assert.equal(r.paygCents, item.paygCents, "annual payg at " + item.taxableGrossCents);
    }

    // 7-day period: annualise x365/7, apply brackets + levy, de-annualise x7/365, round half-up.
    const week700 = calculatePaygEstimate({ taxableGrossCents: 70000, periodDays: 7 });
    assert.equal(week700.annualisedTaxableCents, 3650000);
    assert.equal(week700.annualTaxCents, 292800);
    assert.equal(week700.medicareLevyCents, 73000);
    assert.equal(week700.annualPaygCents, 365800);
    assert.equal(week700.paygCents, 7015, "70000c over 7 days -> 7015c PAYG");

    const week500 = calculatePaygEstimate({ taxableGrossCents: 50000, periodDays: 7 });
    assert.equal(week500.annualisedTaxableCents, 2607143);
    assert.equal(week500.annualTaxCents, 125943);
    assert.equal(week500.medicareLevyCents, 52143);
    assert.equal(week500.annualPaygCents, 178086);
    assert.equal(week500.paygCents, 3415);

    const fortnight3000 = calculatePaygEstimate({ taxableGrossCents: 300000, periodDays: 14 });
    assert.equal(fortnight3000.annualisedTaxableCents, 7821429);
    assert.equal(fortnight3000.annualTaxCents, 1425229);
    assert.equal(fortnight3000.medicareLevyCents, 156429);
    assert.equal(fortnight3000.paygCents, 60666);

    // Below tax-free threshold: only 2% Medicare levy applies.
    const belowThreshold = calculatePaygEstimate({ taxableGrossCents: 24000, periodDays: 7 });
    assert.equal(belowThreshold.annualTaxCents, 0);
    assert.equal(belowThreshold.medicareLevyCents, 25029);
    assert.equal(belowThreshold.paygCents, 480);

    // --- Payslip adjustments / super base / net ---
    const baseEntries = [
      { startedAt: localToUtc("2028-03-06", "09:00"), endedAt: localToUtc("2028-03-06", "18:00"), breakMinutes: 0 },
    ];
    const period = { periodStart: "2028-03-06", periodEnd: "2028-03-12" };

    const withAdjustments = calculatePayslip({
      hourlyRateCents: 3000,
      ...period,
      entries: baseEntries,
      adjustments: [
        { type: "allowance", label: "Meal allowance", amountCents: 10000 },
        { type: "allowance", label: "Travel", amountCents: 5000 },
        { type: "deduction", label: "Union fee", amountCents: 2000 },
        { type: "deduction", label: "Charity", amountCents: 1000 },
      ],
    });
    assert.equal(withAdjustments.ordinaryPayCents, 24000);
    assert.equal(withAdjustments.overtimePayCents, 4500);
    assert.equal(withAdjustments.allowancesCents, 15000);
    assert.equal(withAdjustments.deductionsCents, 3000);
    assert.equal(withAdjustments.grossCents, 43500, "allowances add to gross");
    assert.equal(withAdjustments.taxableGrossCents, 43500, "allowances are taxable");
    assert.equal(withAdjustments.superCents, 2880, "super excludes overtime (4500) and allowances (15000)");
    assert.equal(withAdjustments.paygCents, 2245, "PAYG on taxable gross including allowances");
    assert.equal(withAdjustments.netCents, 43500 - 2245 - 3000, "deductions reduce net post-tax only");

    // Deduction-only does not change taxable gross, PAYG or super.
    const deductionOnly = calculatePayslip({
      hourlyRateCents: 3000,
      ...period,
      entries: baseEntries,
      adjustments: [{ type: "deduction", label: "Salary sacrifice", amountCents: 2000 }],
    });
    assert.equal(deductionOnly.grossCents, 28500);
    assert.equal(deductionOnly.taxableGrossCents, 28500);
    assert.equal(deductionOnly.superCents, 2880);
    assert.equal(deductionOnly.paygCents, 570);
    assert.equal(deductionOnly.netCents, 28500 - 570 - 2000);

    // Allowance-only: gross/taxable increase, super base does not.
    const allowanceOnly = calculatePayslip({
      hourlyRateCents: 3000,
      ...period,
      entries: [{ startedAt: localToUtc("2028-03-06", "09:00"), endedAt: localToUtc("2028-03-06", "17:00"), breakMinutes: 0 }],
      adjustments: [{ type: "allowance", label: "Meal allowance", amountCents: 10000 }],
    });
    assert.equal(allowanceOnly.ordinaryPayCents, 24000);
    assert.equal(allowanceOnly.allowancesCents, 10000);
    assert.equal(allowanceOnly.grossCents, 34000);
    assert.equal(allowanceOnly.taxableGrossCents, 34000);
    assert.equal(allowanceOnly.superCents, 2880, "super excludes allowances");
    assert.equal(allowanceOnly.paygCents, 680);
    assert.equal(allowanceOnly.netCents, 33320);

    // Payslip PAYG matches standalone estimator for the same taxable gross/period.
    const standalone = calculatePaygEstimate({
      taxableGrossCents: allowanceOnly.taxableGrossCents,
      periodDays: 7,
    });
    assert.equal(allowanceOnly.paygCents, standalone.paygCents);
    console.log("PAYG_ADJUSTMENTS_OK");
  `;
  const result = runTsxCheck(script);
  assertTsxOk(result, "PAYG/adjustments/super");
  assert.match(result.stdout, /PAYG_ADJUSTMENTS_OK/);
});
