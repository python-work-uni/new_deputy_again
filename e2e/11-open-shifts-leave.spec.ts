/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import {
  cleanupShifts,
  createShift,
  createShiftRaw,
  createTemporaryLocation,
  deleteLocationQuietly,
  employeeClient,
  gotoWithQuery,
  loadDirectory,
  managerClient,
} from "./support/phase2";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";
import { withDb } from "./support/db";

// AC-13 open shifts/requests/assignment and AC-15 leave/time-off lifecycle.

async function notificationsOf(client: any): Promise<Array<Record<string, any>>> {
  const res = await client.get("/api/notifications");
  expect(res.status, res.text).toBe(200);
  return (expectJsonContent(res, 200).notifications ?? []) as Array<Record<string, any>>;
}

function hasNotification(
  notifications: Array<Record<string, any>>,
  type: string,
  entityId?: number | string,
): boolean {
  return notifications.some(
    (n) =>
      n.type === type &&
      (entityId === undefined || Number(n.entityId) === Number(entityId)),
  );
}

test("AC-13 API: open shift visibility, requests, approve requester, direct assign, conflicts and notifications", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const sora = await employeeClient("sora@kestrel.test");
  const weekStart = "2027-05-17";
  const locationKp = dir.locationId("Digipark Sydney");
  const guestDesk = dir.areaId("Guest Experience");
  const createdShifts: Array<number | string> = [];
  const deactivateEmails: string[] = [];
  const tempLocation = await createTemporaryLocation(manager, "AC13 Temp Location");
  const soraId = dir.staffId("sora@kestrel.test");
  let soraMoved = false;
  try {
    const moveSora = await manager.patch(`/api/staff/${soraId}`, {
      data: { primaryLocationId: tempLocation.id },
    });
    expectJsonContent(moveSora, 200);
    soraMoved = true;
    const openShift = await createShift(manager, dir, null, {
      date: "2027-05-17",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: guestDesk,
      notes: "AC13 open shift",
      status: "published",
    });
    createdShifts.push(openShift.id);
    expect(openShift.employeeId).toBeNull();
    expect(openShift.isOpen).toBe(true);
    expect(openShift.status).toBe("published");

    // Employees only see open shifts for their own primary location.
    const owenOpen = expectJsonContent(
      await owen.get(`/api/open-shifts?locationId=${locationKp}&weekStart=${weekStart}`),
      200,
    );
    expect((owenOpen.openShifts as Array<any>).some((s) => Number(s.id) === Number(openShift.id))).toBe(true);
    const soraOpen = expectJsonContent(await sora.get(`/api/open-shifts?locationId=${locationKp}&weekStart=${weekStart}`), 200);
    expect((soraOpen.openShifts as Array<any>).some((s) => Number(s.id) === Number(openShift.id))).toBe(false);
    expectJsonError(await sora.post(`/api/open-shifts/${openShift.id}/requests`, { data: {} }), 403);
    expectJsonError(await manager.post(`/api/open-shifts/${openShift.id}/requests`, { data: {} }), 403);

    const owenReqRes = await owen.post(`/api/open-shifts/${openShift.id}/requests`, { data: {} });
    expect(owenReqRes.status, owenReqRes.text).toBe(201);
    const owenReq = expectJsonContent(owenReqRes, 201).request;
    expect(owenReq.status).toBe("pending");
    expectJsonError(await owen.post(`/api/open-shifts/${openShift.id}/requests`, { data: {} }), 409);
    const tessaReqRes = await tessa.post(`/api/open-shifts/${openShift.id}/requests`, { data: {} });
    expect(tessaReqRes.status, tessaReqRes.text).toBe(201);
    const tessaReq = expectJsonContent(tessaReqRes, 201).request;

    const requestList = expectJsonContent(await manager.get(`/api/open-shifts/${openShift.id}/requests`), 200);
    expect((requestList.requests as Array<any>).length).toBe(2);
    expect((requestList.requests as Array<any>).some((r) => r.employeeName?.includes("Owen"))).toBe(true);
    expect((requestList.requests as Array<any>).some((r) => r.employeeName?.includes("Tessa"))).toBe(true);
    expectJsonError(await owen.get(`/api/open-shifts/${openShift.id}/requests`), 403);

    // Approve Owen's request: fills shift, marks Tessa not selected, notifies both.
    const assignRes = await manager.post(`/api/open-shifts/${openShift.id}/assign`, {
      data: { requestId: owenReq.id },
    });
    expect(assignRes.status, assignRes.text).toBe(200);
    const assignBody = expectJsonContent(assignRes, 200);
    expect(Number(assignBody.shift.employeeId)).toBe(dir.staffId("owen@kestrel.test"));
    expect(assignBody.shift.status).toBe("published");
    expect(assignBody.shift.isOpen).toBe(false);
    const reqsAfter = assignBody.requests as Array<any>;
    expect(reqsAfter.find((r) => Number(r.id) === Number(owenReq.id))?.status).toBe("approved");
    expect(reqsAfter.find((r) => Number(r.id) === Number(tessaReq.id))?.status).toBe("not_selected");
    const openAfter = expectJsonContent(
      await manager.get(`/api/open-shifts?locationId=${locationKp}&weekStart=${weekStart}`),
      200,
    );
    expect((openAfter.openShifts as Array<any>).some((s) => Number(s.id) === Number(openShift.id))).toBe(false);
    expect(hasNotification(await notificationsOf(owen), "shift_assigned", openShift.id)).toBe(true);
    expect(hasNotification(await notificationsOf(tessa), "open_shift_not_selected", openShift.id)).toBe(true);

    // Direct assignment to any active employee.
    const directOpen = await createShift(manager, dir, null, {
      date: "2027-05-18",
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: guestDesk,
      notes: "AC13 direct open",
      status: "published",
    });
    createdShifts.push(directOpen.id);
    const directRes = await manager.post(`/api/open-shifts/${directOpen.id}/assign`, {
      data: { employeeId: dir.staffId("tessa@kestrel.test") },
    });
    expect(directRes.status, directRes.text).toBe(200);
    const directBody = expectJsonContent(directRes, 200);
    expect(Number(directBody.shift.employeeId)).toBe(dir.staffId("tessa@kestrel.test"));
    expect(directBody.shift.isOpen).toBe(false);

    // Direct assignment marks other pending requests not_selected.
    const pendingOpen = await createShift(manager, dir, null, {
      date: "2027-05-24",
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: guestDesk,
      notes: "AC13 direct with pending request",
      status: "published",
    });
    createdShifts.push(pendingOpen.id);
    const owenPendingRes = await owen.post(`/api/open-shifts/${pendingOpen.id}/requests`, { data: {} });
    expect(owenPendingRes.status, owenPendingRes.text).toBe(201);
    const owenPending = expectJsonContent(owenPendingRes, 201).request;
    const directWithReq = await manager.post(`/api/open-shifts/${pendingOpen.id}/assign`, {
      data: { employeeId: dir.staffId("tessa@kestrel.test") },
    });
    expect(directWithReq.status, directWithReq.text).toBe(200);
    const directReqBody = expectJsonContent(directWithReq, 200);
    expect(
      (directReqBody.requests as Array<any>).find((r) => Number(r.id) === Number(owenPending.id))?.status,
    ).toBe("not_selected");
    expect(hasNotification(await notificationsOf(owen), "open_shift_not_selected", pendingOpen.id)).toBe(true);

    // Conflict rejects assignment with no partial changes.
    const conflictOpen = await createShift(manager, dir, null, {
      date: "2027-05-19",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: guestDesk,
      notes: "AC13 conflict open",
      status: "published",
    });
    createdShifts.push(conflictOpen.id);
    const existingOwen = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-05-19",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: dir.areaId("Manager/Supervisor"),
      notes: "AC13 existing owen",
      status: "published",
    });
    createdShifts.push(existingOwen.id);
    const conflictReqRes = await owen.post(`/api/open-shifts/${conflictOpen.id}/requests`, { data: {} });
    expect(conflictReqRes.status, conflictReqRes.text).toBe(201);
    const conflictReq = expectJsonContent(conflictReqRes, 201).request;
    const conflictAssign = await manager.post(`/api/open-shifts/${conflictOpen.id}/assign`, {
      data: { requestId: conflictReq.id },
    });
    expectJsonError(conflictAssign, 409);
    expect(String(conflictAssign.json()?.error ?? "")).toMatch(/overlap|conflict/i);
    const stillOpen = expectJsonContent(await manager.get(`/api/shifts/${conflictOpen.id}`), 200).shift;
    expect(stillOpen.employeeId).toBeNull();
    expect(stillOpen.status).toBe("published");
    const conflictReqs = expectJsonContent(await manager.get(`/api/open-shifts/${conflictOpen.id}/requests`), 200);
    expect((conflictReqs.requests as Array<any>)[0].status).toBe("pending");

    // Inactive employees cannot be assigned.
    const inactiveOpen = await createShift(manager, dir, null, {
      date: "2027-05-25",
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: guestDesk,
      notes: "AC13 inactive",
      status: "published",
    });
    createdShifts.push(inactiveOpen.id);
    const liam = dir.staffByEmail("liam@kestrel.test");
    const off = await manager.patch(`/api/staff/${liam.id}`, { data: { active: false } });
    expect(off.status, off.text).toBe(200);
    deactivateEmails.push("liam@kestrel.test");
    const inactiveAssign = await manager.post(`/api/open-shifts/${inactiveOpen.id}/assign`, {
      data: { employeeId: liam.id },
    });
    expectJsonError(inactiveAssign, [400, 409]);
    const stillInactiveOpen = expectJsonContent(await manager.get(`/api/shifts/${inactiveOpen.id}`), 200).shift;
    expect(stillInactiveOpen.employeeId).toBeNull();
  } finally {
    for (const email of deactivateEmails) {
      const staff = dir.staffByEmail(email);
      try {
        await manager.patch(`/api/staff/${staff.id}`, { data: { active: true } });
      } catch {
        // cleanup best-effort
      }
    }
    if (soraMoved) {
      try {
        await manager.patch(`/api/staff/${soraId}`, {
          data: { primaryLocationId: locationKp },
        });
      } catch {
        // cleanup best-effort
      }
    }
    await cleanupShifts(manager, createdShifts);
    await deleteLocationQuietly(manager, tempLocation.id);
  }
});

test("AC-13 UI: employee requests an open shift from calendar and manager approves the requester", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const weekStart = "2027-05-31";
  const locationKp = dir.locationId("Digipark Sydney");
  const createdIds: Array<number | string> = [];
  try {
    const openShift = await createShift(manager, dir, null, {
      date: "2027-05-31",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: dir.areaId("Guest Experience"),
      notes: "AC13 UI open",
      status: "published",
    });
    createdIds.push(openShift.id);

    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/calendar", { weekStart });
    const openSection = page.locator('[data-testid="open-shifts"]');
    await expect(openSection).toBeVisible();
    const card = openSection.locator(`[data-testid="open-shift-card"][data-shift-id="${openShift.id}"]`);
    await expect(card).toBeVisible();
    const requestButton = card.getByRole("button", { name: /^request shift$/i });
    await expect(requestButton).toBeVisible();
    await requestButton.click();
    await expect(card).toContainText(/requested/i);
    const requests = expectJsonContent(await manager.get(`/api/open-shifts/${openShift.id}/requests`), 200);
    expect((requests.requests as Array<any>).length).toBe(1);
    expect((requests.requests as Array<any>)[0].status).toBe("pending");

    await page.context().clearCookies();
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
    const managerOpen = page.locator('[data-testid="open-shifts"]');
    const openCard = managerOpen.locator(`[data-testid="open-shift"][data-shift-id="${openShift.id}"]`);
    await expect(openCard).toBeVisible();
    const requestRow = openCard.locator('[data-testid="open-shift-request"]').first();
    await expect(requestRow).toContainText(/Owen/i);
    await requestRow.getByRole("button", { name: /^approve$/i }).click();
    await expect(
      page.locator(`[data-testid="shift-block"][data-shift-id="${openShift.id}"][data-employee-id="${dir.staffId("owen@kestrel.test")}"]`),
    ).toBeVisible();
    const assigned = expectJsonContent(await manager.get(`/api/shifts/${openShift.id}`), 200).shift;
    expect(Number(assigned.employeeId)).toBe(dir.staffId("owen@kestrel.test"));
    expect(assigned.isOpen).toBe(false);

    // Direct assignment to any active employee from the open-shift card.
    const directOpen = await createShift(manager, dir, null, {
      date: "2027-06-01",
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: dir.areaId("Guest Experience"),
      notes: "AC13 UI direct assign",
      status: "published",
    });
    createdIds.push(directOpen.id);
    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
    const directCard = page.locator(
      `[data-testid="open-shifts"] [data-testid="open-shift"][data-shift-id="${directOpen.id}"]`,
    );
    await expect(directCard).toBeVisible();
    await directCard.getByLabel(/^assign employee$/i).selectOption({ label: "Tessa Brooks" });
    await directCard.getByRole("button", { name: /^assign$/i }).click();
    await expect(
      page.locator(
        `[data-testid="shift-block"][data-shift-id="${directOpen.id}"][data-employee-id="${dir.staffId("tessa@kestrel.test")}"]`,
      ),
    ).toBeVisible();
    const assignedDirect = expectJsonContent(await manager.get(`/api/shifts/${directOpen.id}`), 200).shift;
    expect(Number(assignedDirect.employeeId)).toBe(dir.staffId("tessa@kestrel.test"));
    expect(assignedDirect.isOpen).toBe(false);
  } finally {
    await cleanupShifts(manager, createdIds);
  }
});

test("AC-15 API: leave request/approval/decline/cancel lifecycle, balances, overlap/insufficient guards, blocking and notifications", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const tessa = await employeeClient("tessa@kestrel.test");
  const liam = await employeeClient("liam@kestrel.test");
  const locationKp = dir.locationId("Digipark Sydney");
  const createdShifts: Array<number | string> = [];
  const approvedLeaveIds: Array<{ client: any; id: number }> = [];
  let seededOverlapId: number | null = null;
  try {
    const tessaId = dir.staffId("tessa@kestrel.test");
    const baseline = expectJsonContent(await tessa.get("/api/leave"), 200);
    expect(Number(baseline.balances.annualLeaveDays)).toBe(20);
    expect(Number(baseline.balances.sickLeaveDays)).toBe(10);

    // Create pending leave; no deduction yet.
    const requestRes = await tessa.post("/api/leave", {
      data: {
        type: "annual",
        startDate: "2027-06-14",
        endDate: "2027-06-16",
        reason: "AC15 family trip",
      },
    });
    expect(requestRes.status, requestRes.text).toBe(201);
    const request = expectJsonContent(requestRes, 201).request;
    const leaveId = Number(request.id);
    expect(request.status).toBe("pending");
    expect(Number(request.days)).toBe(3);
    const afterRequest = expectJsonContent(await tessa.get("/api/leave"), 200);
    expect(Number(afterRequest.balances.annualLeaveDays)).toBe(20);

    // Validation and overlap on creation; foreign employeeId forbidden.
    for (const [label, payload, status] of [
      ["overlapping pending", { type: "annual", startDate: "2027-06-15", endDate: "2027-06-17", reason: "Overlap" }, 409],
      ["end before start", { type: "annual", startDate: "2027-06-20", endDate: "2027-06-19", reason: "Bad range" }, 400],
      ["bad type", { type: "holiday", startDate: "2027-06-20", endDate: "2027-06-20", reason: "Bad type" }, 400],
      ["empty reason", { type: "annual", startDate: "2027-06-20", endDate: "2027-06-20", reason: "" }, 400],
    ] as const) {
      const res = await tessa.post("/api/leave", { data: payload });
      if (status === 409) {
        expectJsonError(res, 409);
        expect(String(res.json()?.error ?? ""), label).toMatch(/overlap/i);
      } else {
        expectJsonError(res, 400);
      }
    }
    expectJsonError(
      await tessa.post("/api/leave", {
        data: {
          employeeId: dir.staffId("owen@kestrel.test"),
          type: "annual",
          startDate: "2027-06-24",
          endDate: "2027-06-24",
          reason: "Foreign employee",
        },
      }),
      403,
    );

    // Approve: deducts inclusive days, persists metadata, notifies employee.
    const approveRes = await manager.post(`/api/leave/${leaveId}/approve`, {
      data: { note: "Approved AC15" },
    });
    expect(approveRes.status, approveRes.text).toBe(200);
    approvedLeaveIds.push({ client: tessa, id: leaveId });
    const approved = expectJsonContent(approveRes, 200);
    expect(approved.request.status).toBe("approved");
    expect(approved.request.managerNote).toBe("Approved AC15");
    expect(approved.request.decidedAt).toBeTruthy();
    expect(Number(approved.balances.annualLeaveDays)).toBe(17);
    expect(Number(approved.balances.sickLeaveDays)).toBe(10);
    expect(hasNotification(await notificationsOf(tessa), "leave_approved", leaveId)).toBe(true);

    // Approved leave appears in manager schedule + employee calendar, blocks shift assignment.
    const schedule = expectJsonContent(
      await manager.get(`/api/schedule?weekStart=2027-06-14&locationId=${locationKp}`),
      200,
    );
    expect(
      (schedule.leave as Array<any>).some(
        (l) => Number(l.id) === leaveId && Number(l.employeeId) === tessaId && l.status === "approved",
      ),
    ).toBe(true);
    const calendar = expectJsonContent(await tessa.get("/api/calendar?weekStart=2027-06-14"), 200);
    expect((calendar.leave as Array<any>).some((l) => Number(l.id) === leaveId)).toBe(true);
    const leaveBlocked = await createShiftRaw(manager, dir, "tessa@kestrel.test", {
      date: "2027-06-15",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: dir.areaId("Guest Experience"),
      notes: "AC15 blocked by leave",
      status: "published",
    });
    expectJsonError(leaveBlocked.res, 409);
    expect(String(leaveBlocked.res.json()?.error ?? "")).toMatch(/leave/i);

    // Cancelling approved leave restores the balance and allows assignment again.
    const cancelRes = await tessa.post(`/api/leave/${leaveId}/cancel`, { data: {} });
    expect(cancelRes.status, cancelRes.text).toBe(200);
    const cancelled = expectJsonContent(cancelRes, 200);
    expect(cancelled.request.status).toBe("cancelled");
    expect(Number(cancelled.balances.annualLeaveDays)).toBe(20);
    const nowAllowed = await createShift(manager, dir, "tessa@kestrel.test", {
      date: "2027-06-15",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: dir.areaId("Guest Experience"),
      notes: "AC15 allowed after cancel",
      status: "published",
    });
    createdShifts.push(nowAllowed.id);

    // Decline: no deduction, note persisted, employee notified; cannot approve/cancel a declined request.
    const declineReqRes = await tessa.post("/api/leave", {
      data: {
        type: "annual",
        startDate: "2027-06-21",
        endDate: "2027-06-22",
        reason: "AC15 decline",
      },
    });
    expect(declineReqRes.status, declineReqRes.text).toBe(201);
    const declineReq = expectJsonContent(declineReqRes, 201).request;
    const declinedRes = await manager.post(`/api/leave/${declineReq.id}/decline`, {
      data: { note: "Coverage needed" },
    });
    expect(declinedRes.status, declinedRes.text).toBe(200);
    const declined = expectJsonContent(declinedRes, 200);
    expect(declined.request.status).toBe("declined");
    expect(declined.request.managerNote).toBe("Coverage needed");
    expect(Number(declined.balances.annualLeaveDays)).toBe(20);
    expect(hasNotification(await notificationsOf(tessa), "leave_declined", declineReq.id)).toBe(true);
    expectJsonError(await manager.post(`/api/leave/${declineReq.id}/approve`, { data: {} }), 409);
    expectJsonError(await tessa.post(`/api/leave/${declineReq.id}/cancel`, { data: {} }), 409);

    // Cancel a pending request: no deduction and cannot approve afterwards.
    const pendingCancelRes = await tessa.post("/api/leave", {
      data: {
        type: "unpaid",
        startDate: "2027-06-23",
        endDate: "2027-06-23",
        reason: "AC15 cancel pending",
      },
    });
    expect(pendingCancelRes.status, pendingCancelRes.text).toBe(201);
    const pendingCancel = expectJsonContent(pendingCancelRes, 201).request;
    const cancelledPending = await tessa.post(`/api/leave/${pendingCancel.id}/cancel`, { data: {} });
    expect(cancelledPending.status, cancelledPending.text).toBe(200);
    expect(expectJsonContent(cancelledPending, 200).request.status).toBe("cancelled");
    expectJsonError(await manager.post(`/api/leave/${pendingCancel.id}/approve`, { data: {} }), 409);

    // Insufficient Annual balance (casual Liam has 0) rejects approval without change.
    const liamBaseline = expectJsonContent(await liam.get("/api/leave"), 200);
    expect(Number(liamBaseline.balances.annualLeaveDays)).toBe(0);
    const liamReqRes = await liam.post("/api/leave", {
      data: {
        type: "annual",
        startDate: "2027-06-28",
        endDate: "2027-06-28",
        reason: "AC15 insufficient",
      },
    });
    expect(liamReqRes.status, liamReqRes.text).toBe(201);
    const liamReq = expectJsonContent(liamReqRes, 201).request;
    const insufficient = await manager.post(`/api/leave/${liamReq.id}/approve`, { data: {} });
    expectJsonError(insufficient, 409);
    expect(String(insufficient.json()?.error ?? "")).toMatch(/balance|insufficient/i);
    const liamAfterInsufficient = expectJsonContent(await liam.get("/api/leave"), 200);
    expect(Number(liamAfterInsufficient.balances.annualLeaveDays)).toBe(0);
    expect(
      (liamAfterInsufficient.requests as Array<any>).find((r) => Number(r.id) === Number(liamReq.id))?.status,
    ).toBe("pending");
    const liamDecline = await manager.post(`/api/leave/${liamReq.id}/decline`, { data: { note: "No balance" } });
    expect(liamDecline.status, liamDecline.text).toBe(200);
    // Unpaid leave approves without deducting.
    const unpaidRes = await liam.post("/api/leave", {
      data: {
        type: "unpaid",
        startDate: "2027-06-29",
        endDate: "2027-06-29",
        reason: "AC15 unpaid",
      },
    });
    expect(unpaidRes.status, unpaidRes.text).toBe(201);
    const unpaid = expectJsonContent(unpaidRes, 201).request;
    const unpaidApproved = await manager.post(`/api/leave/${unpaid.id}/approve`, { data: {} });
    expect(unpaidApproved.status, unpaidApproved.text).toBe(200);
    const unpaidBody = expectJsonContent(unpaidApproved, 200);
    expect(unpaidBody.request.status).toBe("approved");
    expect(Number(unpaidBody.balances.annualLeaveDays)).toBe(0);

    // Approval re-checks overlap against another pending request (seed a conflicting pending row via DB hook).
    const pendingBaseRes = await tessa.post("/api/leave", {
      data: {
        type: "annual",
        startDate: "2027-07-06",
        endDate: "2027-07-07",
        reason: "AC15 pending base",
      },
    });
    expect(pendingBaseRes.status, pendingBaseRes.text).toBe(201);
    const pendingBase = expectJsonContent(pendingBaseRes, 201).request;
    const nowIso = new Date().toISOString();
    seededOverlapId = withDb((db) => {
      const result = db
        .prepare(
          `INSERT INTO leave_requests (employee_id, type, start_date, end_date, reason, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(tessaId, "annual", "2027-07-07", "2027-07-08", "AC15 DB overlap fixture", "pending", nowIso, nowIso);
      return Number(result.lastInsertRowid);
    });
    const overlapApproval = await manager.post(`/api/leave/${seededOverlapId}/approve`, { data: {} });
    expectJsonError(overlapApproval, 409);
    expect(String(overlapApproval.json()?.error ?? "")).toMatch(/overlap/i);
    const seededRow = withDb((db) =>
      db.prepare("SELECT status FROM leave_requests WHERE id = ?").get(seededOverlapId) as Record<string, any> | undefined,
    );
    expect(seededRow?.status).toBe("pending");
    const balanceAfterOverlap = expectJsonContent(await tessa.get("/api/leave"), 200);
    expect(Number(balanceAfterOverlap.balances.annualLeaveDays)).toBe(20);
    await tessa.post(`/api/leave/${pendingBase.id}/cancel`, { data: {} });
  } finally {
    if (seededOverlapId !== null) {
      try {
        withDb((db) => {
          db.prepare("DELETE FROM leave_requests WHERE id = ?").run(seededOverlapId);
        });
      } catch {
        // cleanup best-effort
      }
    }
    for (const item of approvedLeaveIds) {
      try {
        await item.client.post(`/api/leave/${item.id}/cancel`, { data: {} });
      } catch {
        // cleanup best-effort
      }
    }
    await cleanupShifts(manager, createdShifts);
  }
});

test("AC-15 UI: employee requests/cancels leave, manager approves with note, balances and history persist", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const nadia = await employeeClient("nadia@kestrel.test");
  const locationKp = dir.locationId("Digipark Sydney");
  const nadiaId = dir.staffId("nadia@kestrel.test");
  let approvedLeaveId: number | null = null;
  try {
    await signIn(page, "nadia@kestrel.test", SEED_PASSWORD);
    await page.goto("/leave");
    await expect(page.locator("h1").first()).toContainText(/leave/i);
    await expect(page.locator('[data-testid="annual-balance"]')).toContainText(/20\s*days/i);
    await expect(page.locator('[data-testid="sick-balance"]')).toContainText(/10\s*days/i);

    // Request Annual leave via UI.
    await page.getByLabel(/^leave type$/i).selectOption({ label: "Annual" });
    await page.getByLabel(/^start date$/i).fill("2027-07-12");
    await page.getByLabel(/^end date$/i).fill("2027-07-12");
    await page.getByLabel(/^reason$/i).fill("AC15 UI annual");
    await page.getByRole("button", { name: /^request leave$/i }).click();
    const history = page.locator('[data-testid="leave-history"]');
    await expect(history).toBeVisible();
    const pendingRow = history.locator('[data-testid="leave-request"]').filter({ hasText: "AC15 UI annual" });
    await expect(pendingRow).toHaveAttribute("data-status", "pending");
    await expect(page.locator('[data-testid="annual-balance"]')).toContainText(/20\s*days/i);
    const pendingId = Number(await pendingRow.getAttribute("data-leave-id"));
    expect(Number.isFinite(pendingId)).toBe(true);

    // Cancel pending via UI; no deduction.
    await pendingRow.getByRole("button", { name: /^cancel$/i }).click();
    await expect(
      page.locator(`[data-testid="leave-request"][data-leave-id="${pendingId}"][data-status="cancelled"]`),
    ).toBeVisible();
    await expect(page.locator('[data-testid="annual-balance"]')).toContainText(/20\s*days/i);

    // Request again via API and approve via manager UI with note.
    const requestRes = await nadia.post("/api/leave", {
      data: {
        type: "annual",
        startDate: "2027-07-12",
        endDate: "2027-07-12",
        reason: "AC15 UI approved",
      },
    });
    expect(requestRes.status, requestRes.text).toBe(201);
    approvedLeaveId = Number(expectJsonContent(requestRes, 201).request.id);

    await page.context().clearCookies();
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/leave");
    await expect(page.locator("h1").first()).toContainText(/leave/i);
    const managerRow = page.locator(`[data-testid="leave-request"][data-leave-id="${approvedLeaveId}"]`);
    await expect(managerRow).toBeVisible();
    await expect(managerRow).toContainText(/Nadia/i);
    await managerRow.getByLabel(/^manager note$/i).fill("Approved by AC15");
    await managerRow.getByRole("button", { name: /^approve$/i }).click();
    await expect(
      page.locator(`[data-testid="leave-request"][data-leave-id="${approvedLeaveId}"][data-status="approved"]`),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.locator(`[data-testid="leave-request"][data-leave-id="${approvedLeaveId}"][data-status="approved"]`),
    ).toContainText(/Approved by AC15/i);

    // Approved leave renders as markers on the manager schedule and employee calendar.
    await gotoWithQuery(page, "/schedule", { weekStart: "2027-07-12", locationId: locationKp });
    await expect(
      page.locator(
        `[data-testid="leave-marker"][data-date="2027-07-12"][data-employee-id="${nadiaId}"]`,
      ),
    ).toBeVisible();

    // Employee sees updated balance/history, persisted manager note and calendar leave marker.
    await page.context().clearCookies();
    await signIn(page, "nadia@kestrel.test", SEED_PASSWORD);
    await page.goto("/leave");
    await expect(page.locator('[data-testid="annual-balance"]')).toContainText(/19\s*days/i);
    const approvedRow = page.locator(`[data-testid="leave-request"][data-leave-id="${approvedLeaveId}"]`);
    await expect(approvedRow).toHaveAttribute("data-status", "approved");
    await expect(approvedRow).toContainText(/Approved by AC15/i);
    await gotoWithQuery(page, "/calendar", { weekStart: "2027-07-12" });
    await expect(page.locator('[data-testid="leave-marker"][data-date="2027-07-12"]')).toBeVisible();

    // Manager declines an unpaid request with a note.
    const unpaidRes = await nadia.post("/api/leave", {
      data: {
        type: "unpaid",
        startDate: "2027-07-13",
        endDate: "2027-07-13",
        reason: "AC15 UI decline",
      },
    });
    expect(unpaidRes.status, unpaidRes.text).toBe(201);
    const declinedId = Number(expectJsonContent(unpaidRes, 201).request.id);
    await page.context().clearCookies();
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/leave");
    const declineRow = page.locator(`[data-testid="leave-request"][data-leave-id="${declinedId}"]`);
    await expect(declineRow).toBeVisible();
    await declineRow.getByLabel(/^manager note$/i).fill("Too busy");
    await declineRow.getByRole("button", { name: /^decline$/i }).click();
    await expect(
      page.locator(`[data-testid="leave-request"][data-leave-id="${declinedId}"][data-status="declined"]`),
    ).toBeVisible();
    await expect(page.locator('[data-testid="leave-request"]').filter({ hasText: "AC15 UI decline" })).toContainText(/Too busy/i);

    // Manager mobile leave review uses the AC-45 Deputy review view.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/leave");
    await expect(page.locator('[data-testid="deputy-leave-review"]')).toBeVisible();
    await expect(page.locator('[data-testid="deputy-leave"]')).toHaveCount(0);
    await expectNoHorizontalOverflow(page, "mobile leave page");
  } finally {
    if (approvedLeaveId !== null) {
      try {
        await nadia.post(`/api/leave/${approvedLeaveId}/cancel`, { data: {} });
      } catch {
        // cleanup best-effort
      }
    }
  }
});
