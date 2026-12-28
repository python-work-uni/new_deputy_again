/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import { employeeClient, loadDirectory, managerClient } from "./support/phase2";
import {
  approveTimesheetRaw,
  bulkApproveRaw,
  cleanupPhase3,
  clockIn,
  clockOut,
  clockOutRaw,
  createManualEntryFor,
  createManualEntryRaw,
  endBreakRaw,
  getClock,
  getTimesheetEntry,
  listTimesheets,
  manualEntryPayload,
  rejectTimesheet,
  rejectTimesheetRaw,
  reopenTimesheetRaw,
  setClockSessionStartedMinutesAgo,
  snapshotPhase3,
} from "./support/phase3";
import { newClient } from "./support/http";
import { expectJsonContent, expectJsonError, expectRedirectToLogin } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";

// AC-3 / AC-33 / AC-35 cross-cutting Phase 3 authorization, unauthenticated
// behavior, own-resource isolation and responsive/accessible /home clock card
// + /timesheets pages for both roles at desktop and mobile viewports.

test("AC-3 / AC-33: Phase 3 pages and APIs require authentication (redirect/401 JSON)", async () => {
  const anon = newClient();
  for (const route of ["/timesheets", "/home"]) {
    expectRedirectToLogin(await anon.get(route));
  }
  const endpoints: Array<[string, string, unknown?]> = [
    ["GET", "/api/clock"],
    ["POST", "/api/clock-in", {}],
    ["POST", "/api/clock-out", {}],
    ["POST", "/api/clock/breaks/start", {}],
    ["POST", "/api/clock/breaks/end", {}],
    ["PATCH", "/api/clock/notes", { notes: "anonymous" }],
    ["GET", "/api/timesheets"],
    ["POST", "/api/timesheets", {}],
    ["GET", "/api/timesheets/1"],
    ["PATCH", "/api/timesheets/1", { notes: "anonymous" }],
    ["POST", "/api/timesheets/1/approve", {}],
    ["POST", "/api/timesheets/1/reject", { reason: "anonymous" }],
    ["POST", "/api/timesheets/1/resubmit", {}],
    ["POST", "/api/timesheets/1/reopen", {}],
    ["POST", "/api/timesheets/bulk-approve", { ids: [1] }],
  ];
  for (const [method, path, data] of endpoints) {
    expectJsonError(await anon.request(method, path, { data }), 401);
  }
  // Seeded sessions still authenticate against the new endpoints.
  const manager = await managerClient();
  expectJsonContent(await manager.get("/api/clock"), 200);
  expectJsonContent(await manager.get("/api/timesheets"), 200);
  const owen = await employeeClient("owen@kestrel.test");
  expectJsonContent(await owen.get("/api/clock"), 200);
  expectJsonContent(await owen.get("/api/timesheets"), 200);
});

test("AC-3 / AC-19..AC-23 / AC-33: own-resource and role guards block cross-user access and manager-only mutations without data changes", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const snapshot = snapshotPhase3();
  try {
    const owenId = dir.staffId("owen@kestrel.test");
    const tessaId = dir.staffId("tessa@kestrel.test");
    const managerId = dir.staffId("maya@kestrel.test");

    const owenEntry = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-07-03",
      "09:00",
      "17:00",
      { breakMinutes: 30, notes: "AC3 owen entry" },
    );
    const tessaEntry = await createManualEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2028-07-03",
      "10:00",
      "14:00",
      { breakMinutes: 0, notes: "AC3 tessa entry" },
    );
    await rejectTimesheet(manager, tessaEntry.id, "Cross-user rejected");

    // Employee list sees own only; manager list sees both.
    const owenList = await listTimesheets(owen);
    const owenListIds = (owenList.entries as Array<any>).map((entry) => Number(entry.id));
    expect(owenListIds).toContain(Number(owenEntry.id));
    expect(owenListIds).not.toContain(Number(tessaEntry.id));
    const managerList = await listTimesheets(manager);
    const managerListIds = (managerList.entries as Array<any>).map((entry) => Number(entry.id));
    expect(managerListIds).toEqual(
      expect.arrayContaining([Number(owenEntry.id), Number(tessaEntry.id)]),
    );

    // Cross-user detail/edit/resubmit denied with no data changes.
    expectJsonError(await owen.get(`/api/timesheets/${tessaEntry.id}`), 403);
    expectJsonError(await tessa.get(`/api/timesheets/${owenEntry.id}`), 403);
    expectJsonError(await owen.patch(`/api/timesheets/${tessaEntry.id}`, { data: { notes: "hacked" } }), 403);
    expectJsonError(await owen.post(`/api/timesheets/${tessaEntry.id}/resubmit`, { data: {} }), 403);
    const tessaStillRejected = await getTimesheetEntry(manager, tessaEntry.id);
    expect(tessaStillRejected.status).toBe("rejected");
    expect(tessaStillRejected.notes).toBe("AC3 tessa entry");
    expectJsonError(
      await owen.patch(`/api/timesheets/${owenEntry.id}`, {
        data: { startedAt: owenEntry.endedAt, endedAt: owenEntry.startedAt },
      }),
      400,
    );
    expect((await getTimesheetEntry(manager, owenEntry.id)).notes).toBe("AC3 owen entry");

    // Manager-only mutations are forbidden to employees even on own entries.
    expectJsonError(
      await createManualEntryRaw(
        owen,
        manualEntryPayload(dir, "owen@kestrel.test", "2028-07-04", "09:00", "11:00"),
      ),
      403,
    );
    expectJsonError(await approveTimesheetRaw(owen, owenEntry.id), 403);
    expectJsonError(await rejectTimesheetRaw(owen, owenEntry.id, "employee reject"), 403);
    expectJsonError(await reopenTimesheetRaw(owen, owenEntry.id), 403);
    expectJsonError(await bulkApproveRaw(owen, [owenEntry.id]), 403);
    expectJsonError(await approveTimesheetRaw(tessa, tessaEntry.id), 403);
    expect((await getTimesheetEntry(manager, owenEntry.id)).status).toBe("pending");
    expect((await getTimesheetEntry(manager, tessaEntry.id)).status).toBe("rejected");

    // Clock sessions/branches are own-only: owen active is invisible to manager/tessa,
    // and tessa ending a break cannot affect owen's session.
    const session = await clockIn(owen, {
      locationId: dir.locationId("Kestrel Pavilion"),
      areaId: dir.areaId("Manager/Supervisor"),
      notes: "AC3 owen active clock",
    });
    expect((await getClock(owen)).activeSession.id).toBe(session.id);
    expect((await getClock(manager)).activeSession).toBeNull();
    expect((await getClock(tessa)).activeSession).toBeNull();
    expectJsonError(await endBreakRaw(tessa), 409);
    expect((await getClock(owen)).activeSession.id).toBe(session.id);

    // Unknown employee id filter is rejected.
    expectJsonError(await owen.get("/api/timesheets?employeeId=999999"), 403);
    // Owen's own unscheduled clock obeys the contract: an immediate/sub-minute
    // clock-out rejects 400 with no entry and the session still active; after
    // backdating via the fixture hook, clock-out succeeds as a pending entry.
    const beforeOutCount = ((await listTimesheets(owen)).entries as Array<any>).length;
    const immediateOutError = expectJsonError(await clockOutRaw(owen, {}), 400);
    expect(immediateOutError.length).toBeGreaterThan(0);
    const stillActive = await getClock(owen);
    expect(stillActive.activeSession?.id).toBe(session.id);
    expect(stillActive.activeSession?.active).toBe(true);
    expect(stillActive.activeSession?.endedAt).toBeNull();
    expect(((await listTimesheets(owen)).entries as Array<any>).length).toBe(beforeOutCount);

    setClockSessionStartedMinutesAgo(session.id, 30);
    const out = await clockOut(owen, {});
    expect(out.entry.status).toBe("pending");
    expect(Number(out.entry.employeeId)).toBe(owenId);
    expect(Number(out.entry.payableMinutes)).toBeGreaterThanOrEqual(29);
    expect(Number(out.entry.payableMinutes)).toBeLessThanOrEqual(31);

    // Manager remains able to read all and manage entries.
    expect((await getTimesheetEntry(manager, tessaEntry.id)).status).toBe("rejected");
    expect(Number(await createManualEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2028-07-05",
      "09:00",
      "10:00",
      { notes: "AC3 manager manual" },
    ).then((entry) => entry.id))).toBeGreaterThan(0);
    expect(managerId).toBeGreaterThan(0);
    expect(tessaId).toBeGreaterThan(0);
  } finally {
    await cleanupPhase3(snapshot, { manager });
  }
});

test("AC-35 / AC-3: /home clock card and /timesheets load with accessible controls for both roles at 1280px and 390px without overflow", async ({
  page,
}) => {
  for (const [email, role] of [
    ["maya@kestrel.test", "manager"],
    ["owen@kestrel.test", "employee"],
  ] as const) {
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 390, height: 844 },
    ]) {
      await page.context().clearCookies();
      await page.setViewportSize(viewport);
      await signIn(page, email, SEED_PASSWORD);

      // Home clock card: manager desktop keeps legacy mode radios/select/notes
      // (AC-41); manager mobile uses the simplified note-free Deputy card
      // (AC-43); employee uses the AC-40 note-free card at both viewports.
      const card = page.locator('[data-testid="clock-card"]');
      await expect(card, `${email} clock card must render at ${viewport.width}px`).toBeVisible();
      if (role === "manager" && viewport.width >= 768) {
        await expect(card.getByRole("radio", { name: /^scheduled shift$/i })).toBeVisible();
        await expect(card.getByRole("radio", { name: /^unscheduled shift$/i })).toBeVisible();
        await expect(card.getByLabel(/^today's shift$/i)).toBeVisible();
        await expect(card.getByLabel(/^clock notes$/i)).toBeVisible();
        await expect(card.getByRole("button", { name: /^clock in$/i })).toBeVisible();
      } else {
        await expect(card.getByRole("radio")).toHaveCount(0);
        await expect(card.getByLabel(/^today's shift$/i)).toHaveCount(0);
        await expect(card.getByLabel(/^clock notes$/i)).toHaveCount(0);
        await expect(card.getByRole("button", { name: /^save notes$/i })).toHaveCount(0);
        const scheduledLine = card.locator('[data-testid="clock-scheduled-shift"]');
        const noShifts = card.getByText(/^No scheduled shifts$/);
        await expect(
          scheduledLine.or(noShifts).first(),
          `${role} card must show the scheduled shift line or No scheduled shifts`,
        ).toBeVisible();
        const clockIn = card.getByRole("button", { name: /^clock in$/i });
        const reveal = card.getByRole("button", { name: /^start unscheduled shift$/i });
        await expect(
          clockIn.or(reveal).first(),
          `${role} card must expose its primary clock action`,
        ).toBeVisible();
      }
      await expectNoHorizontalOverflow(page, `${role} home clock card at ${viewport.width}px`);

      // Timesheets page with role-appropriate workspace and heading.
      await page.goto("/timesheets");
      await expect(page.locator("main")).toBeVisible();
      await expect(page.locator("h1").first()).toContainText(/timesheets/i);
      const expectedTestId =
        role === "manager" ? "manager-timesheets" : "employee-timesheets";
      await expect(
        page.locator(`[data-testid="${expectedTestId}"]`),
        `${role} /timesheets must render [data-testid="${expectedTestId}"]`,
      ).toBeVisible();
      await expectNoHorizontalOverflow(page, `${role} timesheets at ${viewport.width}px`);
    }
  }
});
