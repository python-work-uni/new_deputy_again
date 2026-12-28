/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import {
  createTemporaryLocation,
  deleteLocationQuietly,
  employeeClient,
  loadDirectory,
  managerClient,
  sydneyToday,
} from "./support/phase2";
import {
  cleanupPhase3,
  clockIn,
  clockInRaw,
  clockOut,
  clockOutRaw,
  countActiveClockSessions,
  createTodayShift,
  endBreak,
  endBreakRaw,
  getBreakRows,
  getClock,
  listTimesheets,
  saveClockNotes,
  setBreakStartedAt,
  setBreakTimes,
  setClockSessionStartedAt,
  setClockSessionStartedMinutesAgo,
  snapshotPhase3,
  startBreak,
  startBreakRaw,
  utcToLocalParts,
} from "./support/phase3";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";

// AC-19 (clock in/out scheduled + unscheduled, single active session, server
// timestamps, pending linked entry, network-only writes), AC-20 (multiple
// accumulating unpaid breaks, notes, elapsed/break state, auto-close on
// clock-out, payable = span - breaks) and AC-33 validation/RBAC.

function expectIsoWithin(iso: unknown, before: Date, after: Date, label: string): void {
  const ms = Date.parse(String(iso ?? ""));
  expect(Number.isFinite(ms), `${label}: expected ISO timestamp, got ${JSON.stringify(iso)}`).toBe(true);
  expect(ms, `${label}: timestamp must be server time (not before request)`).toBeGreaterThanOrEqual(
    before.getTime() - 1500,
  );
  expect(ms, `${label}: timestamp must be server time (not after response)`).toBeLessThanOrEqual(
    after.getTime() + 1500,
  );
}

test("AC-19 / AC-20 API: scheduled & unscheduled clock lifecycles, single active session, server timestamps, accumulating breaks, auto-close and payable hours", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const snapshot = snapshotPhase3();
  const createdShiftIds: Array<number | string> = [];
  let tempLocationId: number | null = null;
  try {
    const tempLocation = await createTemporaryLocation(manager, "AC19 Temp Location");
    tempLocationId = Number(tempLocation.id);
    const owenId = dir.staffId("owen@kestrel.test");
    const tessaId = dir.staffId("tessa@kestrel.test");
    const shift = await createTodayShift(manager, dir, "owen@kestrel.test", {
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      notes: "AC19 API scheduled shift",
    });
    createdShiftIds.push(shift.id);

    // Clock context: no active session, today's published assigned shift and pickers.
    const clockBefore = await getClock(owen);
    expect(clockBefore.activeSession).toBeNull();
    expect(Number.isFinite(Date.parse(String(clockBefore.serverNow)))).toBe(true);
    expect((clockBefore.scheduledShifts as Array<any>).map((s) => Number(s.id))).toContain(
      Number(shift.id),
    );
    expect((clockBefore.locations as Array<any>).length).toBeGreaterThanOrEqual(2);
    expect(
      (clockBefore.locations as Array<any>).some((l) => Number(l.id) === Number(tempLocationId)),
      "clock context must include manager-created temporary locations",
    ).toBe(true);
    expect((clockBefore.areas as Array<any>).length).toBeGreaterThanOrEqual(4);

    // Scheduled clock-in uses server time and ignores/rejects client timestamp fields.
    const beforeIn = new Date();
    const inRes = await clockInRaw(owen, { shiftId: shift.id, notes: "AC19 scheduled start" });
    const afterIn = new Date();
    const session = expectJsonContent(inRes, 201).session as Record<string, any>;
    const sessionId = Number(session.id);
    expect(Number(session.employeeId)).toBe(owenId);
    expect(Number(session.shiftId)).toBe(Number(shift.id));
    expect(Number(session.locationId)).toBe(Number(shift.locationId));
    expect(Number(session.areaId)).toBe(Number(shift.areaId));
    expect(session.endedAt).toBeNull();
    expect(session.active).toBe(true);
    expect(session.notes).toBe("AC19 scheduled start");
    expectIsoWithin(session.startedAt, beforeIn, afterIn, "scheduled clock-in startedAt");

    // Only one active session at a time; second clock-in is 409 and creates nothing.
    expectJsonError(
      await clockInRaw(owen, {
        locationId: dir.locationId("Digipark Sydney"),
        areaId: dir.areaId("Manager/Supervisor"),
        notes: "AC19 duplicate active",
      }),
      409,
    );
    expectJsonError(await clockInRaw(owen, { shiftId: shift.id }), 409);
    expect(countActiveClockSessions(owenId)).toBe(1);

    // Break state machine: end with none active is 409; start/end/duplicate rules.
    expectJsonError(await endBreakRaw(owen), 409);
    const break1 = await startBreak(owen);
    expect(break1.session.isOnBreak).toBe(true);
    expect(break1.break.active).toBe(true);
    expect(break1.break.endedAt).toBeNull();
    expectJsonError(await startBreakRaw(owen), 409);

    const clockOnBreak = await getClock(owen);
    expect(clockOnBreak.activeSession.isOnBreak).toBe(true);
    expect(clockOnBreak.activeSession.activeBreak).toBeTruthy();

    const endedBreak1 = await endBreak(owen);
    expect(endedBreak1.session.isOnBreak).toBe(false);
    expect(endedBreak1.break.active).toBe(false);
    expect(endedBreak1.break.endedAt).toBeTruthy();
    expectJsonError(await endBreakRaw(owen), 409);

    // Deterministic timeline via DB fixture hooks: clock started 3h ago, break 1 = 10m.
    const baseMs = Date.now();
    const sessionStartMs = baseMs - 180 * 60_000;
    const sessionStartIso = new Date(sessionStartMs).toISOString();
    setClockSessionStartedAt(sessionId, sessionStartIso);
    setBreakTimes(
      break1.break.id,
      new Date(sessionStartMs + 30 * 60_000).toISOString(),
      new Date(sessionStartMs + 40 * 60_000).toISOString(),
    );

    // Break 2 via API = 15m, normalised into the timeline.
    const break2 = await startBreak(owen);
    const endedBreak2 = await endBreak(owen);
    setBreakTimes(
      break2.break.id,
      new Date(sessionStartMs + 60 * 60_000).toISOString(),
      new Date(sessionStartMs + 75 * 60_000).toISOString(),
    );
    expect(endedBreak2.break.id).toBe(break2.break.id);

    // Save notes while clocked in.
    const noted = await saveClockNotes(owen, "AC19 updated active note");
    expect(noted.notes).toBe("AC19 updated active note");

    // Break 3 left active and started 30m before clock-out; must auto-close on clock-out.
    const break3 = await startBreak(owen);
    setBreakStartedAt(break3.break.id, new Date(sessionStartMs + 150 * 60_000).toISOString());

    const beforeOut = new Date();
    const outRes = await clockOutRaw(owen, {});
    const afterOut = new Date();
    const outBody = expectJsonContent(outRes, 200);
    const endedSession = outBody.session as Record<string, any>;
    const entry = outBody.entry as Record<string, any>;

    expect(endedSession.active).toBe(false);
    expect(endedSession.endedAt).toBeTruthy();
    expectIsoWithin(endedSession.endedAt, beforeOut, afterOut, "clock-out endedAt");
    expect(endedSession.isOnBreak).toBe(false);

    // Active break auto-closed exactly at clock-out time; all three breaks retained.
    const breakRows = getBreakRows(sessionId);
    expect(breakRows.length).toBe(3);
    const lastBreak = breakRows.find((row) => Number(row.id) === Number(break3.break.id));
    expect(lastBreak, "third break row must exist").toBeTruthy();
    expect(lastBreak!.ended_at).toBeTruthy();
    expect(String(lastBreak!.ended_at)).toBe(String(endedSession.endedAt));

    // Pending linked timesheet entry with scheduled snapshot and computed payable.
    expect(entry.status).toBe("pending");
    expect(entry.source).toBe("clock");
    expect(Number(entry.employeeId)).toBe(owenId);
    expect(Number(entry.shiftId)).toBe(Number(shift.id));
    expect(Number(entry.locationId)).toBe(Number(shift.locationId));
    expect(Number(entry.areaId)).toBe(Number(shift.areaId));
    expect(entry.workDate).toBe(utcToLocalParts(sessionStartIso).date);
    expect(entry.startedAt).toBe(sessionStartIso);
    expect(entry.endedAt).toBe(endedSession.endedAt);
    expect(entry.notes).toBe("AC19 updated active note");
    expect(entry.scheduledStartAt).toBe(shift.startAt);
    expect(entry.scheduledEndAt).toBe(shift.endAt);
    expect(Number(entry.scheduledBreakMinutes)).toBe(30);
    expect(Number(entry.scheduledPayableMinutes)).toBe(450);

    const expectedBreakMinutes = breakRows.reduce(
      (sum, row) =>
        sum +
        Math.max(
          0,
          Math.floor(
            (Date.parse(String(row.ended_at)) - Date.parse(String(row.started_at))) / 60_000,
          ),
        ),
      0,
    );
    // 10m + 15m + ~30m active break auto-closed at clock-out.
    expect(expectedBreakMinutes).toBeGreaterThanOrEqual(54);
    expect(Number(entry.breakMinutes)).toBe(expectedBreakMinutes);
    const durationMinutes = Math.floor(
      (Date.parse(String(entry.endedAt)) - Date.parse(String(entry.startedAt))) / 60_000,
    );
    expect(Number(entry.payableMinutes)).toBe(durationMinutes - expectedBreakMinutes);
    expect(Number(entry.payableMinutes)).toBeGreaterThan(0);
    expect(Number(entry.payableHours)).toBeCloseTo(Number(entry.payableMinutes) / 60, 2);
    expect(Number(entry.varianceMinutes)).toBe(
      Number(entry.payableMinutes) - Number(entry.scheduledPayableMinutes),
    );
    expect(Number(entry.varianceHours)).toBeCloseTo(Number(entry.varianceMinutes) / 60, 2);
    const scheduledStartMs = Date.parse(String(shift.startAt));
    const scheduledEndMs = Date.parse(String(shift.endAt));
    const expectedLateMinutes = Math.max(
      0,
      Math.floor((Date.parse(String(entry.startedAt)) - scheduledStartMs) / 60_000),
    );
    const expectedEarlyMinutes = Math.max(
      0,
      Math.floor((scheduledEndMs - Date.parse(String(entry.endedAt))) / 60_000),
    );
    expect(Number(entry.lateMinutes)).toBe(expectedLateMinutes);
    expect(entry.isLate).toBe(expectedLateMinutes > 5);
    expect(Number(entry.earlyMinutes)).toBe(expectedEarlyMinutes);
    expect(entry.isEarly).toBe(expectedEarlyMinutes > 5);

    // Session ended: no further breaks/notes/clock-out accepted; active cleared.
    expectJsonError(await startBreakRaw(owen), 409);
    expectJsonError(await endBreakRaw(owen), 409);
    expectJsonError(
      await owen.patch("/api/clock/notes", { data: { notes: "after clock-out" } }),
      409,
    );
    expectJsonError(await clockOutRaw(owen, {}), 409);
    const clockAfter = await getClock(owen);
    expect(clockAfter.activeSession).toBeNull();

    // Unscheduled clock-in: requires location+area, no shift link, null variance/late/early.
    const tessaBefore = await getClock(tessa);
    expect(tessaBefore.activeSession).toBeNull();
    expectJsonError(await clockInRaw(tessa, {}), 400);
    expectJsonError(
      await clockInRaw(tessa, {
        locationId: dir.locationId("Digipark Sydney"),
        areaId: dir.areaId("Guest Experience"),
        startedAt: new Date().toISOString(),
      }),
      400,
    );
    expectJsonError(
      await clockInRaw(tessa, {
        locationId: 999_999,
        areaId: dir.areaId("Guest Experience"),
      }),
      400,
    );
    expectJsonError(
      await clockInRaw(tessa, {
        shiftId: shift.id,
        locationId: dir.locationId("Digipark Sydney"),
        areaId: dir.areaId("Guest Experience"),
      }),
      400,
    );
    expect(countActiveClockSessions(tessaId)).toBe(0);

    const beforeUnscheduled = new Date();
    const unscheduled = await clockIn(tessa, {
      locationId: dir.locationId("Digipark Sydney"),
      areaId: dir.areaId("Guest Experience"),
      notes: "AC19 unscheduled",
    });
    const afterUnscheduled = new Date();
    expect(unscheduled.shiftId).toBeNull();
    expect(Number(unscheduled.locationId)).toBe(dir.locationId("Digipark Sydney"));
    expect(Number(unscheduled.areaId)).toBe(dir.areaId("Guest Experience"));
    expectIsoWithin(unscheduled.startedAt, beforeUnscheduled, afterUnscheduled, "unscheduled clock-in");
    setClockSessionStartedMinutesAgo(unscheduled.id, 95);
    const unscheduledOut = await clockOut(tessa, {});
    const unscheduledEntry = unscheduledOut.entry as Record<string, any>;
    expect(unscheduledEntry.status).toBe("pending");
    expect(unscheduledEntry.shiftId).toBeNull();
    expect(unscheduledEntry.scheduledStartAt).toBeNull();
    expect(unscheduledEntry.scheduledEndAt).toBeNull();
    expect(unscheduledEntry.scheduledBreakMinutes).toBeNull();
    expect(unscheduledEntry.scheduledPayableMinutes).toBeNull();
    expect(unscheduledEntry.varianceMinutes).toBeNull();
    expect(unscheduledEntry.varianceHours).toBeNull();
    expect(unscheduledEntry.isLate).toBe(false);
    expect(unscheduledEntry.isEarly).toBe(false);
    expect(Number(unscheduledEntry.lateMinutes)).toBe(0);
    expect(Number(unscheduledEntry.earlyMinutes)).toBe(0);
    expect(unscheduledEntry.notes).toBe("AC19 unscheduled");
    expect(Number(unscheduledEntry.payableMinutes)).toBeGreaterThanOrEqual(94);
    expect(Number(unscheduledEntry.payableMinutes)).toBeLessThanOrEqual(96);
  } finally {
    await cleanupPhase3(snapshot, { shiftIds: createdShiftIds, manager });
    await deleteLocationQuietly(manager, tempLocationId);
  }
});

test("AC-19 / AC-20 / AC-35 / AC-40 UI mobile: Home clock card scheduled auto clock-in, note-free break state, clock-out and offline write failure", async ({
  page,
  context,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const owenId = dir.staffId("owen@kestrel.test");
  const snapshot = snapshotPhase3();
  const createdShiftIds: Array<number | string> = [];
  try {
    const shift = await createTodayShift(manager, dir, "owen@kestrel.test", {
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      notes: "AC19 UI mobile shift",
    });
    createdShiftIds.push(shift.id);

    await page.context().clearCookies();
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await expectNoHorizontalOverflow(page, "mobile home clock card");

    const card = page.locator('[data-testid="clock-card"]');
    await expect(card).toBeVisible();
    await expect(card.locator('[data-testid="clock-now"]')).toBeVisible();

    // AC-40: scheduled mode auto-binds the earliest shift with no radios,
    // Today's shift select or clock-notes UI.
    const scheduledLine = card.locator('[data-testid="clock-scheduled-shift"]');
    await expect(scheduledLine).toBeVisible();
    await expect(scheduledLine).toHaveText("Manager/Supervisor, 9:00 am \u2013 5:00 pm");
    await expect(card.getByRole("radio")).toHaveCount(0);
    await expect(card.getByLabel(/^today's shift$/i)).toHaveCount(0);
    await expect(card.getByRole("button", { name: /^start unscheduled shift$/i })).toHaveCount(0);
    await expect(card.getByLabel(/^clock notes$/i)).toHaveCount(0);
    await expect(card.getByRole("button", { name: /^save notes$/i })).toHaveCount(0);

    const clockInButton = card.getByRole("button", { name: /^clock in$/i });
    await expect(clockInButton).toBeVisible();
    const clockInBox = await clockInButton.boundingBox();
    expect(clockInBox, "Clock in button must render").toBeTruthy();
    expect(clockInBox!.height, "mobile Clock in touch target must be >= 40px").toBeGreaterThanOrEqual(40);
    await clockInButton.click();

    const active = card.locator('[data-testid="active-clock"]');
    await expect(active).toBeVisible();
    await expect(active).toHaveAttribute("data-on-break", "false");
    await expect(active.locator('[data-testid="clock-elapsed"]')).toBeVisible();
    await expect(active.locator('[data-testid="clock-break-state"]')).toHaveText(/^working$/i);
    await expect(active.getByLabel(/^clock notes$/i)).toHaveCount(0);
    await expect(active.getByRole("button", { name: /^save notes$/i })).toHaveCount(0);
    await expect(card.locator("textarea")).toHaveCount(0);
    await expect(card.getByRole("button", { name: /^clock in$/i })).toHaveCount(0);

    const activeClock = await getClock(owen);
    const sessionId = Number(activeClock.activeSession.id);
    expect(Number(activeClock.activeSession.shiftId)).toBe(Number(shift.id));
    expect(activeClock.activeSession.notes).toBe("");

    // Start/end break updates break state and controls.
    const startBreakButton = active.getByRole("button", { name: /^start break$/i });
    await expect(startBreakButton).toBeVisible();
    const startBreakBox = await startBreakButton.boundingBox();
    expect(startBreakBox!.height, "mobile Start break touch target must be >= 40px").toBeGreaterThanOrEqual(40);
    await startBreakButton.click();
    await expect(active).toHaveAttribute("data-on-break", "true");
    await expect(active.locator('[data-testid="clock-break-state"]')).toHaveText(/^on break$/i);
    const endBreakButton = active.getByRole("button", { name: /^end break$/i });
    await expect(endBreakButton).toBeVisible();
    await endBreakButton.click();
    await expect(active).toHaveAttribute("data-on-break", "false");
    await expect(active.locator('[data-testid="clock-break-state"]')).toHaveText(/^working$/i);

    // Backdate the active session to 2h ago via fixture hook; reload shows
    // elapsed, and the active card stays note-free.
    setClockSessionStartedMinutesAgo(sessionId, 120);
    await page.reload();
    const activeAfterReload = page.locator('[data-testid="active-clock"]');
    await expect(activeAfterReload).toBeVisible();
    await expect(activeAfterReload.locator('[data-testid="clock-elapsed"]')).toHaveText(/^2h 0[0-1]m$/);
    await expect(activeAfterReload.getByLabel(/^clock notes$/i)).toHaveCount(0);
    await expect(activeAfterReload.getByRole("button", { name: /^save notes$/i })).toHaveCount(0);

    const clockOutButton = activeAfterReload.getByRole("button", { name: /^clock out$/i });
    const clockOutBox = await clockOutButton.boundingBox();
    expect(clockOutBox!.height, "mobile Clock out touch target must be >= 40px").toBeGreaterThanOrEqual(40);
    await clockOutButton.click();
    await expect(page.locator('[data-testid="active-clock"]')).toHaveCount(0);
    await expect(card.getByRole("button", { name: /^clock in$/i })).toBeVisible();
    await expect(card.locator('[data-testid="clock-scheduled-shift"]')).toBeVisible();

    // Pending linked entry created with payable hours = actual - breaks and no
    // UI-entered notes (backend notes API coverage stays in the API test).
    const list = await listTimesheets(owen);
    const entry = (list.entries as Array<any>).find(
      (item) => Number(item.id) > snapshot.entryId && Number(item.shiftId) === Number(shift.id),
    );
    expect(entry, "clock-out must create a pending timesheet entry for the scheduled shift").toBeTruthy();
    expect(entry.status).toBe("pending");
    expect(Number(entry.shiftId)).toBe(Number(shift.id));
    expect(entry.notes).toBe("");
    expect(Number(entry.payableMinutes)).toBeGreaterThanOrEqual(118);
    expect(Number(entry.payableMinutes)).toBeLessThanOrEqual(121);
    expect(Number(entry.varianceMinutes)).toBe(
      Number(entry.payableMinutes) - Number(entry.scheduledPayableMinutes),
    );

    // Offline scheduled clock-in fails cleanly with an alert, no active state
    // and no queued write.
    await context.setOffline(true);
    await card.getByRole("button", { name: /^clock in$/i }).click();
    const error = card.locator('[data-testid="clock-error"]');
    await expect(error).toBeVisible();
    await expect(error).toHaveAttribute("role", "alert");
    await expect(error).toContainText(/online|network|offline/i);
    await expect(page.locator('[data-testid="active-clock"]')).toHaveCount(0);
    await context.setOffline(false);

    // No queued write replays after reconnect + reload.
    await page.reload();
    await expect(page.locator('[data-testid="active-clock"]')).toHaveCount(0);
    expect(countActiveClockSessions(owenId)).toBe(0);
  } finally {
    await context.setOffline(false).catch(() => undefined);
    await cleanupPhase3(snapshot, { shiftIds: createdShiftIds, manager });
  }
});

test("AC-19 / AC-20 / AC-40 UI desktop: Home clock card unscheduled reveal, note-free clock-in/out at 1280px with no overflow", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const tessa = await employeeClient("tessa@kestrel.test");
  const tessaId = dir.staffId("tessa@kestrel.test");
  const snapshot = snapshotPhase3();
  try {
    await page.context().clearCookies();
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "tessa@kestrel.test", SEED_PASSWORD);
    await expectNoHorizontalOverflow(page, "desktop home clock card");

    const card = page.locator('[data-testid="clock-card"]');
    await expect(card).toBeVisible();
    await expect(card.locator('[data-testid="clock-now"]')).toBeVisible();
    await expect(card.getByText(/^No scheduled shifts$/)).toBeVisible();
    await expect(card.getByRole("radio")).toHaveCount(0);
    await expect(card.getByLabel(/^today's shift$/i)).toHaveCount(0);
    await expect(card.getByLabel(/^clock notes$/i)).toHaveCount(0);
    await expect(card.getByRole("button", { name: /^save notes$/i })).toHaveCount(0);

    const revealButton = card.getByRole("button", { name: /^start unscheduled shift$/i });
    await expect(revealButton).toBeVisible();
    await expect(card.getByLabel(/^clock location$/i)).toBeHidden();
    await expect(card.getByLabel(/^clock area$/i)).toBeHidden();
    await expect(card.getByRole("button", { name: /^clock in$/i })).toBeHidden();
    await revealButton.click();
    await expect(card.getByLabel(/^clock location$/i)).toBeVisible();
    await expect(card.getByLabel(/^clock area$/i)).toBeVisible();
    await expect(card.getByRole("button", { name: /^clock in$/i })).toBeVisible();
    await card.getByLabel(/^clock location$/i).selectOption({ label: "Digipark Sydney" });
    await card.getByLabel(/^clock area$/i).selectOption({ label: "Guest Experience" });
    await card.getByRole("button", { name: /^clock in$/i }).click();

    const active = card.locator('[data-testid="active-clock"]');
    await expect(active).toBeVisible();
    await expect(active.getByLabel(/^clock notes$/i)).toHaveCount(0);
    await expect(active.getByRole("button", { name: /^save notes$/i })).toHaveCount(0);
    const activeClock = await getClock(tessa);
    const sessionId = Number(activeClock.activeSession.id);
    expect(activeClock.activeSession.shiftId).toBeNull();
    expect(activeClock.activeSession.notes).toBe("");
    setClockSessionStartedMinutesAgo(sessionId, 45);
    await page.reload();
    await expect(active).toBeVisible();
    await expect(active.locator('[data-testid="clock-elapsed"]')).toHaveText(/^0h 4[4-6]m$/);
    await expect(active.getByLabel(/^clock notes$/i)).toHaveCount(0);
    await active.getByRole("button", { name: /^clock out$/i }).click();
    await expect(page.locator('[data-testid="active-clock"]')).toHaveCount(0);

    const list = await listTimesheets(tessa);
    const entry = (list.entries as Array<any>).find(
      (item) => Number(item.id) > snapshot.entryId && item.source === "clock",
    );
    expect(entry).toBeTruthy();
    expect(entry.shiftId).toBeNull();
    expect(entry.notes).toBe("");
    expect(entry.status).toBe("pending");
    expect(Number(entry.payableMinutes)).toBeGreaterThanOrEqual(44);
    expect(Number(entry.payableMinutes)).toBeLessThanOrEqual(46);
    expect(entry.varianceMinutes).toBeNull();
    expect(countActiveClockSessions(tessaId)).toBe(0);
  } finally {
    await cleanupPhase3(snapshot, { manager });
  }
});

test("AC-19 / AC-33 API: clock-in shift validation, own-session isolation and manager clock support without partial writes", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const snapshot = snapshotPhase3();
  const createdShiftIds: Array<number | string> = [];
  try {
    const owenId = dir.staffId("owen@kestrel.test");
    const today = sydneyToday();
    const tomorrow = new Date(Date.parse(`${today}T00:00:00.000Z`) + 86_400_000)
      .toISOString()
      .slice(0, 10);
    const publishedToday = await createTodayShift(manager, dir, "owen@kestrel.test", {
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      notes: "AC19 validation published today",
    });
    createdShiftIds.push(publishedToday.id);
    const draftToday = await createTodayShift(manager, dir, "owen@kestrel.test", {
      startTime: "18:00",
      endTime: "19:00",
      breakMinutes: 0,
      notes: "AC19 validation draft today",
      status: "draft",
    });
    createdShiftIds.push(draftToday.id);
    const foreignToday = await createTodayShift(manager, dir, "tessa@kestrel.test", {
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      notes: "AC19 validation foreign today",
    });
    createdShiftIds.push(foreignToday.id);
    const future = await createTodayShift(manager, dir, "owen@kestrel.test", {
      date: tomorrow,
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      notes: "AC19 validation future",
    });
    createdShiftIds.push(future.id);

    // Context lists only today's published assigned shifts for the caller.
    const clock = await getClock(owen);
    const scheduledIds = (clock.scheduledShifts as Array<any>).map((s) => Number(s.id));
    expect(scheduledIds).toContain(Number(publishedToday.id));
    expect(scheduledIds).not.toContain(Number(draftToday.id));
    expect(scheduledIds).not.toContain(Number(foreignToday.id));
    expect(scheduledIds).not.toContain(Number(future.id));

    // Invalid scheduled clock-ins reject with no session created.
    expectJsonError(await clockInRaw(owen, { shiftId: draftToday.id }), 404);
    expectJsonError(await clockInRaw(owen, { shiftId: 999_998 }), 404);
    expectJsonError(await clockInRaw(owen, { shiftId: foreignToday.id }), 403);
    expectJsonError(await clockInRaw(owen, { shiftId: future.id }), 400);
    expect(countActiveClockSessions(owenId)).toBe(0);
    expectJsonError(await clockOutRaw(owen, {}), 409);

    // Manager/employee session isolation: Owen active, manager sees no active session.
    const owenSession = await clockIn(owen, { shiftId: publishedToday.id });
    const managerClock = await getClock(manager);
    expect(managerClock.activeSession).toBeNull();

    // Unknown fields/type validation on notes does not corrupt the active session.
    expectJsonError(
      await owen.patch("/api/clock/notes", { data: { notes: "ok", extra: true } }),
      400,
    );
    expectJsonError(await owen.patch("/api/clock/notes", { data: { notes: 42 } }), 400);
    expectJsonError(
      await owen.patch("/api/clock/notes", { data: { notes: "x".repeat(1001) } }),
      400,
    );
    const afterInvalidNotes = await getClock(owen);
    expect(afterInvalidNotes.activeSession.id).toBe(owenSession.id);
    expect(afterInvalidNotes.activeSession.notes).toBe("");

    // Manager Maya has a staff profile and may clock her own unscheduled session.
    const managerSession = await clockIn(manager, {
      locationId: dir.locationId("Digipark Sydney"),
      areaId: dir.areaId("Manager/Supervisor"),
      notes: "AC19 manager clock",
    });
    expect(Number(managerSession.employeeId)).toBe(dir.staffId("maya@kestrel.test"));
    setClockSessionStartedMinutesAgo(managerSession.id, 30);
    const managerOut = await clockOut(manager, {});
    expect(managerOut.entry.status).toBe("pending");
    expect(Number(managerOut.entry.employeeId)).toBe(dir.staffId("maya@kestrel.test"));
    expect(Number(managerOut.entry.payableMinutes)).toBeGreaterThanOrEqual(29);
  } finally {
    await cleanupPhase3(snapshot, { shiftIds: createdShiftIds, manager });
  }
});
