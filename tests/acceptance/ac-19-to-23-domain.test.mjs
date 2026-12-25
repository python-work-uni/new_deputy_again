import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { repoPath, repoRoot } from "./helpers.mjs";

// AC-19..AC-23 domain groundwork (P3-T1): pure timesheet helpers in
// src/lib/timesheets.ts — validation, payable/variance/late/early metrics,
// break accumulation/clock metrics, status transitions and week grouping.
// Timezone-sensitive examples use Australia/Sydney (DST-aware).

const DOMAIN_MODULE = "src/lib/timesheets.ts";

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

test("AC-19..AC-23 domain: src/lib/timesheets.ts exists and exports the pinned pure helpers", () => {
  assert.ok(
    existsSync(repoPath(DOMAIN_MODULE)),
    `Phase 3 domain helpers module ${DOMAIN_MODULE} must exist`,
  );
  const required = [
    "validateTimesheetInput",
    "computeTimesheetMetrics",
    "sumBreakMinutes",
    "computeClockMetrics",
    "canTransitionTimesheetStatus",
    "groupEntriesByWeek",
  ];
  const script = `
    import * as domain from "./src/lib/timesheets.ts";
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
  assertTsxOk(result, "src/lib/timesheets.ts exports");
  assert.match(result.stdout, /EXPORTS_OK/);
});

test("AC-19 / AC-20 / AC-21 domain: timesheet input validation computes duration/payable/workDate and rejects invalid ranges", () => {
  assert.ok(existsSync(repoPath(DOMAIN_MODULE)), `Phase 3 domain helpers module ${DOMAIN_MODULE} must exist`);
  const script = `
    import assert from "node:assert/strict";
    import { validateTimesheetInput } from "./src/lib/timesheets.ts";

    // 2026-03-02 is AEDT (UTC+11): 09:00 local = 2026-03-01T22:00:00.000Z.
    const valid = validateTimesheetInput({
      startedAt: "2026-03-01T22:00:00.000Z",
      endedAt: "2026-03-02T06:00:00.000Z",
      breakMinutes: 30,
    });
    assert.equal(valid.ok, true, "valid 8h shift with 30m break");
    assert.deepEqual(valid.errors, []);
    assert.equal(valid.durationMinutes, 480);
    assert.equal(valid.payableMinutes, 450);
    assert.equal(valid.breakMinutes, 30);
    assert.equal(valid.workDate, "2026-03-02");

    // Default break 0, notes allowed; cross-midnight 22:00 -> 06:00 valid.
    const overnight = validateTimesheetInput({
      startedAt: "2026-03-02T11:00:00.000Z",
      endedAt: "2026-03-02T19:00:00.000Z",
      notes: "Overnight close",
    });
    assert.equal(overnight.ok, true, "cross-midnight entry must validate");
    assert.equal(overnight.durationMinutes, 480);
    assert.equal(overnight.payableMinutes, 480);
    assert.equal(overnight.breakMinutes, 0);
    assert.equal(overnight.workDate, "2026-03-02");

    // Local date derives from the business timezone (Sydney), not UTC date.
    const lateUtc = validateTimesheetInput({
      startedAt: "2026-03-02T23:30:00.000Z",
      endedAt: "2026-03-02T23:50:00.000Z",
    });
    assert.equal(lateUtc.ok, true);
    assert.equal(lateUtc.workDate, "2026-03-03");

    // Exact 24h span is valid only when payable > 0 (break < duration).
    const maxSpan = validateTimesheetInput({
      startedAt: "2026-03-01T22:00:00.000Z",
      endedAt: "2026-03-02T22:00:00.000Z",
      breakMinutes: 60,
    });
    assert.equal(maxSpan.ok, true, "exactly 24h span is allowed");
    assert.equal(maxSpan.durationMinutes, 1440);
    assert.equal(maxSpan.payableMinutes, 1380);

    const invalidCases = [
      ["equal timestamps", { startedAt: "2026-03-01T22:00:00.000Z", endedAt: "2026-03-01T22:00:00.000Z" }],
      ["reversed timestamps", { startedAt: "2026-03-02T06:00:00.000Z", endedAt: "2026-03-01T22:00:00.000Z" }],
      ["negative break", { startedAt: "2026-03-01T22:00:00.000Z", endedAt: "2026-03-02T06:00:00.000Z", breakMinutes: -1 }],
      ["non-integer break", { startedAt: "2026-03-01T22:00:00.000Z", endedAt: "2026-03-02T06:00:00.000Z", breakMinutes: 12.5 }],
      ["break equal to span", { startedAt: "2026-03-01T22:00:00.000Z", endedAt: "2026-03-02T06:00:00.000Z", breakMinutes: 480 }],
      ["break greater than span", { startedAt: "2026-03-01T22:00:00.000Z", endedAt: "2026-03-02T06:00:00.000Z", breakMinutes: 500 }],
      ["span over 24h", { startedAt: "2026-03-01T22:00:00.000Z", endedAt: "2026-03-02T22:01:00.000Z" }],
      ["invalid startedAt", { startedAt: "not-a-date", endedAt: "2026-03-02T06:00:00.000Z" }],
      ["sub-minute span", { startedAt: "2026-03-01T22:00:00.000Z", endedAt: "2026-03-01T22:00:30.000Z" }],
      ["notes too long", { startedAt: "2026-03-01T22:00:00.000Z", endedAt: "2026-03-02T06:00:00.000Z", notes: "x".repeat(1001) }],
      ["notes not a string", { startedAt: "2026-03-01T22:00:00.000Z", endedAt: "2026-03-02T06:00:00.000Z", notes: 42 }],
    ];
    for (const [label, input] of invalidCases) {
      const result = validateTimesheetInput(input);
      assert.equal(result.ok, false, label + " must be invalid");
      assert.ok(Array.isArray(result.errors) && result.errors.length > 0, label + " must include error messages");
      for (const message of result.errors) {
        assert.equal(typeof message, "string");
        assert.ok(message.trim().length > 0);
      }
    }
    console.log("VALIDATION_OK");
  `;
  const result = runTsxCheck(script);
  assertTsxOk(result, "timesheet input validation");
  assert.match(result.stdout, /VALIDATION_OK/);
});

test("AC-21 domain: metrics compute payable, variance, and late/early indicators with a 5-minute grace threshold", () => {
  assert.ok(existsSync(repoPath(DOMAIN_MODULE)), `Phase 3 domain helpers module ${DOMAIN_MODULE} must exist`);
  const script = `
    import assert from "node:assert/strict";
    import { computeTimesheetMetrics } from "./src/lib/timesheets.ts";

    // All times on 2026-03-02 local Sydney (AEDT UTC+11):
    // 07:50=2026-03-01T20:50Z, 08:00=21:00Z, 08:05=21:05Z, 08:06=21:06Z,
    // 15:54=2026-03-02T04:54Z, 15:55=04:55Z, 16:00=05:00Z, 17:00=06:00Z, 17:30=06:30Z.
    const scheduled = {
      scheduledStartAt: "2026-03-01T21:00:00.000Z",
      scheduledEndAt: "2026-03-02T05:00:00.000Z",
      scheduledBreakMinutes: 30,
    };

    const onTime = computeTimesheetMetrics({
      startedAt: "2026-03-01T22:00:00.000Z",
      endedAt: "2026-03-02T06:00:00.000Z",
      breakMinutes: 30,
      ...scheduled,
    });
    assert.equal(onTime.workDate, "2026-03-02");
    assert.equal(onTime.durationMinutes, 480);
    assert.equal(onTime.payableMinutes, 450);
    assert.equal(onTime.scheduledPayableMinutes, 450);
    assert.equal(onTime.varianceMinutes, 0);
    assert.equal(onTime.varianceHours, 0);
    assert.equal(onTime.lateMinutes, 60);
    assert.equal(onTime.isLate, true, "60 minutes after scheduled start is late");
    assert.equal(onTime.earlyMinutes, 0);
    assert.equal(onTime.isEarly, false);

    const early = computeTimesheetMetrics({
      startedAt: "2026-03-01T20:50:00.000Z",
      endedAt: "2026-03-02T04:50:00.000Z",
      breakMinutes: 30,
      ...scheduled,
    });
    assert.equal(early.payableMinutes, 450);
    assert.equal(early.varianceMinutes, 0);
    assert.equal(early.lateMinutes, 0);
    assert.equal(early.isLate, false);
    assert.equal(early.earlyMinutes, 10);
    assert.equal(early.isEarly, true, "10 minutes before scheduled end is early");

    // 5-minute grace: exactly 5 minutes is not flagged, 6 minutes is.
    const fiveLate = computeTimesheetMetrics({
      startedAt: "2026-03-01T21:05:00.000Z",
      endedAt: "2026-03-02T05:00:00.000Z",
      breakMinutes: 30,
      ...scheduled,
    });
    assert.equal(fiveLate.lateMinutes, 5);
    assert.equal(fiveLate.isLate, false);

    const sixLate = computeTimesheetMetrics({
      startedAt: "2026-03-01T21:06:00.000Z",
      endedAt: "2026-03-02T05:00:00.000Z",
      breakMinutes: 30,
      ...scheduled,
    });
    assert.equal(sixLate.lateMinutes, 6);
    assert.equal(sixLate.isLate, true);

    const fiveEarly = computeTimesheetMetrics({
      startedAt: "2026-03-01T21:00:00.000Z",
      endedAt: "2026-03-02T04:55:00.000Z",
      breakMinutes: 30,
      ...scheduled,
    });
    assert.equal(fiveEarly.earlyMinutes, 5);
    assert.equal(fiveEarly.isEarly, false);

    const sixEarly = computeTimesheetMetrics({
      startedAt: "2026-03-01T21:00:00.000Z",
      endedAt: "2026-03-02T04:54:00.000Z",
      breakMinutes: 30,
      ...scheduled,
    });
    assert.equal(sixEarly.earlyMinutes, 6);
    assert.equal(sixEarly.isEarly, true);

    // Positive variance vs scheduled payable.
    const longer = computeTimesheetMetrics({
      startedAt: "2026-03-01T22:00:00.000Z",
      endedAt: "2026-03-02T06:30:00.000Z",
      breakMinutes: 30,
      ...scheduled,
    });
    assert.equal(longer.payableMinutes, 480);
    assert.equal(longer.varianceMinutes, 30);
    assert.equal(longer.varianceHours, 0.5);

    // Unscheduled entries expose no scheduled/variance/late/early values.
    const unscheduled = computeTimesheetMetrics({
      startedAt: "2026-03-01T22:00:00.000Z",
      endedAt: "2026-03-02T06:00:00.000Z",
      breakMinutes: 30,
    });
    assert.equal(unscheduled.payableMinutes, 450);
    assert.equal(unscheduled.scheduledPayableMinutes, null);
    assert.equal(unscheduled.varianceMinutes, null);
    assert.equal(unscheduled.varianceHours, null);
    assert.equal(unscheduled.lateMinutes, 0);
    assert.equal(unscheduled.earlyMinutes, 0);
    assert.equal(unscheduled.isLate, false);
    assert.equal(unscheduled.isEarly, false);

    // Scheduled break defaults to 0 when the snapshot omits it.
    const noScheduledBreak = computeTimesheetMetrics({
      startedAt: "2026-03-01T22:00:00.000Z",
      endedAt: "2026-03-02T06:00:00.000Z",
      breakMinutes: 0,
      scheduledStartAt: "2026-03-01T21:00:00.000Z",
      scheduledEndAt: "2026-03-02T05:00:00.000Z",
    });
    assert.equal(noScheduledBreak.scheduledPayableMinutes, 480);
    assert.equal(noScheduledBreak.varianceMinutes, 0);
    console.log("METRICS_OK");
  `;
  const result = runTsxCheck(script);
  assertTsxOk(result, "timesheet metrics");
  assert.match(result.stdout, /METRICS_OK/);
});

test("AC-20 domain: break accumulation and clock metrics expose elapsed time, break state and payable minutes", () => {
  assert.ok(existsSync(repoPath(DOMAIN_MODULE)), `Phase 3 domain helpers module ${DOMAIN_MODULE} must exist`);
  const script = `
    import assert from "node:assert/strict";
    import { sumBreakMinutes, computeClockMetrics } from "./src/lib/timesheets.ts";

    // asOf = 2026-03-02T06:00:00.000Z (17:00 Sydney).
    const asOf = "2026-03-02T06:00:00.000Z";
    const breaks = [
      { id: 1, startedAt: "2026-03-02T02:00:00.000Z", endedAt: "2026-03-02T02:10:00.000Z" }, // 10m
      { id: 2, startedAt: "2026-03-02T03:00:00.000Z", endedAt: "2026-03-02T03:15:00.000Z" }, // 15m
      { id: 3, startedAt: "2026-03-02T05:45:00.000Z", endedAt: null }, // active, 15m at asOf
    ];
    assert.equal(sumBreakMinutes(breaks, { asOf }), 40, "closed and active breaks accumulate");
    assert.equal(sumBreakMinutes(breaks.slice(0, 2)), 25, "ended breaks sum without asOf");

    // Negative/invalid break intervals clamp to zero minutes.
    const negative = [
      { startedAt: "2026-03-02T02:10:00.000Z", endedAt: "2026-03-02T02:00:00.000Z" },
      { startedAt: "2026-03-02T05:45:00.000Z", endedAt: null },
    ];
    assert.equal(sumBreakMinutes(negative, { asOf }), 15, "negative break contributes 0; active break counts to asOf");

    const active = computeClockMetrics({
      startedAt: "2026-03-02T04:00:00.000Z", // 2h before asOf
      breaks,
      asOf,
    });
    assert.equal(active.elapsedMinutes, 120);
    assert.equal(active.breakMinutes, 40);
    assert.equal(active.payableMinutes, 80);
    assert.equal(active.isOnBreak, true);
    assert.equal(active.activeBreakId, 3);

    // Ended session uses endedAt as the reference and closed breaks only.
    const ended = computeClockMetrics({
      startedAt: "2026-03-02T04:00:00.000Z",
      endedAt: asOf,
      breaks: [
        ...breaks.slice(0, 2),
        { id: 3, startedAt: "2026-03-02T05:45:00.000Z", endedAt: asOf },
      ],
    });
    assert.equal(ended.elapsedMinutes, 120);
    assert.equal(ended.breakMinutes, 40);
    assert.equal(ended.payableMinutes, 80);
    assert.equal(ended.isOnBreak, false);
    assert.equal(ended.activeBreakId, null);

    // Payable never goes negative while a long break is active.
    const overBreak = computeClockMetrics({
      startedAt: asOf,
      breaks: [{ id: 9, startedAt: "2026-03-02T04:00:00.000Z", endedAt: null }],
      asOf,
    });
    assert.equal(overBreak.payableMinutes, 0);
    console.log("CLOCK_METRICS_OK");
  `;
  const result = runTsxCheck(script);
  assertTsxOk(result, "break/clock metrics");
  assert.match(result.stdout, /CLOCK_METRICS_OK/);
});

test("AC-22 / AC-23 domain: status transition guards and week grouping behave per contract", () => {
  assert.ok(existsSync(repoPath(DOMAIN_MODULE)), `Phase 3 domain helpers module ${DOMAIN_MODULE} must exist`);
  const script = `
    import assert from "node:assert/strict";
    import { canTransitionTimesheetStatus, groupEntriesByWeek } from "./src/lib/timesheets.ts";

    // Edit allowed only on pending/rejected, preserving status.
    assert.deepEqual(
      (({ ok, to }) => ({ ok, to }))(canTransitionTimesheetStatus("pending", "edit")),
      { ok: true, to: "pending" },
    );
    assert.deepEqual(
      (({ ok, to }) => ({ ok, to }))(canTransitionTimesheetStatus("rejected", "edit")),
      { ok: true, to: "rejected" },
    );
    const approvedEdit = canTransitionTimesheetStatus("approved", "edit");
    assert.equal(approvedEdit.ok, false);
    assert.ok(approvedEdit.error && approvedEdit.error.length > 0);

    // approve/reject only from pending.
    for (const action of ["approve", "reject"]) {
      const result = canTransitionTimesheetStatus("pending", action);
      assert.equal(result.ok, true);
      assert.equal(result.to, action === "approve" ? "approved" : "rejected");
      for (const from of ["approved", "rejected"]) {
        const blocked = canTransitionTimesheetStatus(from, action);
        assert.equal(blocked.ok, false, from + " -> " + action + " must be blocked");
        assert.ok(blocked.error && blocked.error.length > 0);
      }
    }

    // resubmit only from rejected -> pending.
    const resubmit = canTransitionTimesheetStatus("rejected", "resubmit");
    assert.equal(resubmit.ok, true);
    assert.equal(resubmit.to, "pending");
    for (const from of ["pending", "approved"]) {
      assert.equal(canTransitionTimesheetStatus(from, "resubmit").ok, false);
    }

    // reopen only from approved and only when not in a finalised pay run.
    for (const opts of [{ payRunId: null }, {}, undefined]) {
      const reopened = canTransitionTimesheetStatus("approved", "reopen", opts);
      assert.equal(reopened.ok, true, "unlocked approved entry must reopen");
      assert.equal(reopened.to, "pending");
    }
    for (const from of ["pending", "rejected"]) {
      assert.equal(canTransitionTimesheetStatus(from, "reopen", { payRunId: null }).ok, false);
    }
    const locked = canTransitionTimesheetStatus("approved", "reopen", { payRunId: 12 });
    assert.equal(locked.ok, false, "approved entry in a finalised pay run cannot reopen");
    assert.match(String(locked.error ?? ""), /pay run|locked|finalis/i);

    for (const [from, action] of [
      ["pending", "bogus"],
      ["pending", "unknown"],
      ["", "approve"],
    ]) {
      const bad = canTransitionTimesheetStatus(from, action);
      assert.equal(bad.ok, false);
      assert.ok(bad.error && bad.error.length > 0);
    }

    // Week grouping: Monday-Sunday local weeks, newest week first, totals sum all statuses.
    const entries = [
      { id: 3, workDate: "2028-03-12", startedAt: "2028-03-11T22:00:00.000Z", payableMinutes: 120, status: "rejected" },
      { id: 1, workDate: "2028-03-06", startedAt: "2028-03-05T22:00:00.000Z", payableMinutes: 450, status: "pending" },
      { id: 4, workDate: "2028-03-15", startedAt: "2028-03-14T22:00:00.000Z", payableMinutes: 60, status: "approved" },
      { id: 2, workDate: "2028-03-08", startedAt: "2028-03-07T22:00:00.000Z", payableMinutes: 240, status: "approved" },
    ];
    const groups = groupEntriesByWeek(entries);
    assert.equal(groups.length, 2, "entries must group into two local weeks");
    assert.equal(groups[0].weekStart, "2028-03-13", "newest week first");
    assert.equal(groups[0].weekEnd, "2028-03-19");
    assert.equal(groups[0].totalPayableMinutes, 60);
    assert.equal(groups[0].totalPayableHours, 1);
    assert.deepEqual(groups[0].entryIds, [4]);

    assert.equal(groups[1].weekStart, "2028-03-06");
    assert.equal(groups[1].weekEnd, "2028-03-12");
    assert.equal(groups[1].totalPayableMinutes, 810);
    assert.equal(groups[1].totalPayableHours, 13.5);
    assert.deepEqual(groups[1].entryIds, [1, 2, 3], "Sunday 03-12 belongs to the week starting Monday 03-06; entries sorted by startedAt");
    assert.deepEqual(
      groups[1].entries.map((entry) => entry.id),
      [1, 2, 3],
    );
    console.log("TRANSITIONS_AND_GROUPS_OK");
  `;
  const result = runTsxCheck(script);
  assertTsxOk(result, "status transitions and week grouping");
  assert.match(result.stdout, /TRANSITIONS_AND_GROUPS_OK/);
});
