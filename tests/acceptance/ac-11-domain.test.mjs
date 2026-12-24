import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { repoPath, repoRoot } from "./helpers.mjs";

// AC-11 / AC-14 / AC-15 domain groundwork (P2-T1): pure Australia/Sydney time,
// DST-safe week bounds, shift timing/break validation, overlap and leave days.

const DOMAIN_MODULE = "src/lib/rostering.ts";

function runTsxCheck(code) {
  return spawnSync("npx", ["tsx", "-e", code], {
    cwd: repoRoot,
    encoding: "utf8",
    timeout: 120_000,
  });
}

test("AC-11 domain: src/lib/rostering.ts exists and exports the pinned pure helpers", () => {
  assert.ok(
    existsSync(repoPath(DOMAIN_MODULE)),
    `Phase 2 domain helpers module ${DOMAIN_MODULE} must exist`,
  );
  const required = [
    "localToUtc",
    "utcToLocal",
    "weekBounds",
    "shiftDurationMinutes",
    "validateShiftTiming",
    "intervalsOverlap",
    "leaveDaysInclusive",
  ];
  const script = `
    import * as domain from "./src/lib/rostering.ts";
    const required = ${JSON.stringify(required)};
    for (const name of required) {
      if (typeof domain[name] !== "function") {
        console.error("MISSING_EXPORT:" + name);
        process.exit(2);
      }
    }
    console.log("EXPORTS_OK");
  `;
  const result = runTsxCheck(script);
  assert.equal(
    result.status,
    0,
    `src/lib/rostering.ts must export pure helpers (${required.join(", ")}):\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
  );
  assert.match(result.stdout, /EXPORTS_OK/);
});

test("AC-11 domain: Australia/Sydney local<->UTC conversion is DST-aware across both 2026 transitions", () => {
  assert.ok(existsSync(repoPath(DOMAIN_MODULE)), `Phase 2 domain helpers module ${DOMAIN_MODULE} must exist`);
  const script = `
    import assert from "node:assert/strict";
    import { localToUtc, utcToLocal } from "./src/lib/rostering.ts";
    // DST starts Sun 2026-10-04 02:00 AEST -> 03:00 AEDT (UTC+11 after transition).
    assert.equal(localToUtc("2026-10-03", "09:00", "Australia/Sydney"), "2026-10-02T23:00:00.000Z");
    assert.equal(localToUtc("2026-10-04", "09:00", "Australia/Sydney"), "2026-10-03T22:00:00.000Z");
    // DST ends Sun 2026-04-05 03:00 AEDT -> 02:00 AEST (UTC+10 after transition).
    assert.equal(localToUtc("2026-04-04", "09:00", "Australia/Sydney"), "2026-04-03T22:00:00.000Z");
    assert.equal(localToUtc("2026-04-05", "09:00", "Australia/Sydney"), "2026-04-04T23:00:00.000Z");
    assert.deepEqual(utcToLocal("2026-10-03T22:00:00.000Z", "Australia/Sydney"), { date: "2026-10-04", time: "09:00" });
    assert.deepEqual(utcToLocal("2026-04-04T23:00:00.000Z", "Australia/Sydney"), { date: "2026-04-05", time: "09:00" });
    console.log("DST_OK");
  `;
  const result = runTsxCheck(script);
  assert.equal(
    result.status,
    0,
    `DST conversion failed:\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
  );
  assert.match(result.stdout, /DST_OK/);
});

test("AC-11 domain: week bounds, shift duration, overlap and leave-day helpers behave per contract", () => {
  assert.ok(existsSync(repoPath(DOMAIN_MODULE)), `Phase 2 domain helpers module ${DOMAIN_MODULE} must exist`);
  const script = `
    import assert from "node:assert/strict";
    import {
      weekBounds,
      shiftDurationMinutes,
      validateShiftTiming,
      intervalsOverlap,
      leaveDaysInclusive,
      localToUtc,
    } from "./src/lib/rostering.ts";

    const dstWeek = weekBounds("2026-09-30", "monday");
    assert.equal(dstWeek.startDate, "2026-09-28");
    assert.equal(dstWeek.endDate, "2026-10-04");
    assert.equal(dstWeek.days.length, 7);
    assert.equal(dstWeek.days[0], "2026-09-28");
    assert.equal(dstWeek.days[6], "2026-10-04");
    assert.equal(weekBounds("2027-03-03", "monday").startDate, "2027-03-01");

    assert.equal(shiftDurationMinutes("09:00", "17:00", 30), 450);
    assert.equal(shiftDurationMinutes("22:00", "06:00", 30), 450);

    const ok = validateShiftTiming({ date: "2026-10-04", startTime: "09:00", endTime: "17:00", breakMinutes: 30 });
    assert.equal(ok.ok, true, "valid shift timing");
    assert.equal(ok.durationMinutes, 450);
    assert.equal(ok.startAt, "2026-10-03T22:00:00.000Z");
    assert.equal(ok.endAt, "2026-10-04T06:00:00.000Z");

    const crossMidnight = validateShiftTiming({ date: "2027-03-01", startTime: "22:00", endTime: "06:00", breakMinutes: 30 });
    assert.equal(crossMidnight.ok, true, "cross-midnight shift must be valid");
    assert.equal(crossMidnight.durationMinutes, 450);

    const equal = validateShiftTiming({ date: "2027-03-01", startTime: "09:00", endTime: "09:00", breakMinutes: 0 });
    assert.equal(equal.ok, false, "equal start/end must be invalid");
    assert.ok(equal.errors.length > 0);

    const tooMuchBreak = validateShiftTiming({ date: "2027-03-01", startTime: "09:00", endTime: "17:00", breakMinutes: 480 });
    assert.equal(tooMuchBreak.ok, false, "break must be less than shift span");
    assert.ok(tooMuchBreak.errors.length > 0);

    const negativeBreak = validateShiftTiming({ date: "2027-03-01", startTime: "09:00", endTime: "17:00", breakMinutes: -1 });
    assert.equal(negativeBreak.ok, false, "negative break must be invalid");

    const a = localToUtc("2027-03-01", "09:00");
    const b = localToUtc("2027-03-01", "17:00");
    const c = localToUtc("2027-03-01", "12:00");
    const d = localToUtc("2027-03-01", "20:00");
    const e = localToUtc("2027-03-01", "17:00");
    const f = localToUtc("2027-03-01", "21:00");
    assert.equal(intervalsOverlap(a, b, c, d), true, "overlapping shifts");
    assert.equal(intervalsOverlap(a, b, e, f), false, "touching endpoints do not overlap");

    assert.equal(leaveDaysInclusive("2026-06-14", "2026-06-16"), 3);
    assert.equal(leaveDaysInclusive("2026-06-14", "2026-06-14"), 1);
    console.log("DOMAIN_OK");
  `;
  const result = runTsxCheck(script);
  assert.equal(
    result.status,
    0,
    `domain helper behaviour failed:\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
  );
  assert.match(result.stdout, /DOMAIN_OK/);
});
