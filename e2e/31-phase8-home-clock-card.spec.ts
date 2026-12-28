/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Locator, type Page } from "@playwright/test";
import { employeeClient, loadDirectory, managerClient } from "./support/phase2";
import {
  cleanupPhase3,
  countActiveClockSessions,
  createTodayShift,
  getClock,
  listTimesheets,
  saveClockNotes,
  setClockSessionStartedMinutesAgo,
  snapshotPhase3,
} from "./support/phase3";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";

// AC-40 / AC-41 / AC-43 (Phase 8 RYA-62, Phase 9 RYA-66): Home clock card.
// Employee Home (mobile 390x844 + desktop 1280x800) shows only the earliest
// published assigned shift today as `{areaName}, {start} – {end}` and clocks
// into it note-free; with no shift today it shows `No scheduled shifts` above
// `Start unscheduled shift`, which reveals the location/area form. All
// clock-notes UI is removed from the employee card while the backend notes API
// stays intact. Manager Home keeps the legacy mode radios, shift select and
// note controls on desktop (AC-41), while manager mobile adopts the same
// simplified note-free Deputy card as employees (AC-43, superseding AC-41's
// earlier manager-mobile clause).

const EN_DASH = "\u2013";

interface ViewportCase {
  width: number;
  height: number;
  label: string;
}

const MOBILE: ViewportCase = { width: 390, height: 844, label: "mobile 390x844" };
const DESKTOP: ViewportCase = { width: 1280, height: 800, label: "desktop 1280x800" };

async function expectMobileTouchTarget(
  viewport: ViewportCase,
  locator: Locator,
  label: string,
): Promise<void> {
  await expect(locator, `${label} must be visible`).toBeVisible();
  if (viewport.width <= 767) {
    const box = await locator.boundingBox();
    expect(box, `${label} must render`).not.toBeNull();
    expect(box!.height, `${label} mobile touch target must be >= 40px`).toBeGreaterThanOrEqual(40);
  }
}

async function expectNoModeToggleOrPicker(card: Locator, label: string): Promise<void> {
  await expect(card.getByRole("radio"), `${label}: no mode radios`).toHaveCount(0);
  await expect(card.getByLabel(/^today's shift$/i), `${label}: no Today's shift select`).toHaveCount(0);
  await expect(card.locator("#clock-shift"), `${label}: no legacy shift select id`).toHaveCount(0);
  await expect(card.getByText(/starting in/i), `${label}: no Starting in text`).toHaveCount(0);
  await expect(card.getByRole("button", { name: /^start shift$/i }), `${label}: no Start shift button`).toHaveCount(0);
  await expect(
    card.getByRole("button", { name: /menu|more|options/i }),
    `${label}: no chevron/ellipsis menu button`,
  ).toHaveCount(0);
  await expect(card.locator("[aria-haspopup]"), `${label}: no popup menu trigger`).toHaveCount(0);
  await expect(card, `${label}: no ellipsis or chevron glyphs`).not.toContainText(/[…⋮›]/);
}

async function expectNoClockNotesUi(card: Locator, label: string): Promise<void> {
  await expect(card.getByLabel(/^clock notes$/i), `${label}: no Clock notes field`).toHaveCount(0);
  await expect(card.getByText(/clock notes/i), `${label}: no Clock notes label`).toHaveCount(0);
  await expect(card.locator("textarea"), `${label}: no notes textarea`).toHaveCount(0);
  await expect(card.getByRole("button", { name: /^save notes$/i }), `${label}: no Save notes button`).toHaveCount(0);
}

async function expectScheduledCard(card: Locator, expectedLine: string, label: string): Promise<void> {
  const scheduledLine = card.locator('[data-testid="clock-scheduled-shift"]');
  await expect(scheduledLine, `${label}: scheduled shift line must be visible`).toBeVisible();
  await expect(scheduledLine, `${label}: scheduled shift line must match the earliest shift`).toHaveText(
    expectedLine,
  );
  await expect(card.locator('[data-testid="clock-scheduled-shift"]'), `${label}: exactly one scheduled line`).toHaveCount(1);
  await expect(card.getByRole("button", { name: /^start unscheduled shift$/i }), `${label}: no unscheduled CTA`).toHaveCount(0);
  await expect(card.getByRole("combobox"), `${label}: no selects in scheduled state`).toHaveCount(0);
}

async function runScheduledScenario(
  page: Page,
  viewport: ViewportCase,
  options: { email: string; earlierArea: string; laterArea: string; patchNotes: string | null },
): Promise<void> {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const employee = await employeeClient(options.email);
  const employeeId = dir.staffId(options.email);
  const snapshot = snapshotPhase3();
  const createdShiftIds: Array<number | string> = [];
  try {
    // Create the later shift first, then the earlier shift, so selection is
    // proven by earliest startTime rather than creation order.
    const later = await createTodayShift(manager, dir, options.email, {
      startTime: "16:00",
      endTime: "19:00",
      breakMinutes: 0,
      locationId: dir.locationId("Kestrel Pavilion"),
      areaId: dir.areaId(options.laterArea),
      notes: "Phase 8 later shift",
      status: "published",
    });
    createdShiftIds.push(later.id);
    const earlier = await createTodayShift(manager, dir, options.email, {
      startTime: "11:00",
      endTime: "15:00",
      breakMinutes: 0,
      locationId: dir.locationId("Kestrel Pavilion"),
      areaId: dir.areaId(options.earlierArea),
      notes: "Phase 8 earliest shift",
      status: "published",
    });
    createdShiftIds.push(earlier.id);

    const clockBefore = await getClock(employee);
    expect(clockBefore.activeSession, "test employee must start with no active session").toBeNull();

    await page.context().clearCookies();
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await signIn(page, options.email, SEED_PASSWORD);
    await expectNoHorizontalOverflow(page, `${viewport.label} employee scheduled home`);

    const card = page.locator('[data-testid="clock-card"]');
    await expect(card).toBeVisible();
    await expect(card.locator('[data-testid="clock-now"]')).toBeVisible();

    const expectedLine = `${options.earlierArea}, 11:00 am ${EN_DASH} 3:00 pm`;
    await expectScheduledCard(card, expectedLine, viewport.label);
    await expect(
      card.getByText(options.laterArea, { exact: true }),
      `${viewport.label}: only the earliest shift area is shown`,
    ).toHaveCount(0);
    await expectNoModeToggleOrPicker(card, `${viewport.label} scheduled`);
    await expectNoClockNotesUi(card, `${viewport.label} scheduled`);

    const clockInButton = card.getByRole("button", { name: /^clock in$/i });
    await expectMobileTouchTarget(viewport, clockInButton, "Clock in");

    const [clockInRequest] = await Promise.all([
      page.waitForRequest(
        (request) => request.url().includes("/api/clock-in") && request.method() === "POST",
      ),
      clockInButton.click(),
    ]);
    const clockInBody = clockInRequest.postDataJSON() as Record<string, unknown>;
    expect(
      Number(clockInBody.shiftId),
      "scheduled Clock in must automatically target the earliest shift",
    ).toBe(Number(earlier.id));
    expect(
      Object.prototype.hasOwnProperty.call(clockInBody, "notes"),
      "employee scheduled Clock in must omit any notes payload",
    ).toBe(false);

    const active = card.locator('[data-testid="active-clock"]');
    await expect(active).toBeVisible();
    await expect(active).toHaveAttribute("data-on-break", "false");
    await expect(active.locator('[data-testid="clock-elapsed"]')).toHaveText(/^\d+h \d{2}m$/);
    await expect(active.locator('[data-testid="clock-break-state"]')).toHaveText(/^working$/i);
    await expect(active.locator('[data-testid="clock-break-total"]')).toContainText(/^Break: \d+ min$/);
    await expect(active.getByRole("button", { name: /^clock out$/i })).toBeVisible();
    await expect(active.getByRole("button", { name: /^start break$/i })).toBeVisible();
    await expect(card.getByRole("button", { name: /^clock in$/i })).toHaveCount(0);
    await expectNoModeToggleOrPicker(card, `${viewport.label} active`);
    await expectNoClockNotesUi(card, `${viewport.label} active`);
    await expectNoHorizontalOverflow(page, `${viewport.label} employee active home`);

    const activeClock = await getClock(employee);
    expect(activeClock.activeSession, "clock in must create an active session").toBeTruthy();
    const sessionId = Number(activeClock.activeSession.id);
    expect(Number(activeClock.activeSession.shiftId)).toBe(Number(earlier.id));
    expect(activeClock.activeSession.notes).toBe("");

    // Break start/end remain available and note-free in the active card.
    const startBreakButton = active.getByRole("button", { name: /^start break$/i });
    await expectMobileTouchTarget(viewport, startBreakButton, "Start break");
    await startBreakButton.click();
    await expect(active).toHaveAttribute("data-on-break", "true");
    await expect(active.locator('[data-testid="clock-break-state"]')).toHaveText(/^on break$/i);
    const endBreakButton = active.getByRole("button", { name: /^end break$/i });
    await expectMobileTouchTarget(viewport, endBreakButton, "End break");
    await endBreakButton.click();
    await expect(active).toHaveAttribute("data-on-break", "false");
    await expect(active.locator('[data-testid="clock-break-state"]')).toHaveText(/^working$/i);

    // Backend notes API remains independent of the removed employee notes UI.
    if (options.patchNotes !== null) {
      const patched = await saveClockNotes(employee, options.patchNotes);
      expect(patched.notes).toBe(options.patchNotes);
      expect((await getClock(employee)).activeSession.notes).toBe(options.patchNotes);
    }

    setClockSessionStartedMinutesAgo(sessionId, 120);
    await page.reload();
    const activeAfterReload = page.locator('[data-testid="active-clock"]');
    await expect(activeAfterReload).toBeVisible();
    await expect(activeAfterReload.locator('[data-testid="clock-elapsed"]')).toHaveText(/^2h 0[0-1]m$/);
    await expect(activeAfterReload.locator('[data-testid="clock-break-state"]')).toHaveText(/^working$/i);
    await expect(activeAfterReload.locator('[data-testid="clock-break-total"]')).toBeVisible();
    const cardAfterReload = page.locator('[data-testid="clock-card"]');
    await expectNoModeToggleOrPicker(cardAfterReload, `${viewport.label} active reload`);
    await expectNoClockNotesUi(cardAfterReload, `${viewport.label} active reload`);

    const clockOutButton = activeAfterReload.getByRole("button", { name: /^clock out$/i });
    await expectMobileTouchTarget(viewport, clockOutButton, "Clock out");
    const [clockOutRequest] = await Promise.all([
      page.waitForRequest(
        (request) => request.url().includes("/api/clock-out") && request.method() === "POST",
      ),
      clockOutButton.click(),
    ]);
    const clockOutBody = clockOutRequest.postDataJSON() as Record<string, unknown> | null;
    expect(
      clockOutBody && Object.prototype.hasOwnProperty.call(clockOutBody, "notes"),
      "employee UI clock-out must not send a notes override",
    ).toBeFalsy();
    await expect(page.locator('[data-testid="active-clock"]')).toHaveCount(0);
    const cardAfterClockOut = page.locator('[data-testid="clock-card"]');
    await expectScheduledCard(cardAfterClockOut, expectedLine, `${viewport.label} after clock-out`);
    await expectNoModeToggleOrPicker(cardAfterClockOut, `${viewport.label} after clock-out`);
    await expectNoClockNotesUi(cardAfterClockOut, `${viewport.label} after clock-out`);
    await expectNoHorizontalOverflow(page, `${viewport.label} employee after clock-out`);

    const list = await listTimesheets(employee);
    const entry = (list.entries as Array<any>).find(
      (item) => Number(item.id) > snapshot.entryId && Number(item.shiftId) === Number(earlier.id),
    );
    expect(entry, "clock-out must create a pending entry linked to the earliest shift").toBeTruthy();
    expect(entry.status).toBe("pending");
    expect(entry.source).toBe("clock");
    expect(Number(entry.shiftId)).toBe(Number(earlier.id));
    expect(entry.notes).toBe(options.patchNotes ?? "");
    expect(Number(entry.payableMinutes)).toBeGreaterThanOrEqual(119);
    expect(Number(entry.payableMinutes)).toBeLessThanOrEqual(122);
    expect(countActiveClockSessions(employeeId)).toBe(0);
  } finally {
    await cleanupPhase3(snapshot, { shiftIds: createdShiftIds, manager });
  }
}

async function runNoShiftScenario(
  page: Page,
  viewport: ViewportCase,
  options: { email: string; areaName: string },
): Promise<void> {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const employee = await employeeClient(options.email);
  const employeeId = dir.staffId(options.email);
  const snapshot = snapshotPhase3();
  try {
    const clockBefore = await getClock(employee);
    expect(clockBefore.activeSession, "test employee must start with no active session").toBeNull();
    expect(
      clockBefore.scheduledShifts,
      `${options.email} must have no published assigned shift today`,
    ).toEqual([]);

    await page.context().clearCookies();
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await signIn(page, options.email, SEED_PASSWORD);
    await expectNoHorizontalOverflow(page, `${viewport.label} employee no-shift home`);

    const card = page.locator('[data-testid="clock-card"]');
    await expect(card).toBeVisible();
    await expect(card.locator('[data-testid="clock-now"]')).toBeVisible();
    await expectNoModeToggleOrPicker(card, `${viewport.label} no-shift`);
    await expectNoClockNotesUi(card, `${viewport.label} no-shift`);

    const noShifts = card.getByText(/^No scheduled shifts$/);
    await expect(noShifts, `${viewport.label}: No scheduled shifts must be visible`).toBeVisible();
    const cta = card.getByRole("button", { name: /^start unscheduled shift$/i });
    await expect(cta, `${viewport.label}: Start unscheduled shift must be visible`).toBeVisible();
    await expect(cta, `${viewport.label}: Start unscheduled shift must be enabled`).toBeEnabled();
    await expectMobileTouchTarget(viewport, cta, "Start unscheduled shift");

    const noShiftsBox = await noShifts.boundingBox();
    const ctaBox = await cta.boundingBox();
    expect(noShiftsBox, "No scheduled shifts must render").not.toBeNull();
    expect(ctaBox, "Start unscheduled shift must render").not.toBeNull();
    expect(
      noShiftsBox!.y + noShiftsBox!.height,
      `${viewport.label}: No scheduled shifts must render above Start unscheduled shift`,
    ).toBeLessThanOrEqual(ctaBox!.y + 1);

    const locationSelect = card.getByLabel(/^clock location$/i);
    const areaSelect = card.getByLabel(/^clock area$/i);
    const clockInButton = card.getByRole("button", { name: /^clock in$/i });
    await expect(locationSelect, `${viewport.label}: Clock location hidden before reveal`).toBeHidden();
    await expect(areaSelect, `${viewport.label}: Clock area hidden before reveal`).toBeHidden();
    await expect(clockInButton, `${viewport.label}: Clock in hidden before reveal`).toBeHidden();

    await cta.click();
    await expect(locationSelect, `${viewport.label}: Clock location reveals on CTA`).toBeVisible();
    await expect(areaSelect, `${viewport.label}: Clock area reveals on CTA`).toBeVisible();
    await expect(clockInButton, `${viewport.label}: Clock in reveals on CTA`).toBeVisible();
    await expectNoModeToggleOrPicker(card, `${viewport.label} unscheduled revealed`);
    await expectNoClockNotesUi(card, `${viewport.label} unscheduled revealed`);
    await expectNoHorizontalOverflow(page, `${viewport.label} employee unscheduled revealed`);

    // Clocking in requires both selections: either the button is disabled or
    // clicking without selections creates no session and shows an error.
    if (await clockInButton.isEnabled()) {
      await clockInButton.click();
      await expect(card.locator('[data-testid="active-clock"]')).toHaveCount(0);
      expect(countActiveClockSessions(employeeId)).toBe(0);
    } else {
      await expect(clockInButton).toBeDisabled();
    }

    await locationSelect.selectOption({ label: "Kestrel Pavilion" });
    await areaSelect.selectOption({ label: options.areaName });
    await expectMobileTouchTarget(viewport, clockInButton, "Clock in (unscheduled)");

    const [clockInRequest] = await Promise.all([
      page.waitForRequest(
        (request) => request.url().includes("/api/clock-in") && request.method() === "POST",
      ),
      clockInButton.click(),
    ]);
    const clockInBody = clockInRequest.postDataJSON() as Record<string, unknown>;
    expect(Number(clockInBody.locationId)).toBe(dir.locationId("Kestrel Pavilion"));
    expect(Number(clockInBody.areaId)).toBe(dir.areaId(options.areaName));
    expect(clockInBody, "unscheduled Clock in must not send shiftId").not.toHaveProperty("shiftId");
    expect(clockInBody, "employee unscheduled Clock in must omit any notes payload").not.toHaveProperty(
      "notes",
    );

    const active = card.locator('[data-testid="active-clock"]');
    await expect(active).toBeVisible();
    await expect(active).toHaveAttribute("data-on-break", "false");
    await expect(active.locator('[data-testid="clock-elapsed"]')).toHaveText(/^\d+h \d{2}m$/);
    await expect(active.locator('[data-testid="clock-break-state"]')).toHaveText(/^working$/i);
    await expect(active.locator('[data-testid="clock-break-total"]')).toContainText(/^Break: \d+ min$/);
    await expect(active.getByRole("button", { name: /^clock out$/i })).toBeVisible();
    await expect(active.getByRole("button", { name: /^start break$/i })).toBeVisible();
    await expect(card.getByRole("button", { name: /^clock in$/i })).toHaveCount(0);
    await expectNoModeToggleOrPicker(card, `${viewport.label} unscheduled active`);
    await expectNoClockNotesUi(card, `${viewport.label} unscheduled active`);
    await expectNoHorizontalOverflow(page, `${viewport.label} employee unscheduled active`);

    const activeClock = await getClock(employee);
    expect(activeClock.activeSession, "unscheduled clock in must create an active session").toBeTruthy();
    const sessionId = Number(activeClock.activeSession.id);
    expect(activeClock.activeSession.shiftId).toBeNull();
    expect(activeClock.activeSession.notes).toBe("");
    expect(Number(activeClock.activeSession.locationId)).toBe(dir.locationId("Kestrel Pavilion"));
    expect(Number(activeClock.activeSession.areaId)).toBe(dir.areaId(options.areaName));

    setClockSessionStartedMinutesAgo(sessionId, 30);
    const clockOutButton = active.getByRole("button", { name: /^clock out$/i });
    await expectMobileTouchTarget(viewport, clockOutButton, "Clock out (unscheduled)");
    const [clockOutRequest] = await Promise.all([
      page.waitForRequest(
        (request) => request.url().includes("/api/clock-out") && request.method() === "POST",
      ),
      clockOutButton.click(),
    ]);
    const clockOutBody = clockOutRequest.postDataJSON() as Record<string, unknown> | null;
    expect(
      clockOutBody && Object.prototype.hasOwnProperty.call(clockOutBody, "notes"),
      "employee UI clock-out must not send a notes override",
    ).toBeFalsy();
    await expect(page.locator('[data-testid="active-clock"]')).toHaveCount(0);
    const cardAfter = page.locator('[data-testid="clock-card"]');
    await expect(cardAfter.getByText(/^No scheduled shifts$/)).toBeVisible();
    await expect(cardAfter.getByRole("button", { name: /^start unscheduled shift$/i })).toBeVisible();
    await expectNoClockNotesUi(cardAfter, `${viewport.label} after unscheduled clock-out`);

    const list = await listTimesheets(employee);
    const entry = (list.entries as Array<any>).find(
      (item) => Number(item.id) > snapshot.entryId && item.source === "clock",
    );
    expect(entry, "unscheduled clock-out must create a pending entry").toBeTruthy();
    expect(entry.status).toBe("pending");
    expect(entry.shiftId).toBeNull();
    expect(entry.notes).toBe("");
    expect(entry.scheduledStartAt).toBeNull();
    expect(entry.varianceMinutes).toBeNull();
    expect(Number(entry.payableMinutes)).toBeGreaterThanOrEqual(29);
    expect(Number(entry.payableMinutes)).toBeLessThanOrEqual(31);
    expect(countActiveClockSessions(employeeId)).toBe(0);
  } finally {
    await cleanupPhase3(snapshot, { manager });
  }
}

async function runManagerLegacyScenario(page: Page, viewport: ViewportCase): Promise<void> {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const snapshot = snapshotPhase3();
  try {
    const clockBefore = await getClock(manager);
    expect(clockBefore.activeSession, "manager must start with no active session").toBeNull();

    await page.context().clearCookies();
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await expect(page.locator('[data-testid="manager-dashboard"]')).toBeVisible();
    await expectNoHorizontalOverflow(page, `${viewport.label} manager home`);

    const card = page.locator('[data-testid="clock-card"]');
    await expect(card).toBeVisible();
    const scheduledRadio = card.getByRole("radio", { name: /^scheduled shift$/i });
    const unscheduledRadio = card.getByRole("radio", { name: /^unscheduled shift$/i });
    await expect(scheduledRadio).toBeVisible();
    await expect(unscheduledRadio).toBeVisible();
    await expect(scheduledRadio).toBeChecked();
    await expect(card.getByLabel(/^today's shift$/i)).toBeVisible();
    await expect(card.getByLabel(/^clock notes$/i)).toBeVisible();
    await expect(card.getByRole("button", { name: /^clock in$/i })).toBeVisible();

    await unscheduledRadio.check();
    await expect(card.getByLabel(/^clock location$/i)).toBeVisible();
    await expect(card.getByLabel(/^clock area$/i)).toBeVisible();
    await card.getByLabel(/^clock location$/i).selectOption({ label: "Kestrel Pavilion" });
    await card.getByLabel(/^clock area$/i).selectOption({ label: "Manager/Supervisor" });
    await card.getByLabel(/^clock notes$/i).fill("Manager pre-clock-in note");
    await expectNoHorizontalOverflow(page, `${viewport.label} manager unscheduled form`);

    await card.getByRole("button", { name: /^clock in$/i }).click();
    const active = card.locator('[data-testid="active-clock"]');
    await expect(active).toBeVisible();
    await expect(active.locator('[data-testid="clock-elapsed"]')).toBeVisible();
    await expect(active.locator('[data-testid="clock-break-state"]')).toBeVisible();
    await expect(active.locator('[data-testid="clock-break-total"]')).toBeVisible();
    await expect(active.getByLabel(/^clock notes$/i)).toHaveValue("Manager pre-clock-in note");
    const saveNotes = active.getByRole("button", { name: /^save notes$/i });
    await expect(saveNotes).toBeVisible();
    await active.getByLabel(/^clock notes$/i).fill("Manager active note");
    await saveNotes.click();
    await expect
      .poll(async () => (await getClock(manager)).activeSession?.notes)
      .toBe("Manager active note");
    const activeClock = await getClock(manager);
    expect(activeClock.activeSession.notes).toBe("Manager active note");
    const sessionId = Number(activeClock.activeSession.id);
    await expectNoHorizontalOverflow(page, `${viewport.label} manager active home`);

    setClockSessionStartedMinutesAgo(sessionId, 15);
    await page.reload();
    const activeAfterReload = page.locator('[data-testid="active-clock"]');
    await expect(activeAfterReload).toBeVisible();
    await expect(activeAfterReload.getByLabel(/^clock notes$/i)).toHaveValue("Manager active note");
    await expect(activeAfterReload.getByRole("button", { name: /^save notes$/i })).toBeVisible();
    await activeAfterReload.getByRole("button", { name: /^clock out$/i }).click();
    await expect(page.locator('[data-testid="active-clock"]')).toHaveCount(0);

    const list = await listTimesheets(manager);
    const entry = (list.entries as Array<any>).find(
      (item) => Number(item.id) > snapshot.entryId && item.source === "clock",
    );
    expect(entry, "manager clock-out must create a pending entry").toBeTruthy();
    expect(entry.status).toBe("pending");
    expect(entry.notes).toBe("Manager active note");
    expect(dir.staffId("maya@kestrel.test")).toBeGreaterThan(0);
  } finally {
    await cleanupPhase3(snapshot, { manager });
  }
}

const SCHEDULED_CASES = [
  {
    viewport: MOBILE,
    email: "owen@kestrel.test",
    earlierArea: "Guest Experience",
    laterArea: "Manager/Supervisor",
    patchNotes: "Phase 8 backend notes API survives UI clock-out",
  },
  {
    viewport: DESKTOP,
    email: "tessa@kestrel.test",
    earlierArea: "Guest Experience",
    laterArea: "Manager/Supervisor",
    patchNotes: null,
  },
] as const;

for (const scenario of SCHEDULED_CASES) {
  test(`AC-40 / AC-41 employee Home scheduled multiple shifts — ${scenario.viewport.label}`, async ({
    page,
  }) => {
    await runScheduledScenario(page, scenario.viewport, {
      email: scenario.email,
      earlierArea: scenario.earlierArea,
      laterArea: scenario.laterArea,
      patchNotes: scenario.patchNotes,
    });
  });
}

const NO_SHIFT_CASES = [
  {
    viewport: MOBILE,
    email: "liam@kestrel.test",
    areaName: "Guest Experience",
  },
  {
    viewport: DESKTOP,
    email: "sora@kestrel.test",
    areaName: "Manager/Supervisor",
  },
] as const;

for (const scenario of NO_SHIFT_CASES) {
  test(`AC-40 / AC-41 employee Home no scheduled shifts reveals unscheduled form — ${scenario.viewport.label}`, async ({
    page,
  }) => {
    await runNoShiftScenario(page, scenario.viewport, {
      email: scenario.email,
      areaName: scenario.areaName,
    });
  });
}

for (const viewport of [DESKTOP] as const) {
  test(`AC-41 manager Home legacy clock card unchanged — ${viewport.label}`, async ({ page }) => {
    await runManagerLegacyScenario(page, viewport);
  });
}

test(`AC-43 manager Home simplified note-free clock card — ${MOBILE.label}`, async ({ page }) => {
  await runScheduledScenario(page, MOBILE, {
    email: "maya@kestrel.test",
    earlierArea: "Manager/Supervisor",
    laterArea: "Guest Experience",
    patchNotes: null,
  });
});
