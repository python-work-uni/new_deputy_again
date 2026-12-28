/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import { newClient } from "./support/http";
import {
  addDays,
  createShift,
  employeeClient,
  loadDirectory,
  managerClient,
  sydneyToday,
  weekStartOf,
} from "./support/phase2";
import {
  clockIn,
  clockOut,
  createManualEntryFor,
  setClockSessionStartedMinutesAgo,
} from "./support/phase3";
import {
  cleanupPhase5,
  expectedEmployeeDashboard,
  expectedManagerMetrics,
  expectedManagerPendingApprovals,
  getDashboard,
  getDashboardRaw,
  insertAcceptedOfferFixture,
  insertAcceptedSwapFixture,
  insertNotificationFixture,
  snapshotPhase5,
} from "./support/phase5";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";
import { queryAll } from "./support/db";

// AC-31 / AC-3 / AC-33 / AC-35: role-aware manager and employee dashboards,
// API/DB arithmetic parity (today/week bounds, integer minutes/cents,
// pending breakdowns, own-only isolation), updates after actions, desktop
// 1280px + mobile 390px UI and no horizontal overflow.

test("AC-31 / AC-3 API: role-scoped dashboard payloads match independent aggregation arithmetic and isolate manager vs employee data", async () => {
  const manager = await managerClient();
  const owen = await employeeClient("owen@kestrel.test");
  const anon = newClient();
  const snapshot = snapshotPhase5();
  try {
    const dir = await loadDirectory(manager);
    const owenId = dir.staffId("owen@kestrel.test");
    const today = sydneyToday();
    const weekStart = weekStartOf(today);
    const weekEnd = addDays(weekStart, 6);

    expectJsonError(await getDashboardRaw(anon), 401);

    const managerBody = await getDashboard(manager);
    expect(managerBody.role).toBe("manager");
    expect(managerBody.today).toBe(today);
    expect(managerBody.weekStart).toBe(weekStart);
    expect(managerBody.weekEnd).toBe(weekEnd);
    expect("employee" in managerBody, "manager dashboard must not include employee payload").toBe(
      false,
    );
    const expectedMetrics = expectedManagerMetrics();
    expect(managerBody.manager.onShiftToday).toBe(expectedMetrics.onShiftToday);
    expect(managerBody.manager.scheduledToday).toBe(expectedMetrics.scheduledToday);
    expect(managerBody.manager.openShifts).toBe(expectedMetrics.openShifts);
    expect(managerBody.manager.week).toEqual(expectedMetrics.week);
    expect(managerBody.manager.pendingApprovals).toEqual(expectedManagerPendingApprovals());
    expect(Number.isInteger(managerBody.manager.week.scheduledMinutes)).toBe(true);
    expect(Number.isInteger(managerBody.manager.week.labourCostCents)).toBe(true);
    expect(Number.isInteger(managerBody.manager.week.publishedShiftCount)).toBe(true);
    for (const key of ["onShiftToday", "scheduledToday", "openShifts"]) {
      expect(Number.isInteger(managerBody.manager[key]), `manager.${key} must be integer`).toBe(true);
    }

    const employeeBody = await getDashboard(owen);
    expect(employeeBody.role).toBe("employee");
    expect(employeeBody.today).toBe(today);
    expect(employeeBody.weekStart).toBe(weekStart);
    expect(employeeBody.weekEnd).toBe(weekEnd);
    expect("manager" in employeeBody, "employee dashboard must not include manager payload").toBe(
      false,
    );
    const expectedEmployee = expectedEmployeeDashboard(owenId);
    expect(employeeBody.employee.week).toEqual(expectedEmployee.week);
    expect(employeeBody.employee.pendingActions).toEqual(expectedEmployee.pendingActions);
    expect(JSON.stringify(employeeBody)).not.toContain("labourCostCents");
    expect(JSON.stringify(employeeBody)).not.toContain("pendingApprovals");

    // Query params cannot elevate or switch role payloads.
    const forced = expectJsonContent(
      await owen.get("/api/dashboard?role=manager"),
      200,
    );
    expect(forced.role).toBe("employee");
    expect("employee" in forced).toBe(true);
    expect("manager" in forced).toBe(false);
  } finally {
    await cleanupPhase5(snapshot, { manager });
  }
});

test("AC-31 / AC-35 UI desktop 1280px manager: dashboard counts/cost match DB + API and update after leave approval and shift publish", async ({
  page,
}) => {
  const manager = await managerClient();
  const tessa = await employeeClient("tessa@kestrel.test");
  const snapshot = snapshotPhase5();
  const createdShiftIds: Array<number | string> = [];
  try {
    const dir = await loadDirectory(manager);
    const owenId = dir.staffId("owen@kestrel.test");
    const tessaId = dir.staffId("tessa@kestrel.test");
    const today = sydneyToday();
    const weekStart = weekStartOf(today);

    // Fixtures: published today shift covering now, published earlier-week shift,
    // draft today shift, open published shifts, pending leave, pending timesheet,
    // and accepted offer/swap awaiting manager decision.
    const owenToday = await createShift(manager, dir, "owen@kestrel.test", {
      date: today,
      startTime: "00:00",
      endTime: "23:59",
      breakMinutes: 30,
      status: "published",
      notes: "AC31 dashboard Owen today",
    });
    createdShiftIds.push(owenToday.id);
    const tessaWeek = await createShift(manager, dir, "tessa@kestrel.test", {
      date: weekStart,
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      status: "published",
      notes: "AC31 dashboard Tessa week",
    });
    createdShiftIds.push(tessaWeek.id);
    const tessaDraft = await createShift(manager, dir, "tessa@kestrel.test", {
      date: today,
      startTime: "18:00",
      endTime: "20:00",
      breakMinutes: 0,
      status: "draft",
      notes: "AC31 dashboard draft",
    });
    createdShiftIds.push(tessaDraft.id);
    const openToday = await createShift(manager, dir, null, {
      date: today,
      startTime: "12:00",
      endTime: "16:00",
      breakMinutes: 0,
      status: "published",
      locationId: dir.locationId("Kestrel Pavilion"),
      areaId: dir.areaId("Manager/Supervisor"),
      notes: "AC31 open today",
    });
    createdShiftIds.push(openToday.id);
    const openFuture = await createShift(manager, dir, null, {
      date: addDays(today, 2),
      startTime: "12:00",
      endTime: "16:00",
      breakMinutes: 0,
      status: "published",
      locationId: dir.locationId("Kestrel Pavilion"),
      areaId: dir.areaId("Manager/Supervisor"),
      notes: "AC31 open future",
    });
    createdShiftIds.push(openFuture.id);

    const leaveRes = await tessa.post("/api/leave", {
      data: {
        type: "annual",
        startDate: addDays(today, 10),
        endDate: addDays(today, 11),
        reason: "AC31 dashboard leave",
      },
    });
    const leave = expectJsonContent(leaveRes, 201).request as Record<string, any>;
    const leaveId = Number(leave.id);

    const pendingEntry = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      today,
      "09:00",
      "10:00",
      { breakMinutes: 0, notes: "AC31 pending entry" },
    );
    insertAcceptedOfferFixture({
      shiftId: owenToday.id,
      originalEmployeeId: owenId,
      targetEmployeeId: tessaId,
      note: "AC31 accepted offer",
    });
    insertAcceptedSwapFixture({
      requesterShiftId: tessaWeek.id,
      targetShiftId: owenToday.id,
      requesterId: tessaId,
      targetEmployeeId: owenId,
      note: "AC31 accepted swap",
    });
    expect(Number(pendingEntry.id)).toBeGreaterThan(0);

    const beforeApi = await getDashboard(manager);
    expect(beforeApi.manager.week).toEqual(expectedManagerMetrics().week);
    expect(beforeApi.manager.pendingApprovals).toEqual(expectedManagerPendingApprovals());
    expect(beforeApi.manager.openShifts).toBeGreaterThanOrEqual(2);
    expect(beforeApi.manager.pendingApprovals.leave).toBeGreaterThanOrEqual(1);
    expect(beforeApi.manager.pendingApprovals.offers).toBeGreaterThanOrEqual(1);
    expect(beforeApi.manager.pendingApprovals.swaps).toBeGreaterThanOrEqual(1);
    expect(beforeApi.manager.pendingApprovals.timesheets).toBeGreaterThanOrEqual(1);

    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/home");
    const dashboard = page.locator('[data-testid="manager-dashboard"]');
    await expect(dashboard).toBeVisible();
    await expect(page.locator('[data-testid="employee-dashboard"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="clock-card"]')).toBeVisible();
    await expect(page.locator('[data-testid="upcoming-shifts"]')).toBeVisible();
    await expect(page.locator("h1").first()).toContainText(/home/i);

    async function expectManagerDom(body: Record<string, any>) {
      const m = body.manager;
      await expect(dashboard.locator('[data-testid="dashboard-onshift-count"]')).toHaveText(
        String(m.onShiftToday),
      );
      await expect(dashboard.locator('[data-testid="dashboard-scheduled-count"]')).toHaveText(
        String(m.scheduledToday),
      );
      await expect(dashboard.locator('[data-testid="dashboard-open-shifts-count"]')).toHaveText(
        String(m.openShifts),
      );
      await expect(dashboard.locator('[data-testid="dashboard-pending-leave"]')).toHaveText(
        String(m.pendingApprovals.leave),
      );
      await expect(dashboard.locator('[data-testid="dashboard-pending-offers"]')).toHaveText(
        String(m.pendingApprovals.offers),
      );
      await expect(dashboard.locator('[data-testid="dashboard-pending-swaps"]')).toHaveText(
        String(m.pendingApprovals.swaps),
      );
      await expect(dashboard.locator('[data-testid="dashboard-pending-timesheets"]')).toHaveText(
        String(m.pendingApprovals.timesheets),
      );
      await expect(dashboard.locator('[data-testid="dashboard-pending-total"]')).toHaveText(
        String(m.pendingApprovals.total),
      );
      await expect(dashboard.locator('[data-testid="dashboard-week-hours"]')).toHaveAttribute(
        "data-minutes",
        String(m.week.scheduledMinutes),
      );
      await expect(dashboard.locator('[data-testid="dashboard-labour-cost"]')).toHaveAttribute(
        "data-cents",
        String(m.week.labourCostCents),
      );
      const labourText = await dashboard
        .locator('[data-testid="dashboard-labour-cost"]')
        .innerText();
      const expectedAud = `$${(Number(m.week.labourCostCents) / 100).toFixed(2)}`;
      expect(labourText, "labour cost must render $X.XX").toContain(expectedAud);
      const links = dashboard.locator('[data-testid="dashboard-quick-links"]');
      for (const [label, href] of [
        ["Schedule", "/schedule"],
        ["Timesheets", "/timesheets"],
        ["Payroll", "/payroll"],
        ["Leave", "/leave"],
        ["Team", "/team"],
      ] as const) {
        const link = links.getByRole("link", { name: new RegExp(`^${label}$`, "i") });
        await expect(link, `quick link ${label}`).toHaveAttribute("href", href);
      }
    }
    await expectManagerDom(beforeApi);
    await expectNoHorizontalOverflow(page, "desktop /home manager dashboard");

    // Actions: approve leave + publish draft shift; dashboard updates on reload.
    const approveLeave = await manager.post(`/api/leave/${leaveId}/approve`, {
      data: { note: "Approved for dashboard test" },
    });
    expectJsonContent(approveLeave, 200);
    const publishShift = await manager.post(`/api/shifts/${tessaDraft.id}/publish`, {
      data: {},
    });
    expectJsonContent(publishShift, 200);

    const afterApi = await getDashboard(manager);
    expect(afterApi.manager.week).toEqual(expectedManagerMetrics().week);
    expect(afterApi.manager.pendingApprovals).toEqual(expectedManagerPendingApprovals());
    expect(afterApi.manager.pendingApprovals.leave).toBe(
      beforeApi.manager.pendingApprovals.leave - 1,
    );
    expect(afterApi.manager.week.scheduledMinutes).toBeGreaterThan(
      beforeApi.manager.week.scheduledMinutes,
    );
    expect(afterApi.manager.week.labourCostCents).toBeGreaterThan(
      beforeApi.manager.week.labourCostCents,
    );
    expect(afterApi.manager.scheduledToday).toBe(beforeApi.manager.scheduledToday + 1);

    await page.reload();
    await expect(dashboard).toBeVisible();
    await expectManagerDom(afterApi);
    await expectNoHorizontalOverflow(page, "desktop /home manager dashboard updated");
  } finally {
    await cleanupPhase5(snapshot, { manager, shiftIds: createdShiftIds });
  }
});

test("AC-31 / AC-35 UI desktop + mobile employee: own weekly totals/pending actions/upcoming shifts match data, exclude drafts/others, update after clock out/approval, no overflow", async ({
  page,
}) => {
  const manager = await managerClient();
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const snapshot = snapshotPhase5();
  const createdShiftIds: Array<number | string> = [];
  try {
    const dir = await loadDirectory(manager);
    const owenId = dir.staffId("owen@kestrel.test");
    const tessaId = dir.staffId("tessa@kestrel.test");
    const today = sydneyToday();

    const owenToday = await createShift(manager, dir, "owen@kestrel.test", {
      date: today,
      startTime: "00:00",
      endTime: "23:59",
      breakMinutes: 0,
      status: "published",
      notes: "AC31 employee today",
    });
    createdShiftIds.push(owenToday.id);
    const owenFuture = await createShift(manager, dir, "owen@kestrel.test", {
      date: addDays(today, 2),
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      status: "published",
      notes: "AC31 employee future",
    });
    createdShiftIds.push(owenFuture.id);
    const owenDraft = await createShift(manager, dir, "owen@kestrel.test", {
      date: addDays(today, 3),
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      status: "draft",
      notes: "AC31 employee draft",
    });
    createdShiftIds.push(owenDraft.id);
    const tessaShift = await createShift(manager, dir, "tessa@kestrel.test", {
      date: today,
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      status: "published",
      notes: "AC31 other employee shift",
    });
    createdShiftIds.push(tessaShift.id);

    // Pending + rejected own entries; another employee's pending entry must not affect Owen.
    const pendingEntry = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      today,
      "09:00",
      "10:00",
      { breakMinutes: 0, notes: "AC31 own pending" },
    );
    const rejectedEntry = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      today,
      "11:00",
      "12:00",
      { breakMinutes: 0, notes: "AC31 own rejected" },
    );
    const rejectRes = await manager.post(`/api/timesheets/${rejectedEntry.id}/reject`, {
      data: { reason: "Not worked" },
    });
    expectJsonContent(rejectRes, 200);
    await createManualEntryFor(manager, dir, "tessa@kestrel.test", today, "09:00", "10:00", {
      breakMinutes: 0,
      notes: "AC31 other employee pending",
    });

    const owenLeaveRes = await owen.post("/api/leave", {
      data: {
        type: "annual",
        startDate: addDays(today, 20),
        endDate: addDays(today, 20),
        reason: "AC31 employee leave",
      },
    });
    const owenLeave = expectJsonContent(owenLeaveRes, 201).request as Record<string, any>;
    const tessaLeaveRes = await tessa.post("/api/leave", {
      data: {
        type: "sick",
        startDate: addDays(today, 21),
        endDate: addDays(today, 21),
        reason: "AC31 other leave",
      },
    });
    expectJsonContent(tessaLeaveRes, 201);

    insertAcceptedOfferFixture({
      shiftId: owenToday.id,
      originalEmployeeId: owenId,
      targetEmployeeId: tessaId,
      note: "AC31 employee offer",
    });
    insertAcceptedSwapFixture({
      requesterShiftId: owenFuture.id,
      targetShiftId: tessaShift.id,
      requesterId: owenId,
      targetEmployeeId: tessaId,
      note: "AC31 employee swap",
    });
    insertNotificationFixture(owenId, {
      title: "Dashboard fixture notice",
      body: "Phase 5 employee pending notification",
    });

    // Clock in + backdate + clock out creates another own pending timesheet entry.
    const session = await clockIn(owen, {
      locationId: dir.locationId("Kestrel Pavilion"),
      areaId: dir.areaId("Manager/Supervisor"),
      notes: "AC31 clock for dashboard",
    });
    setClockSessionStartedMinutesAgo(Number(session.id), 90);
    const clockedOut = await clockOut(owen, { notes: "AC31 clock for dashboard" });
    expect(Number(clockedOut.entry.id)).toBeGreaterThan(0);
    expect(Number(pendingEntry.id)).toBeGreaterThan(0);

    const beforeApi = await getDashboard(owen);
    const expectedBefore = expectedEmployeeDashboard(owenId);
    expect(beforeApi.employee.week).toEqual(expectedBefore.week);
    expect(beforeApi.employee.pendingActions).toEqual(expectedBefore.pendingActions);
    expect(beforeApi.employee.week.workedMinutes).toBeGreaterThanOrEqual(60 + 60);
    expect(beforeApi.employee.pendingActions.timesheets).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(beforeApi)).not.toContain(`"manager"`);
    expect(beforeApi.employee.pendingActions.leave).toBeGreaterThanOrEqual(1);

    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await page.goto("/home");
    const dashboard = page.locator('[data-testid="employee-dashboard"]');
    await expect(dashboard).toBeVisible();
    await expect(page.locator('[data-testid="manager-dashboard"]')).toHaveCount(0);
    const clockCard = page.locator('[data-testid="clock-card"]');
    await expect(clockCard).toBeVisible();
    await expect(clockCard.locator('[data-testid="clock-now"]')).toBeVisible();
    const upcoming = page.locator('[data-testid="upcoming-shifts"]');
    await expect(upcoming).toBeVisible();
    const publishedUpcomingIds = queryAll(
      `SELECT id FROM shifts
        WHERE employee_id = ? AND status = 'published' AND work_date >= ?
        ORDER BY work_date ASC, start_time ASC, id ASC`,
      owenId,
      today,
    ).map((row) => String(row.id));
    await expect(upcoming.locator('[data-testid="upcoming-shift"]')).toHaveCount(
      publishedUpcomingIds.length,
    );
    await expect(
      upcoming.locator(`[data-testid="upcoming-shift"][data-shift-id="${owenDraft.id}"]`),
      "draft shifts must never appear on employee dashboard",
    ).toHaveCount(0);
    await expect(
      upcoming.locator(`[data-testid="upcoming-shift"][data-shift-id="${owenToday.id}"]`),
    ).toBeVisible();
    await expect(
      upcoming.locator(`[data-testid="upcoming-shift"][data-shift-id="${owenFuture.id}"]`),
    ).toBeVisible();

    async function expectEmployeeDom(body: Record<string, any>) {
      const e = body.employee;
      await expect(
        dashboard.locator('[data-testid="dashboard-employee-week-scheduled"]'),
      ).toHaveAttribute("data-minutes", String(e.week.scheduledMinutes));
      await expect(
        dashboard.locator('[data-testid="dashboard-employee-week-worked"]'),
      ).toHaveAttribute("data-minutes", String(e.week.workedMinutes));
      await expect(
        dashboard.locator('[data-testid="dashboard-employee-pending-timesheets"]'),
      ).toHaveText(String(e.pendingActions.timesheets));
      await expect(
        dashboard.locator('[data-testid="dashboard-employee-pending-leave"]'),
      ).toHaveText(String(e.pendingActions.leave));
      await expect(
        dashboard.locator('[data-testid="dashboard-employee-pending-offers"]'),
      ).toHaveText(String(e.pendingActions.offers));
      await expect(
        dashboard.locator('[data-testid="dashboard-employee-pending-swaps"]'),
      ).toHaveText(String(e.pendingActions.swaps));
      await expect(
        dashboard.locator('[data-testid="dashboard-employee-pending-notifications"]'),
      ).toHaveText(String(e.pendingActions.notifications));
      await expect(
        dashboard.locator('[data-testid="dashboard-employee-pending-total"]'),
      ).toHaveText(String(e.pendingActions.total));
    }
    await expectEmployeeDom(beforeApi);
    await expectNoHorizontalOverflow(page, "desktop /home employee dashboard");

    // Approving the employee's leave updates pending leave + notifications on reload.
    const approve = await manager.post(`/api/leave/${Number(owenLeave.id)}/approve`, {
      data: { note: "Approved for employee dashboard test" },
    });
    expectJsonContent(approve, 200);
    const afterApi = await getDashboard(owen);
    const expectedAfter = expectedEmployeeDashboard(owenId);
    expect(afterApi.employee.week).toEqual(expectedAfter.week);
    expect(afterApi.employee.pendingActions).toEqual(expectedAfter.pendingActions);
    expect(afterApi.employee.pendingActions.leave).toBe(
      beforeApi.employee.pendingActions.leave - 1,
    );
    expect(afterApi.employee.pendingActions.notifications).toBeGreaterThan(
      beforeApi.employee.pendingActions.notifications,
    );

    await page.reload();
    await expect(dashboard).toBeVisible();
    await expectEmployeeDom(afterApi);
    await expectNoHorizontalOverflow(page, "desktop /home employee dashboard updated");

    // Mobile 390px renders the same employee dashboard with no overflow.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(dashboard).toBeVisible();
    await expect(clockCard).toBeVisible();
    await expect(upcoming).toBeVisible();
    await expectEmployeeDom(afterApi);
    const clockInButton = clockCard.getByRole("button", { name: /^clock in$/i });
    const clockInBox = await clockInButton.boundingBox();
    expect(clockInBox, "mobile clock in button must render").not.toBeNull();
    expect(clockInBox!.height, "mobile clock in touch target >= 40px").toBeGreaterThanOrEqual(40);
    await expectNoHorizontalOverflow(page, "mobile /home employee dashboard");
  } finally {
    await cleanupPhase5(snapshot, { manager, shiftIds: createdShiftIds });
  }
});
