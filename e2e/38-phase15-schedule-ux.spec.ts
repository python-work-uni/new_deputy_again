/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Locator, type Page } from "@playwright/test";
import { newClient, type HttpClient } from "./support/http";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_MANAGER_EMAIL, SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";
import {
  addDays,
  cleanupShifts,
  createShift,
  createTemporaryLocation,
  deleteLocationQuietly,
  deleteTimesheetEntry,
  employeeClient,
  insertLinkedTimesheetEntry,
  loadDirectory,
  managerClient,
  weekStartOf,
} from "./support/phase2";

// Phase 15 AC-64..AC-68:
// - Week template CRUD/validation/persistence/RBAC, empty-week banner,
//   Load default shifts dedupe, Copy previous week modes/conflicts.
// - One-click clone on every card type, draft quick delete/guards, empty-slot
//   styling/attributes/badge, compact action row, card body Edit, drag/drop and
//   Assign preservation.
// - Publish-all mixed draft dialog, three modes, Cancel/Escape/backdrop no
//   write, assigned-only legacy path and error alerts.
// - Manager desktop 1280px + manager mobile 390px no overflow, >=40px mobile
//   targets, employee/unauthenticated RBAC.

const DESKTOP = { width: 1280, height: 800 };
const MOBILE = { width: 390, height: 844 };

function uniqueSuffix(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function gotoSchedule(
  page: Page,
  weekStart: string,
  locationId?: number | string | null,
): Promise<void> {
  const query = new URLSearchParams({ weekStart });
  if (locationId !== undefined && locationId !== null && String(locationId).length > 0) {
    query.set("locationId", String(locationId));
  }
  await page.goto(`/schedule?${query.toString()}`);
  await expect(page.locator("main")).toBeVisible();
  await expect(page.locator('[data-testid="schedule-toolbar"]')).toBeVisible();
}

async function createAreaApi(manager: HttpClient, name: string): Promise<Record<string, any>> {
  const res = await manager.post("/api/areas", {
    data: { name, colour: "#2b6cb0" },
  });
  return expectJsonContent(res, 201).area as Record<string, any>;
}

async function deleteAreaQuietly(manager: HttpClient, areaId: number | null | undefined): Promise<void> {
  if (!areaId) return;
  try {
    await manager.delete(`/api/areas/${areaId}`);
  } catch {
    // best effort cleanup
  }
}

async function cleanupTemplateSlots(manager: HttpClient, areaId: number): Promise<void> {
  try {
    const listRes = await manager.get("/api/week-template");
    if (listRes.status !== 200) return;
    const slots = (listRes.json()?.slots ?? []) as Array<Record<string, any>>;
    for (const slot of slots) {
      if (Number(slot.areaId) === Number(areaId)) {
        try {
          await manager.delete(`/api/week-template/${slot.id}`);
        } catch {
          // best effort cleanup
        }
      }
    }
  } catch {
    // best effort cleanup
  }
}

async function expectTouchTarget(locator: Locator, label: string, min = 40): Promise<void> {
  await expect(locator, `${label} must be visible`).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `${label} must render`).not.toBeNull();
  expect(box!.width, `${label} touch target width must be >= ${min}px`).toBeGreaterThanOrEqual(min);
  expect(box!.height, `${label} touch target height must be >= ${min}px`).toBeGreaterThanOrEqual(min);
}

async function expectDialogFits(dialog: Locator, label: string, viewportWidth: number): Promise<void> {
  await expect(dialog, `${label} must be visible`).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box, `${label} must have a bounding box`).not.toBeNull();
  expect(box!.x, `${label} left edge`).toBeGreaterThanOrEqual(0);
  expect(box!.width, `${label} width must fit ${viewportWidth}px`).toBeLessThanOrEqual(viewportWidth);
  expect(box!.x + box!.width, `${label} right edge`).toBeLessThanOrEqual(viewportWidth + 1);
}

function slotRow(page: Page, areaName: string): Locator {
  return page.locator('[data-testid="week-template-slot"]').filter({
    has: page
      .locator('[data-testid="week-template-slot-area"]')
      .filter({ hasText: new RegExp(`^${escapeRegex(areaName)}$`) }),
  });
}

const SEED_TEMPLATE_DEFAULTS = [
  { area: "Manager/Supervisor", startTime: "09:00", endTime: "17:00", breakMinutes: 30, activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"] },
  { area: "Retail", startTime: "09:00", endTime: "17:00", breakMinutes: 30, activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] },
  { area: "Birthday Party", startTime: "10:00", endTime: "16:00", breakMinutes: 0, activeDays: ["friday", "saturday", "sunday"] },
  { area: "Reception and 7D Cinema", startTime: "09:00", endTime: "17:00", breakMinutes: 30, activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] },
  { area: "Guest Experience", startTime: "09:00", endTime: "17:00", breakMinutes: 30, activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] },
  { area: "7D", startTime: "09:00", endTime: "17:00", breakMinutes: 30, activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] },
] as const;

test("AC-64/AC-65/AC-66/AC-68 API: RBAC, week-template CRUD/area cleanup, load-defaults, copy-week, clone and publish-all shapes", async () => {
  const manager = await managerClient();
  const employee = await employeeClient("owen@kestrel.test");
  const anon = newClient();
  const dir = await loadDirectory(manager);
  const digest = uniqueSuffix();
  const seededLocation = dir.locationId("Digipark Sydney");
  const createdShiftIds: Array<number | string> = [];
  let customAreaId: number | null = null;
  let areaWithSlotId: number | null = null;
  let loadLocationId: number | null = null;
  let copyLocationId: number | null = null;
  const tempLocationIds: number[] = [];

  try {
    // RBAC: unauthenticated 401, employee 403 on every Phase 15 route.
    const rbacRoutes: Array<[string, string, unknown?]> = [
      ["GET", "/api/week-template", undefined],
      ["POST", "/api/week-template", { areaId: dir.areaId("Retail"), startTime: "09:00", endTime: "17:00", breakMinutes: 30, activeDays: ["monday"] }],
      ["PATCH", "/api/week-template/1", { breakMinutes: 15 }],
      ["DELETE", "/api/week-template/1", undefined],
      ["POST", "/api/schedule/load-defaults", { weekStart: "2028-02-14", locationId: seededLocation }],
      ["POST", "/api/schedule/copy-week", { weekStart: "2028-02-14", locationId: seededLocation, mode: "slots" }],
      ["POST", "/api/shifts/1/clone", {}],
      ["POST", "/api/shifts/publish-all", { weekStart: "2028-02-14" }],
    ];
    for (const [method, path, data] of rbacRoutes) {
      expectJsonError(await anon.request(method, path, { data }), 401);
      expectJsonError(await employee.request(method, path, { data }), 403);
    }

    // AC-64: seeded six template slots exact values and ordering.
    const initialList = expectJsonContent(await manager.get("/api/week-template"), 200);
    const initialSlots = initialList.slots as Array<Record<string, any>>;
    expect(initialSlots.length, "seeded week template must have six slots").toBe(6);
    const expectedSlots = SEED_TEMPLATE_DEFAULTS.map((item) => ({
      areaId: dir.areaId(item.area),
      areaName: item.area,
      startTime: item.startTime,
      endTime: item.endTime,
      breakMinutes: item.breakMinutes,
      activeDays: [...item.activeDays],
    }));
    for (const expected of expectedSlots) {
      const slot = initialSlots.find((row) => Number(row.areaId) === expected.areaId);
      expect(slot, `template slot for ${expected.areaName}`).toBeTruthy();
      expect(slot!.areaName).toBe(expected.areaName);
      expect(slot!.startTime).toBe(expected.startTime);
      expect(slot!.endTime).toBe(expected.endTime);
      expect(slot!.breakMinutes).toBe(expected.breakMinutes);
      expect(slot!.activeDays).toEqual(expected.activeDays);
      expect(typeof slot!.id).toBe("number");
      expect(typeof slot!.areaColour).toBe("string");
      expect(Object.keys(slot!).sort()).toEqual(
        ["activeDays", "areaColour", "areaId", "areaName", "breakMinutes", "endTime", "id", "startTime"],
      );
    }
    expect(
      initialSlots.map((row) => Number(row.areaId)),
      "GET /api/week-template must order by areaId, startTime, endTime, id",
    ).toEqual([...initialSlots.map((row) => Number(row.areaId))].sort((a, b) => a - b));

    // Validation: unknown keys, invalid area/times/break/activeDays.
    const customArea = await createAreaApi(manager, `Phase15 API Area ${digest}`);
    customAreaId = Number(customArea.id);
    const invalidTemplatePayloads: Array<unknown> = [
      { areaId: customAreaId, startTime: "09:00", endTime: "17:00", breakMinutes: 0, activeDays: ["monday"], extra: true },
      { areaId: 999999, startTime: "09:00", endTime: "17:00", breakMinutes: 0, activeDays: ["monday"] },
      { areaId: customAreaId, startTime: "9:00", endTime: "17:00", breakMinutes: 0, activeDays: ["monday"] },
      { areaId: customAreaId, startTime: "09:00", endTime: "09:00", breakMinutes: 0, activeDays: ["monday"] },
      { areaId: customAreaId, startTime: "09:00", endTime: "17:00", breakMinutes: 480, activeDays: ["monday"] },
      { areaId: customAreaId, startTime: "09:00", endTime: "17:00", breakMinutes: -1, activeDays: ["monday"] },
      { areaId: customAreaId, startTime: "09:00", endTime: "17:00", breakMinutes: 0, activeDays: [] },
      { areaId: customAreaId, startTime: "09:00", endTime: "17:00", breakMinutes: 0, activeDays: ["Monday"] },
      { areaId: customAreaId, startTime: "09:00", endTime: "17:00", breakMinutes: 0, activeDays: ["monday", "monday"] },
      { areaId: customAreaId, startTime: "09:00", endTime: "17:00", breakMinutes: 0, activeDays: ["funday"] },
      { areaId: customAreaId, startTime: "09:00", endTime: "17:00", breakMinutes: 0, activeDays: "monday" },
    ];
    for (const data of invalidTemplatePayloads) {
      expectJsonError(await manager.post("/api/week-template", { data }), 400);
    }
    expectJsonError(await manager.post("/api/week-template", { data: "{" }), 400);

    // Create/normalize/update/delete template slot.
    const createSlotRes = await manager.post("/api/week-template", {
      data: {
        areaId: customAreaId,
        startTime: "08:30",
        endTime: "13:15",
        breakMinutes: 15,
        activeDays: ["friday", "monday"],
      },
    });
    const createdSlot = expectJsonContent(createSlotRes, 201).slot as Record<string, any>;
    const customSlotId = Number(createdSlot.id);
    expect(createdSlot).toMatchObject({
      areaId: customAreaId,
      areaName: customArea.name,
      startTime: "08:30",
      endTime: "13:15",
      breakMinutes: 15,
      activeDays: ["monday", "friday"],
    });
    const listWithCustom = expectJsonContent(await manager.get("/api/week-template"), 200).slots as Array<
      Record<string, any>
    >;
    expect(listWithCustom).toHaveLength(7);
    expect(Number(listWithCustom[listWithCustom.length - 1].id), "custom slot ordered last for highest areaId").toBe(
      customSlotId,
    );

    const patchedSlot = expectJsonContent(
      await manager.patch(`/api/week-template/${customSlotId}`, {
        data: { endTime: "14:00", activeDays: ["wednesday"] },
      }),
      200,
    ).slot as Record<string, any>;
    expect(patchedSlot).toMatchObject({
      id: customSlotId,
      endTime: "14:00",
      activeDays: ["wednesday"],
    });
    const unchanged = expectJsonContent(
      await manager.patch(`/api/week-template/${customSlotId}`, { data: {} }),
      200,
    ).slot as Record<string, any>;
    expect(unchanged.endTime).toBe("14:00");
    expectJsonError(
      await manager.patch(`/api/week-template/${customSlotId}`, { data: { breakMinutes: 999 } }),
      400,
    );
    expectJsonError(
      await manager.patch(`/api/week-template/${customSlotId}`, { data: { unknown: 1 } }),
      400,
    );
    expectJsonError(await manager.patch("/api/week-template/abc", { data: {} }), 400);
    expectJsonError(await manager.patch("/api/week-template/999999", { data: {} }), 404);

    const deletedSlot = expectJsonContent(
      await manager.delete(`/api/week-template/${customSlotId}`),
      200,
    );
    expect(deletedSlot).toEqual({ ok: true, deletedSlotId: customSlotId });
    expectJsonError(await manager.delete(`/api/week-template/${customSlotId}`), 404);
    expectJsonError(await manager.delete("/api/week-template/abc"), 400);

    // Area deletion removes its template slots in the same delete and preserves shape.
    const areaWithSlot = await createAreaApi(manager, `Phase15 API Area Slot ${digest}`);
    areaWithSlotId = Number(areaWithSlot.id);
    const areaSlot = expectJsonContent(
      await manager.post("/api/week-template", {
        data: {
          areaId: areaWithSlotId,
          startTime: "10:00",
          endTime: "12:00",
          activeDays: ["tuesday"],
        },
      }),
      201,
    ).slot as Record<string, any>;
    const deleteAreaRes = await manager.delete(`/api/areas/${areaWithSlotId}`);
    const deleteAreaBody = expectJsonContent(deleteAreaRes, 200);
    expect(deleteAreaBody).toMatchObject({
      ok: true,
      deletedAreaId: areaWithSlotId,
      replacementAreaId: null,
      moved: { staffCount: 0, shiftCount: 0, clockSessionCount: 0, timesheetEntryCount: 0 },
    });
    areaWithSlotId = null;
    const afterAreaDelete = expectJsonContent(await manager.get("/api/week-template"), 200).slots as Array<
      Record<string, any>
    >;
    expect(afterAreaDelete.some((slot) => Number(slot.id) === Number(areaSlot.id))).toBe(false);
    expect(afterAreaDelete).toHaveLength(6);

    // AC-65: load-defaults validation + seeded expansion + overslaan/dedupe.
    const loadWeek = weekStartOf("2028-02-15");
    expectJsonError(
      await manager.post("/api/schedule/load-defaults", {
        data: { weekStart: addDays(loadWeek, 1), locationId: seededLocation },
      }),
      400,
    );
    expectJsonError(
      await manager.post("/api/schedule/load-defaults", {
        data: { weekStart: loadWeek, locationId: 999999 },
      }),
      400,
    );
    expectJsonError(
      await manager.post("/api/schedule/load-defaults", {
        data: { weekStart: loadWeek, locationId: seededLocation, extra: true },
      }),
      400,
    );
    const loadLocation = await createTemporaryLocation(manager, "Phase15 Load Location");
    loadLocationId = Number(loadLocation.id);
    tempLocationIds.push(loadLocationId);
    const loadRes = await manager.post("/api/schedule/load-defaults", {
      data: { weekStart: loadWeek, locationId: loadLocationId },
    });
    const loadBody = expectJsonContent(loadRes, 200);
    expect(loadBody.createdCount, "six default slots expand to 36 weekday shifts").toBe(36);
    expect(loadBody.skippedCount).toBe(0);
    const loadedShifts = loadBody.shifts as Array<Record<string, any>>;
    expect(loadedShifts).toHaveLength(36);
    for (const shift of loadedShifts) {
      expect(shift.employeeId).toBeNull();
      expect(shift.status).toBe("draft");
      expect(shift.notes).toBe("");
      expect(Number(shift.locationId)).toBe(loadLocationId);
      createdShiftIds.push(shift.id);
    }
    expect(new Set(loadedShifts.map((shift) => shift.id)).size).toBe(36);
    const repeatLoad = expectJsonContent(
      await manager.post("/api/schedule/load-defaults", {
        data: { weekStart: loadWeek, locationId: loadLocationId },
      }),
      200,
    );
    expect(repeatLoad).toMatchObject({ createdCount: 0, skippedCount: 36, shifts: [] });

    // AC-65: copy-week validation, empty transaction, slots/assigned modes.
    const copyWeek = weekStartOf("2028-05-17");
    expectJsonError(
      await manager.post("/api/schedule/copy-week", {
        data: { weekStart: copyWeek, locationId: seededLocation, mode: "nope" },
      }),
      400,
    );
    expectJsonError(
      await manager.post("/api/schedule/copy-week", {
        data: { weekStart: addDays(copyWeek, 2), locationId: seededLocation, mode: "slots" },
      }),
      400,
    );
    expectJsonError(
      await manager.post("/api/schedule/copy-week", {
        data: { weekStart: copyWeek, locationId: 999999, mode: "slots" },
      }),
      400,
    );
    const copyLocation = await createTemporaryLocation(manager, "Phase15 Copy Location");
    copyLocationId = Number(copyLocation.id);
    tempLocationIds.push(copyLocationId);
    const emptyCopy = expectJsonContent(
      await manager.post("/api/schedule/copy-week", {
        data: { weekStart: copyWeek, locationId: copyLocationId, mode: "slots" },
      }),
      200,
    );
    expect(emptyCopy).toEqual({
      mode: "slots",
      createdCount: 0,
      skippedExistingCount: 0,
      created: [],
      unassigned: [],
    });

    const sourceAssigned = await createShift(manager, dir, "owen@kestrel.test", {
      date: addDays(copyWeek, -7),
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 15,
      notes: "Phase15 copy assigned source",
      locationId: copyLocationId,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "published",
    });
    createdShiftIds.push(sourceAssigned.id);
    const sourceOpen = await createShift(manager, dir, null, {
      date: addDays(copyWeek, -6),
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      notes: "Phase15 copy open source",
      locationId: copyLocationId,
      areaId: dir.areaId("Retail"),
      status: "draft",
    });
    createdShiftIds.push(sourceOpen.id);

    const slotsCopy = expectJsonContent(
      await manager.post("/api/schedule/copy-week", {
        data: { weekStart: copyWeek, locationId: copyLocationId, mode: "slots" },
      }),
      200,
    );
    expect(slotsCopy.mode).toBe("slots");
    expect(slotsCopy.createdCount).toBe(2);
    expect(slotsCopy.skippedExistingCount).toBe(0);
    expect(slotsCopy.unassigned).toEqual([]);
    const slotsCreated = slotsCopy.created as Array<Record<string, any>>;
    expect(slotsCreated).toHaveLength(2);
    for (const copied of slotsCreated) {
      expect(copied.employeeId).toBeNull();
      expect(copied.status).toBe("draft");
      expect(Number(copied.locationId)).toBe(copyLocationId);
      createdShiftIds.push(copied.id);
    }
    const copiedAssigned = slotsCreated.find(
      (shift) => Number(shift.areaId) === dir.areaId("Manager/Supervisor"),
    )!;
    expect(copiedAssigned).toMatchObject({
      date: addDays(copyWeek, -7 + 7),
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 15,
      notes: "Phase15 copy assigned source",
    });
    const repeatSlotsCopy = expectJsonContent(
      await manager.post("/api/schedule/copy-week", {
        data: { weekStart: copyWeek, locationId: copyLocationId, mode: "slots" },
      }),
      200,
    );
    expect(repeatSlotsCopy).toMatchObject({
      createdCount: 0,
      skippedExistingCount: 2,
      created: [],
    });

    // Assigned mode: conflict becomes unassigned with exact summary; non-conflict keeps employee.
    const assignedWeek = weekStartOf("2028-08-15");
    const assignedPrev = addDays(assignedWeek, -7);
    const conflictSource = await createShift(manager, dir, "owen@kestrel.test", {
      date: assignedPrev,
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 assigned conflict source",
      locationId: copyLocationId,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "published",
    });
    createdShiftIds.push(conflictSource.id);
    const keepSource = await createShift(manager, dir, "tessa@kestrel.test", {
      date: addDays(assignedPrev, 1),
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      notes: "Phase15 assigned keep source",
      locationId: copyLocationId,
      areaId: dir.areaId("Guest Experience"),
      status: "draft",
    });
    createdShiftIds.push(keepSource.id);
    const existingTarget = await createShift(manager, dir, "owen@kestrel.test", {
      date: assignedWeek,
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      notes: "Phase15 existing target",
      locationId: copyLocationId,
      areaId: dir.areaId("Retail"),
      status: "published",
    });
    createdShiftIds.push(existingTarget.id);
    const assignedCopy = expectJsonContent(
      await manager.post("/api/schedule/copy-week", {
        data: { weekStart: assignedWeek, locationId: copyLocationId, mode: "assigned" },
      }),
      200,
    );
    expect(assignedCopy.mode).toBe("assigned");
    expect(assignedCopy.createdCount).toBe(2);
    expect(assignedCopy.skippedExistingCount).toBe(0);
    const assignedCreated = assignedCopy.created as Array<Record<string, any>>;
    for (const shift of assignedCreated) createdShiftIds.push(shift.id);
    const conflictCopy = assignedCreated.find(
      (shift) => shift.notes === "Phase15 assigned conflict source",
    )!;
    expect(conflictCopy.employeeId).toBeNull();
    const keepCopy = assignedCreated.find((shift) => shift.notes === "Phase15 assigned keep source")!;
    expect(Number(keepCopy.employeeId)).toBe(dir.staffId("tessa@kestrel.test"));
    expect(assignedCopy.unassigned).toHaveLength(1);
    expect(assignedCopy.unassigned[0]).toMatchObject({
      sourceShiftId: conflictSource.id,
      date: assignedWeek,
      employeeId: dir.staffId("owen@kestrel.test"),
      reason: "conflict",
    });
    expect(String(assignedCopy.unassigned[0].employeeName)).toMatch(/Owen/i);

    // AC-66: clone route contract/shape and unchanged source behavior.
    const cloneSource = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2028-11-08",
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 20,
      notes: "Phase15 clone source notes",
      locationId: seededLocation,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "published",
    });
    createdShiftIds.push(cloneSource.id);
    expectJsonError(await manager.post("/api/shifts/abc/clone", { data: {} }), 400);
    expectJsonError(await manager.post("/api/shifts/999999/clone", { data: {} }), 404);
    expectJsonError(
      await manager.post(`/api/shifts/${cloneSource.id}/clone`, { data: { employeeId: 1 } }),
      400,
    );
    expectJsonError(
      await manager.post(`/api/shifts/${cloneSource.id}/clone`, { data: "{" }),
      400,
    );
    const cloneRes = await manager.post(`/api/shifts/${cloneSource.id}/clone`, { data: {} });
    const cloneBody = expectJsonContent(cloneRes, 201);
    expect(cloneBody.warnings).toEqual([]);
    const clone = cloneBody.shift as Record<string, any>;
    createdShiftIds.push(clone.id);
    expect(Number(clone.id)).not.toBe(cloneSource.id);
    expect(clone).toMatchObject({
      date: cloneSource.date,
      areaId: cloneSource.areaId,
      locationId: cloneSource.locationId,
      startTime: cloneSource.startTime,
      endTime: cloneSource.endTime,
      breakMinutes: cloneSource.breakMinutes,
      notes: cloneSource.notes,
      employeeId: null,
      status: "draft",
    });
    const unchangedSource = expectJsonContent(
      await manager.get(`/api/shifts/${cloneSource.id}`),
      200,
    ).shift as Record<string, any>;
    expect(unchangedSource.employeeId).toBe(dir.staffId("owen@kestrel.test"));
    expect(unchangedSource.status).toBe("published");
    const managerSchedule = expectJsonContent(
      await manager.get(`/api/schedule?weekStart=${weekStartOf(cloneSource.date)}&locationId=${seededLocation}`),
      200,
    );
    const scheduleClone = (managerSchedule.shifts as Array<Record<string, any>>).find(
      (shift) => Number(shift.id) === Number(clone.id),
    );
    expect(scheduleClone, "manager schedule must include clone").toBeTruthy();
    expect(typeof scheduleClone!.hasLinkedTimesheets).toBe("boolean");
    expect(scheduleClone!.hasLinkedTimesheets).toBe(false);

    // AC-68: publish-all validation + omitted mode is the assigned-only safe path.
    const publishWeek = weekStartOf("2028-12-12");
    expectJsonError(
      await manager.post("/api/shifts/publish-all", {
        data: { weekStart: publishWeek, locationId: loadLocationId, mode: "bogus" },
      }),
      400,
    );
    expectJsonError(
      await manager.post("/api/shifts/publish-all", {
        data: { weekStart: publishWeek, locationId: loadLocationId, mode: null },
      }),
      400,
    );
    expectJsonError(
      await manager.post("/api/shifts/publish-all", {
        data: { weekStart: addDays(publishWeek, 1), locationId: loadLocationId },
      }),
      400,
    );
    const publishAssigned = await createShift(manager, dir, "owen@kestrel.test", {
      date: publishWeek,
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 publish assigned",
      locationId: loadLocationId,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "draft",
    });
    createdShiftIds.push(publishAssigned.id);
    const publishOpen = await createShift(manager, dir, null, {
      date: addDays(publishWeek, 1),
      startTime: "10:00",
      endTime: "12:00",
      breakMinutes: 0,
      notes: "Phase15 publish unassigned",
      locationId: loadLocationId,
      areaId: dir.areaId("Retail"),
      status: "draft",
    });
    createdShiftIds.push(publishOpen.id);
    const publishRes = await manager.post("/api/shifts/publish-all", {
      data: { weekStart: publishWeek, locationId: loadLocationId },
    });
    const publishBody = expectJsonContent(publishRes, 200);
    expect(publishBody).toMatchObject({
      mode: "assigned",
      published: 1,
      warnings: [],
      assignedPublished: 1,
      openPublished: 0,
      unassignedDeleted: 0,
      unassignedRemaining: 1,
    });
    expect((publishBody.shifts as Array<Record<string, any>>).map((shift) => Number(shift.id))).toEqual([
      Number(publishAssigned.id),
    ]);
    expect(
      expectJsonContent(await manager.get(`/api/shifts/${publishAssigned.id}`), 200).shift.status,
    ).toBe("published");
    expect(expectJsonContent(await manager.get(`/api/shifts/${publishOpen.id}`), 200).shift.status).toBe(
      "draft",
    );
  } finally {
    if (customAreaId) await cleanupTemplateSlots(manager, customAreaId);
    if (areaWithSlotId) await cleanupTemplateSlots(manager, areaWithSlotId);
    await deleteAreaQuietly(manager, customAreaId);
    await deleteAreaQuietly(manager, areaWithSlotId);
    await cleanupShifts(manager, createdShiftIds);
    for (const id of tempLocationIds) await deleteLocationQuietly(manager, id);
  }
});

test("AC-64 UI desktop 1280: toolbar/Manage shift areas Week template dialog CRUD, validation, persistence, Cancel/Escape/backdrop no-write and focus", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const weekStart = weekStartOf("2030-01-14");
  const locationKp = dir.locationId("Digipark Sydney");
  const digest = uniqueSuffix();
  const customAreaName = `Phase15 UI Area ${digest}`;
  let customAreaId: number | null = null;
  try {
    const customArea = await createAreaApi(manager, customAreaName);
    customAreaId = Number(customArea.id);
    await page.setViewportSize(DESKTOP);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await gotoSchedule(page, weekStart, locationKp);
    await expectNoHorizontalOverflow(page, "desktop schedule before template dialog");

    const trigger = page.locator('[data-testid="week-template-button"]');
    await expect(trigger).toBeVisible();
    await expect(trigger).toHaveAccessibleName(/^Week template$/i);

    // Manage shift areas panel exposes the second Week template entry.
    await page.getByRole("button", { name: /^Manage shift areas$/i }).click();
    const manageTemplate = page.locator('[data-testid="manage-week-template-button"]');
    await expect(manageTemplate).toBeVisible();
    await expect(manageTemplate).toHaveAccessibleName(/^Week template$/i);
    await manageTemplate.click();
    const fromManageDialog = page.getByRole("dialog", { name: /^Week template$/i });
    await expect(fromManageDialog).toBeVisible();
    await fromManageDialog.locator('[data-testid="week-template-close"]').click();
    await expect(fromManageDialog).toBeHidden();

    // Open from toolbar and assert seeded list content.
    await trigger.click();
    const dialog = page.locator('[data-testid="week-template-dialog"]');
    await expect(dialog).toBeVisible();
    await expect(page.getByRole("dialog", { name: /^Week template$/i })).toBeVisible();
    await expectNoHorizontalOverflow(page, "desktop template dialog");
    expect(await dialog.locator('[data-testid="week-template-slot"]').count()).toBe(6);
    await expect(dialog.locator('[data-testid="week-template-slot-list"]')).toBeVisible();
    const retailRow = slotRow(page, "Retail");
    await expect(retailRow).toHaveAttribute("data-slot-id", /\d+/);
    await expect(retailRow).toHaveAttribute("data-area-id", String(dir.areaId("Retail")));
    await expect(retailRow.locator('[data-testid="week-template-slot-area"]')).toHaveText("Retail");
    await expect(retailRow.locator('[data-testid="week-template-slot-time"]')).toHaveText("09:00–17:00");
    await expect(retailRow.locator('[data-testid="week-template-slot-break"]')).toHaveText("30 min break");
    await expect(retailRow.locator('[data-testid="week-template-slot-days"]')).toHaveText(
      "Mon, Tue, Wed, Thu, Fri, Sat, Sun",
    );

    const writes: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/week-template") && req.method() !== "GET") {
        writes.push(`${req.method()} ${req.url()}`);
      }
    });

    // Add a slot on the custom area.
    await dialog.locator('[data-testid="add-template-slot"]').click();
    const form = dialog.locator('[data-testid="week-template-form"]');
    await expect(form).toBeVisible();
    await expect(form.getByRole("heading", { name: /^Add template slot$/i })).toBeVisible();
    await form.getByLabel(/^Area$/i).selectOption({ label: customAreaName });
    await form.getByLabel(/^Start time$/i).fill("08:30");
    await form.getByLabel(/^End time$/i).fill("13:15");
    await form.getByLabel(/^Unpaid break \(minutes\)$/i).fill("15");
    await expect(form.getByText(/Active days/i).first()).toBeVisible();
    await form.getByRole("checkbox", { name: /^Monday$/i }).check();
    await form.getByRole("checkbox", { name: /^Friday$/i }).check();
    const [createRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith("/api/week-template") && res.request().method() === "POST",
      ),
      form.getByRole("button", { name: /^Save slot$/i }).click(),
    ]);
    expect(createRes.status()).toBe(201);
    await expect(form).toHaveCount(0);
    await expect(dialog.getByRole("status")).toContainText(/saved|added|updated|deleted/i);
    const customRow = slotRow(page, customAreaName);
    await expect(customRow).toBeVisible();
    await expect(customRow.locator('[data-testid="week-template-slot-time"]')).toHaveText("08:30–13:15");
    await expect(customRow.locator('[data-testid="week-template-slot-break"]')).toHaveText("15 min break");
    await expect(customRow.locator('[data-testid="week-template-slot-days"]')).toHaveText("Mon, Fri");

    // Validation renders role=alert and does not create a row.
    await dialog.locator('[data-testid="add-template-slot"]').click();
    await expect(form).toBeVisible();
    await form.getByLabel(/^Area$/i).selectOption({ label: customAreaName });
    await form.getByLabel(/^Start time$/i).fill("14:00");
    await form.getByLabel(/^End time$/i).fill("09:00");
    await form.getByLabel(/^Unpaid break \(minutes\)$/i).fill("0");
    await form.getByRole("checkbox", { name: /^Monday$/i }).check();
    await form.getByRole("button", { name: /^Save slot$/i }).click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    expect(await dialog.locator('[data-testid="week-template-slot"]').count()).toBe(7);
    await form.getByRole("button", { name: /^Cancel$/i }).click();
    await expect(form).toHaveCount(0);

    // Edit the custom slot.
    await customRow.getByRole("button", { name: /^Edit slot$/i }).click();
    await expect(form).toBeVisible();
    await expect(form.getByRole("heading", { name: /^Edit template slot$/i })).toBeVisible();
    await form.getByLabel(/^End time$/i).fill("14:00");
    const [patchRes] = await Promise.all([
      page.waitForResponse(
        (res) => /\/api\/week-template\/\d+$/.test(new URL(res.url()).pathname) && res.request().method() === "PATCH",
      ),
      form.getByRole("button", { name: /^Save slot$/i }).click(),
    ]);
    expect(patchRes.status()).toBe(200);
    await expect(slotRow(page, customAreaName).locator('[data-testid="week-template-slot-time"]')).toHaveText(
      "08:30–14:00",
    );

    // Persistence across reload.
    await dialog.locator('[data-testid="week-template-close"]').click();
    await expect(dialog).toBeHidden();
    await page.reload();
    await expect(page.locator('[data-testid="schedule-toolbar"]')).toBeVisible();
    await trigger.click();
    await expect(slotRow(page, customAreaName)).toBeVisible();
    await expect(slotRow(page, customAreaName).locator('[data-testid="week-template-slot-time"]')).toHaveText(
      "08:30–14:00",
    );

    // Cancel/Close/Escape/backdrop produce zero write requests and restore focus.
    writes.length = 0;
    await dialog.locator('[data-testid="add-template-slot"]').click();
    await expect(form).toBeVisible();
    await form.getByLabel(/^Start time$/i).fill("11:00");
    await form.getByRole("button", { name: /^Cancel$/i }).click();
    await expect(form).toHaveCount(0);
    await page.waitForTimeout(250);
    expect(writes, "Cancel form must not write").toEqual([]);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await page.waitForTimeout(250);
    expect(writes, "Escape must not write").toEqual([]);

    await trigger.click();
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box, "template dialog must have a bounding box").not.toBeNull();
    await page.mouse.click(8, 8);
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await page.waitForTimeout(250);
    expect(writes, "backdrop click must not write").toEqual([]);

    // Delete the custom slot from the row.
    await trigger.click();
    const rowToDelete = slotRow(page, customAreaName);
    const [deleteRes] = await Promise.all([
      page.waitForResponse(
        (res) => /\/api\/week-template\/\d+$/.test(new URL(res.url()).pathname) && res.request().method() === "DELETE",
      ),
      rowToDelete.getByRole("button", { name: /^Delete slot$/i }).click(),
    ]);
    expect(deleteRes.status()).toBe(200);
    await expect(slotRow(page, customAreaName)).toHaveCount(0);
    await expect(dialog.getByRole("status")).toContainText(/saved|added|updated|deleted/i);
    await dialog.locator('[data-testid="week-template-close"]').click();
    await expect(dialog).toBeHidden();
  } finally {
    if (customAreaId) {
      await cleanupTemplateSlots(manager, customAreaId);
      await deleteAreaQuietly(manager, customAreaId);
    }
  }
});

test("AC-65 UI desktop 1280: empty-week banner, Load default shifts dedupe, Copy previous week modes/conflicts and no auto-populate", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const digest = uniqueSuffix();
  const createdShiftIds: Array<number | string> = [];
  const tempLocationIds: number[] = [];
  const loadWeek = weekStartOf("2031-02-11");
  const copyWeek = weekStartOf("2031-05-13");
  const assignedWeek = weekStartOf("2031-08-12");
  try {
    const tempLocation = await createTemporaryLocation(manager, `Phase15 Load UI ${digest}`);
    const locationId = Number(tempLocation.id);
    tempLocationIds.push(locationId);

    // Previous-week sources for copy flows.
    const copySourceAssigned = await createShift(manager, dir, "owen@kestrel.test", {
      date: addDays(copyWeek, -7),
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 UI copy assigned",
      locationId,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "published",
    });
    createdShiftIds.push(copySourceAssigned.id);
    const copySourceOpen = await createShift(manager, dir, null, {
      date: addDays(copyWeek, -6),
      startTime: "10:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 UI copy open",
      locationId,
      areaId: dir.areaId("Retail"),
      status: "published",
    });
    createdShiftIds.push(copySourceOpen.id);

    const assignedSourceConflict = await createShift(manager, dir, "owen@kestrel.test", {
      date: addDays(assignedWeek, -7),
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 UI assigned conflict",
      locationId,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "published",
    });
    createdShiftIds.push(assignedSourceConflict.id);
    const assignedSourceKeep = await createShift(manager, dir, "tessa@kestrel.test", {
      date: addDays(assignedWeek, -6),
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      notes: "Phase15 UI assigned keep",
      locationId,
      areaId: dir.areaId("Guest Experience"),
      status: "draft",
    });
    createdShiftIds.push(assignedSourceKeep.id);
    const targetConflict = await createShift(manager, dir, "owen@kestrel.test", {
      date: assignedWeek,
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      notes: "Phase15 UI target conflict",
      locationId,
      areaId: dir.areaId("Retail"),
      status: "published",
    });
    createdShiftIds.push(targetConflict.id);

    await page.setViewportSize(DESKTOP);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await gotoSchedule(page, loadWeek, locationId);
    await expectNoHorizontalOverflow(page, "desktop empty schedule week");

    // Empty-week banner with both actions and target location.
    const banner = page.locator('[data-testid="empty-week-banner"]');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText(/no shifts/i);
    await expect(banner.locator('[data-testid="empty-week-target-location"]')).toContainText(
      tempLocation.name,
    );
    await expect(page.locator('[data-testid="load-default-shifts-button"]')).toBeVisible();
    await expect(page.locator('[data-testid="load-default-shifts-button"]')).toHaveAccessibleName(
      /^Load default shifts$/i,
    );
    await expect(page.locator('[data-testid="copy-previous-week-button"]')).toHaveAccessibleName(
      /^Copy previous week$/i,
    );
    await expect(banner.locator('[data-testid="empty-week-load-defaults-button"]')).toHaveAccessibleName(
      /^Load default shifts$/i,
    );
    await expect(banner.locator('[data-testid="empty-week-copy-previous-week-button"]')).toHaveAccessibleName(
      /^Copy previous week$/i,
    );

    // Load default shifts immediate POST, exact body, 36 shifts, $0.00/0.00 hrs.
    const [loadRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith("/api/schedule/load-defaults") && res.request().method() === "POST",
      ),
      page.locator('[data-testid="load-default-shifts-button"]').click(),
    ]);
    expect(loadRes.status()).toBe(200);
    expect(loadRes.request().postDataJSON()).toEqual({ weekStart: loadWeek, locationId });
    const loadedBody = await loadRes.json();
    for (const shift of (loadedBody.shifts as Array<Record<string, any>>) ?? []) {
      createdShiftIds.push(shift.id);
    }
    const status = page.locator('[data-testid="schedule-action-status"]');
    await expect(status).toBeVisible();
    await expect(status).toHaveAttribute("role", "status");
    await expect(status).toContainText(/created 36/i);
    await expect(status).toContainText(/skipped 0/i);
    await expect(page.locator('[data-testid="weekly-cost"]')).toHaveText("$0.00");
    const employeeHours = page.locator('[data-testid="employee-hours"]');
    expect(await employeeHours.count()).toBeGreaterThan(0);
    for (const text of await employeeHours.allInnerTexts()) {
      expect(text.replace(/\s+/g, " ").trim()).toMatch(/^0\.00 hrs$/i);
    }
    await expect(page.locator('[data-testid="shift-block"]')).toHaveCount(36);

    // Repeated load creates zero and reports skipped 36.
    const [repeatRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith("/api/schedule/load-defaults") && res.request().method() === "POST",
      ),
      page.locator('[data-testid="load-default-shifts-button"]').click(),
    ]);
    expect(repeatRes.status()).toBe(200);
    await expect(status).toContainText(/created 0/i);
    await expect(status).toContainText(/skipped 36/i);
    await expect(page.locator('[data-testid="shift-block"]')).toHaveCount(36);

    // Navigating to another empty week never auto-populates.
    const loadRequests: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/schedule/load-defaults") && req.method() === "POST") {
        loadRequests.push(req.url());
      }
    });
    const nextWeek = addDays(loadWeek, 7);
    await gotoSchedule(page, nextWeek, locationId);
    await expect(page.locator('[data-testid="empty-week-banner"]')).toBeVisible();
    await expect(page.locator('[data-testid="shift-block"]')).toHaveCount(0);
    await page.waitForTimeout(300);
    expect(loadRequests, "week navigation must not auto-create shifts").toEqual([]);

    // All locations: actions target the default/first location, never all locations.
    await gotoSchedule(page, nextWeek);
    await expect(page.locator('[data-testid="empty-week-banner"]')).toBeVisible();
    await expect(
      page.locator('[data-testid="empty-week-target-location"]'),
    ).toContainText("Digipark Sydney");
    let interceptedBody: Record<string, unknown> | null = null;
    await page.route("**/api/schedule/load-defaults", async (route) => {
      interceptedBody = route.request().postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ createdCount: 0, skippedCount: 0, shifts: [] }),
      });
    });
    await page.locator('[data-testid="load-default-shifts-button"]').click();
    await expect.poll(() => interceptedBody).not.toBeNull();
    expect(interceptedBody).toEqual({
      weekStart: nextWeek,
      locationId: dir.locationId("Digipark Sydney"),
    });
    await page.unroute("**/api/schedule/load-defaults");

    // Copy previous week dialog: radios/default/target, no request before confirm,
    // Cancel/Escape/backdrop zero-request, slots mode.
    await gotoSchedule(page, copyWeek, locationId);
    await expect(page.locator('[data-testid="empty-week-banner"]')).toBeVisible();
    const copyRequests: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/schedule/copy-week") && req.method() === "POST") {
        copyRequests.push(req.url());
      }
    });
    const copyTrigger = page.locator('[data-testid="copy-previous-week-button"]');
    const copyDialog = page.locator('[data-testid="copy-week-dialog"]');
    await copyTrigger.click();
    await expect(copyDialog).toBeVisible();
    await expect(page.getByRole("dialog", { name: /^Copy previous week$/i })).toBeVisible();
    const slotsRadio = copyDialog.getByRole("radio", { name: /Slots only \(Recommended\)/i });
    const assignedRadio = copyDialog.getByRole("radio", { name: /Include assigned staff/i });
    await expect(slotsRadio).toBeChecked();
    await expect(slotsRadio).toHaveAttribute("value", "slots");
    await expect(assignedRadio).toHaveAttribute("value", "assigned");
    await expect(copyDialog.locator('[data-testid="copy-week-target-summary"]')).toContainText(
      tempLocation.name,
    );
    await expect(copyDialog.locator('[data-testid="copy-week-target-summary"]')).toContainText(copyWeek);
    await expect(copyDialog.locator('[data-testid="copy-week-target-summary"]')).toContainText(
      addDays(copyWeek, 6),
    );
    expect(copyRequests).toEqual([]);
    await copyDialog.getByRole("button", { name: /^Cancel$/i }).click();
    await expect(copyDialog).toBeHidden();
    await page.waitForTimeout(200);
    expect(copyRequests, "Cancel must not request").toEqual([]);
    await copyTrigger.click();
    await expect(copyDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(copyDialog).toBeHidden();
    await copyTrigger.click();
    await expect(copyDialog).toBeVisible();
    await page.mouse.click(8, 8);
    await expect(copyDialog).toBeHidden();
    await page.waitForTimeout(200);
    expect(copyRequests, "Escape/backdrop must not request").toEqual([]);

    await copyTrigger.click();
    await expect(copyDialog).toBeVisible();
    const [copyRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith("/api/schedule/copy-week") && res.request().method() === "POST",
      ),
      copyDialog.getByRole("button", { name: /^Confirm copy$/i }).click(),
    ]);
    expect(copyRes.status()).toBe(200);
    expect(copyRes.request().postDataJSON()).toEqual({
      weekStart: copyWeek,
      locationId,
      mode: "slots",
    });
    const copyBody = await copyRes.json();
    for (const shift of (copyBody.created as Array<Record<string, any>>) ?? []) {
      createdShiftIds.push(shift.id);
    }
    await expect(copyDialog).toBeHidden();
    await expect(page.locator('[data-testid="schedule-action-status"]')).toContainText(/created 2/i);
    await expect(page.locator('[data-testid="schedule-action-status"]')).toContainText(/skipped 0/i);
    for (const shift of (copyBody.created as Array<Record<string, any>>) ?? []) {
      const card = page.locator(`[data-testid="shift-block"][data-shift-id="${shift.id}"]`);
      await expect(card).toBeVisible();
      await expect(card).toHaveAttribute("data-status", "draft");
      await expect(card).toHaveAttribute("data-empty-slot", "true");
    }
    await expect(page.locator('[data-testid="weekly-cost"]')).toHaveText("$0.00");

    // Assigned mode with conflict summary and skip-existing semantics.
    await gotoSchedule(page, assignedWeek, locationId);
    await expect(page.locator('[data-testid="copy-previous-week-button"]')).toBeVisible();
    await page.locator('[data-testid="copy-previous-week-button"]').click();
    await expect(copyDialog).toBeVisible();
    await copyDialog.getByRole("radio", { name: /Include assigned staff/i }).check();
    const [assignedRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith("/api/schedule/copy-week") && res.request().method() === "POST",
      ),
      copyDialog.getByRole("button", { name: /^Confirm copy$/i }).click(),
    ]);
    expect(assignedRes.status()).toBe(200);
    expect(assignedRes.request().postDataJSON()).toEqual({
      weekStart: assignedWeek,
      locationId,
      mode: "assigned",
    });
    const assignedBody = await assignedRes.json();
    for (const shift of (assignedBody.created as Array<Record<string, any>>) ?? []) {
      createdShiftIds.push(shift.id);
    }
    await expect(copyDialog).toBeHidden();
    const assignedStatus = page.locator('[data-testid="schedule-action-status"]');
    await expect(assignedStatus).toContainText(/created 2/i);
    await expect(assignedStatus).toContainText(/skipped 0/i);
    await expect(assignedStatus).toContainText(/unassigned/i);
    await expect(assignedStatus).toContainText(/Owen/i);
    await expect(assignedStatus).toContainText(/conflict/i);
  } finally {
    await cleanupShifts(manager, createdShiftIds);
    for (const id of tempLocationIds) await deleteLocationQuietly(manager, id);
  }
});

test("AC-66/AC-67 UI desktop 1280: empty-slot visuals, one-click clone every card type, draft quick Delete/guards/errors, compact actions, card body Edit and drag-drop/Assign regression", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const digest = uniqueSuffix();
  const weekStart = weekStartOf("2031-11-12");
  const createdShiftIds: Array<number | string> = [];
  const cloneIds: number[] = [];
  const tempLocationIds: number[] = [];
  let linkedEntryId: number | null = null;
  try {
    const tempLocation = await createTemporaryLocation(manager, `Phase15 Cards UI ${digest}`);
    const locationId = Number(tempLocation.id);
    tempLocationIds.push(locationId);
    const areaManager = dir.areaId("Manager/Supervisor");
    const areaGuest = dir.areaId("Guest Experience");
    const areaRetail = dir.areaId("Retail");
    const areaReception = dir.areaId("Reception and 7D Cinema");

    const publishedAssigned = await createShift(manager, dir, "owen@kestrel.test", {
      date: weekStart,
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 UI published assigned",
      locationId,
      areaId: areaManager,
      status: "published",
    });
    createdShiftIds.push(publishedAssigned.id);
    const draftAssigned = await createShift(manager, dir, "tessa@kestrel.test", {
      date: addDays(weekStart, 1),
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 UI draft assigned",
      locationId,
      areaId: areaGuest,
      status: "draft",
    });
    createdShiftIds.push(draftAssigned.id);
    const emptyDraft = await createShift(manager, dir, null, {
      date: addDays(weekStart, 2),
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 UI empty draft",
      locationId,
      areaId: areaRetail,
      status: "draft",
    });
    createdShiftIds.push(emptyDraft.id);
    const publishedOpen = await createShift(manager, dir, null, {
      date: addDays(weekStart, 3),
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 UI published open",
      locationId,
      areaId: areaRetail,
      status: "published",
    });
    createdShiftIds.push(publishedOpen.id);
    const linkedDraft = await createShift(manager, dir, "nadia@kestrel.test", {
      date: addDays(weekStart, 4),
      startTime: "14:00",
      endTime: "16:00",
      breakMinutes: 0,
      notes: "Phase15 UI linked draft",
      locationId,
      areaId: areaReception,
      status: "draft",
    });
    createdShiftIds.push(linkedDraft.id);
    linkedEntryId = insertLinkedTimesheetEntry(dir.staffId("nadia@kestrel.test"), linkedDraft.id);

    await page.setViewportSize(DESKTOP);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await gotoSchedule(page, weekStart, locationId);
    await expectNoHorizontalOverflow(page, "desktop schedule with Phase 15 cards");

    const blockFor = (id: number | string) =>
      page.locator(`[data-testid="shift-block"][data-shift-id="${id}"]`);
    const emptyBlock = blockFor(emptyDraft.id);
    await expect(emptyBlock).toBeVisible();
    await expect(emptyBlock).toHaveAttribute("data-empty-slot", "true");
    await expect(emptyBlock).toHaveClass(/hl-sched-block-empty/);
    await expect(emptyBlock).toHaveAttribute("data-status", "draft");
    await expect(emptyBlock).toHaveAttribute("data-open", "true");
    await expect(emptyBlock).toContainText(/Open/);
    const badge = emptyBlock.locator('[data-testid="empty-slot-badge"]');
    await expect(badge).toBeVisible();
    await expect(badge).toHaveText(/Empty slot/i);
    for (const other of [publishedAssigned, draftAssigned, publishedOpen, linkedDraft]) {
      const otherBlock = blockFor(other.id);
      await expect(otherBlock).toBeVisible();
      await expect(otherBlock).not.toHaveAttribute("data-empty-slot", "true");
      await expect(otherBlock).not.toHaveClass(/hl-sched-block-empty/);
    }

    // Computed dashed/distinct styling for empty slots.
    const emptyStyle = await emptyBlock.evaluate((el) => {
      const style = getComputedStyle(el);
      return { borderTopStyle: style.borderTopStyle, backgroundColor: style.backgroundColor };
    });
    expect(emptyStyle.borderTopStyle).toBe("dashed");
    const styleFor = (id: number | string) =>
      blockFor(id).evaluate((el) => {
        const style = getComputedStyle(el);
        return { backgroundColor: style.backgroundColor, borderTopStyle: style.borderTopStyle };
      });
    const draftStyle = await styleFor(draftAssigned.id);
    const publishedStyle = await styleFor(publishedAssigned.id);
    const openStyle = await styleFor(publishedOpen.id);
    expect(emptyStyle.backgroundColor).not.toBe(draftStyle.backgroundColor);
    expect(emptyStyle.backgroundColor).not.toBe(publishedStyle.backgroundColor);
    expect(emptyStyle.backgroundColor).not.toBe(openStyle.backgroundColor);

    // Quick Delete eligibility and button tooltips/aria-labels.
    await expect(blockFor(publishedAssigned.id).locator('[data-testid="delete-shift"]')).toHaveCount(0);
    await expect(blockFor(publishedOpen.id).locator('[data-testid="delete-shift"]')).toHaveCount(0);
    await expect(blockFor(linkedDraft.id).locator('[data-testid="delete-shift"]')).toHaveCount(0);
    await expect(blockFor(emptyDraft.id).locator('[data-testid="delete-shift"]')).toBeVisible();
    await expect(blockFor(draftAssigned.id).locator('[data-testid="delete-shift"]')).toBeVisible();
    for (const id of [publishedAssigned.id, draftAssigned.id, emptyDraft.id, publishedOpen.id, linkedDraft.id]) {
      const block = blockFor(id);
      const copyButton = block.locator('[data-testid="copy-shift"]');
      await expect(copyButton).toBeVisible();
      await expect(copyButton).toHaveAccessibleName(/^Copy$/);
      await expect(copyButton).toHaveAttribute("title", "Copy");
      await expect(copyButton).toHaveAttribute("aria-label", "Copy");
      const assignButton = block.locator('[data-testid="assign-shift"]');
      await expect(assignButton).toBeVisible();
      await expect(assignButton).toHaveAccessibleName(/^Assign$/);
      expect(await assignButton.getAttribute("title")).toBeTruthy();
      const editButton = block.getByRole("button", { name: /^Edit$/ });
      await expect(editButton).toBeVisible();
      expect(await editButton.getAttribute("title")).toBeTruthy();
      const actions = block.locator(".hl-sched-block-actions");
      const actionInfo = await actions.evaluate((el) => ({
        flexWrap: getComputedStyle(el).flexWrap,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
      }));
      expect(actionInfo.flexWrap).toBe("nowrap");
      expect(actionInfo.scrollWidth).toBeLessThanOrEqual(actionInfo.clientWidth + 1);
    }
    const deleteButton = blockFor(emptyDraft.id).locator('[data-testid="delete-shift"]');
    await expect(deleteButton).toHaveAccessibleName(/^Delete$/);
    await expect(deleteButton).toHaveAttribute("title", "Delete");
    await expect(deleteButton).toHaveAttribute("aria-label", "Delete");
    await expectNoHorizontalOverflow(page, "desktop compact shift action rows");

    // Card body opens Edit; action buttons stop propagation.
    await blockFor(publishedAssigned.id).locator(".hl-sched-block-time").click();
    const editDialog = page.getByRole("dialog", { name: /^Edit shift$/i });
    await expect(editDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(editDialog).toBeHidden();
    await blockFor(publishedAssigned.id).getByRole("button", { name: /^Edit$/ }).click();
    await expect(editDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(editDialog).toBeHidden();

    // Cost/hours before cloning.
    const weeklyCostBefore = await page.locator('[data-testid="weekly-cost"]').innerText();
    const owenHoursBefore = await page
      .locator(
        `[data-testid="employee-list-item"][data-employee-id="${dir.staffId("owen@kestrel.test")}"] [data-testid="employee-hours"]`,
      )
      .innerText();

    // One-click clone from every card type.
    const cloneSources = [
      { id: publishedAssigned.id, status: "published" },
      { id: draftAssigned.id, status: "draft" },
      { id: emptyDraft.id, status: "draft" },
      { id: publishedOpen.id, status: "published" },
      { id: linkedDraft.id, status: "draft" },
    ];
    for (const source of cloneSources) {
      const sourceBlock = blockFor(source.id);
      await expect(sourceBlock).toBeVisible();
      const sourceDate = await sourceBlock.getAttribute("data-date");
      let postedBody: string | null = null;
      const requestListener = (req: any) => {
        if (
          req.method() === "POST" &&
          new RegExp(`/api/shifts/${source.id}/clone$`).test(new URL(req.url()).pathname)
        ) {
          postedBody = req.postData();
        }
      };
      page.on("request", requestListener);
      const [res] = await Promise.all([
        page.waitForResponse(
          (response) =>
            new URL(response.url()).pathname === `/api/shifts/${source.id}/clone` &&
            response.request().method() === "POST",
        ),
        sourceBlock.locator('[data-testid="copy-shift"]').click(),
      ]);
      page.off("request", requestListener);
      expect(res.status()).toBe(201);
      expect(postedBody).toBe("{}");
      const body = await res.json();
      const clone = body.shift as Record<string, any>;
      createdShiftIds.push(clone.id);
      cloneIds.push(Number(clone.id));
      expect(clone.employeeId).toBeNull();
      expect(clone.status).toBe("draft");
      expect(clone.date).toBe(sourceDate);
      const cloneBlock = blockFor(clone.id);
      await expect(cloneBlock).toBeVisible();
      await expect(cloneBlock).toHaveAttribute("data-date", String(sourceDate));
      await expect(cloneBlock).toHaveAttribute("data-status", "draft");
      await expect(cloneBlock).toHaveAttribute("data-open", "true");
      await expect(cloneBlock).toHaveAttribute("data-empty-slot", "true");
      await expect(cloneBlock).toHaveClass(/hl-sched-block-empty/);
      await expect(cloneBlock).toContainText(/Open/);
      await expect(sourceBlock).toHaveAttribute("data-status", source.status);
      await expect(page.getByRole("dialog", { name: /^Edit shift$/i })).toHaveCount(0);
    }
    const weeklyCostAfter = await page.locator('[data-testid="weekly-cost"]').innerText();
    const owenHoursAfter = await page
      .locator(
        `[data-testid="employee-list-item"][data-employee-id="${dir.staffId("owen@kestrel.test")}"] [data-testid="employee-hours"]`,
      )
      .innerText();
    expect(weeklyCostAfter, "clones must not change weekly cost").toBe(weeklyCostBefore);
    expect(owenHoursAfter, "clones must not change assigned employee hours").toBe(owenHoursBefore);

    // Draft quick Delete success removes the card and persists.
    const deleteTargetId = draftAssigned.id;
    const [deleteOk] = await Promise.all([
      page.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === `/api/shifts/${deleteTargetId}` &&
          res.request().method() === "DELETE",
      ),
      blockFor(deleteTargetId).locator('[data-testid="delete-shift"]').click(),
    ]);
    expect([200, 204]).toContain(deleteOk.status());
    await expect(blockFor(deleteTargetId)).toHaveCount(0);
    expectJsonError(await manager.get(`/api/shifts/${deleteTargetId}`), 404);

    // Draft quick Delete failure keeps the card and shows role=alert.
    const failedDeleteId = emptyDraft.id;
    await page.route(`**/api/shifts/${failedDeleteId}`, async (route) => {
      if (route.request().method() === "DELETE") {
        await route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({ error: "Cannot delete shift: linked timesheet entries exist" }),
        });
      } else {
        await route.continue();
      }
    });
    await blockFor(failedDeleteId).locator('[data-testid="delete-shift"]').click();
    const actionAlert = page.locator('[data-testid="schedule-action-alert"]');
    await expect(actionAlert).toBeVisible();
    await expect(actionAlert).toHaveAttribute("role", "alert");
    await expect(actionAlert).toContainText(/timesheet/i);
    await expect(blockFor(failedDeleteId)).toBeVisible();
    await page.unroute(`**/api/shifts/${failedDeleteId}`);

    // Assign chooser and drag/drop preserved; action clicks don't open Edit.
    expect(cloneIds.length).toBeGreaterThan(0);
    const assignTargetId = cloneIds[0];
    const assignableCard = blockFor(assignTargetId);
    await expect(assignableCard).toBeVisible();
    await assignableCard.locator('[data-testid="assign-shift"]').click();
    const assignDialog = page.getByRole("dialog", { name: /^Assign employee$/i });
    await expect(assignDialog).toBeVisible();
    await expect(assignDialog.getByLabel(/^Employee$/i)).toBeVisible();
    await assignDialog.getByRole("button", { name: /^Cancel$/i }).click();
    await expect(assignDialog).toBeHidden();
    await expect(page.getByRole("dialog", { name: /^Edit shift$/i })).toHaveCount(0);

    const riannaItem = page.locator(
      `[data-testid="employee-list-item"][data-employee-id="${dir.staffId("rianna@kestrel.test")}"]`,
    );
    await expect(riannaItem).toHaveAttribute("draggable", "true");
    const [assignRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === `/api/shifts/${assignTargetId}` &&
          res.request().method() === "PATCH",
      ),
      riannaItem.dragTo(blockFor(assignTargetId)),
    ]);
    expect(assignRes.status()).toBe(200);
    await expect(blockFor(assignTargetId)).toContainText(/Rianna/i);
    await expect(blockFor(assignTargetId)).toHaveAttribute("data-open", "false");
  } finally {
    if (linkedEntryId !== null) deleteTimesheetEntry(linkedEntryId);
    await cleanupShifts(manager, createdShiftIds);
    for (const id of tempLocationIds) await deleteLocationQuietly(manager, id);
  }
});

test("AC-68 UI desktop 1280: publish-all mixed dialog counts/three modes/Cancel-Escape-backdrop, assigned-only legacy path and error alert", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const digest = uniqueSuffix();
  const createdShiftIds: Array<number | string> = [];
  const tempLocationIds: number[] = [];
  const weekA = weekStartOf("2032-02-11");
  const weekB = addDays(weekA, 14);
  const weekC = addDays(weekA, 28);
  const weekD = addDays(weekA, 42);
  try {
    const tempLocation = await createTemporaryLocation(manager, `Phase15 Publish UI ${digest}`);
    const locationId = Number(tempLocation.id);
    tempLocationIds.push(locationId);

    const assignedA1 = await createShift(manager, dir, "owen@kestrel.test", {
      date: weekA,
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 publish A assigned 1",
      locationId,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "draft",
    });
    const assignedA2 = await createShift(manager, dir, "tessa@kestrel.test", {
      date: addDays(weekA, 1),
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      notes: "Phase15 publish A assigned 2",
      locationId,
      areaId: dir.areaId("Guest Experience"),
      status: "draft",
    });
    const unassignedA = await createShift(manager, dir, null, {
      date: weekA,
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 publish A unassigned",
      locationId,
      areaId: dir.areaId("Retail"),
      status: "draft",
    });
    createdShiftIds.push(assignedA1.id, assignedA2.id, unassignedA.id);

    await page.setViewportSize(DESKTOP);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await gotoSchedule(page, weekA, locationId);

    const publishRequests: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/shifts/publish-all") && req.method() === "POST") {
        publishRequests.push(req.url());
      }
    });
    const dialog = page.locator('[data-testid="publish-all-dialog"]');
    const openDialog = async () => {
      await page.getByRole("button", { name: /^Publish all drafts$/i }).click();
      await expect(dialog).toBeVisible();
      await expect(page.getByRole("dialog", { name: /^Publish all drafts$/i })).toBeVisible();
    };
    await openDialog();
    const counts = dialog.locator('[data-testid="publish-all-counts"]');
    await expect(counts).toHaveText("2 assigned drafts, 1 unassigned draft");
    const assignedRadio = dialog.getByRole("radio", { name: /Publish assigned shifts only/i });
    const deleteRadio = dialog.getByRole("radio", { name: /Publish assigned shifts & delete unassigned drafts/i });
    const allRadio = dialog.getByRole("radio", { name: /Publish all \(including unassigned as Open shifts\)/i });
    await expect(assignedRadio).toBeChecked();
    await expect(assignedRadio).toHaveAttribute("value", "assigned");
    await expect(deleteRadio).toHaveAttribute("value", "assigned_and_delete_unassigned");
    await expect(allRadio).toHaveAttribute("value", "all");
    expect(publishRequests).toEqual([]);

    // Cancel, Escape and backdrop close with zero requests/changes.
    await dialog.getByRole("button", { name: /^Cancel$/i }).click();
    await expect(dialog).toBeHidden();
    await page.waitForTimeout(200);
    expect(publishRequests, "Cancel must not request").toEqual([]);
    await openDialog();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await openDialog();
    await page.mouse.click(8, 8);
    await expect(dialog).toBeHidden();
    await page.waitForTimeout(200);
    expect(publishRequests, "Escape/backdrop must not request").toEqual([]);

    // Mode assigned (default): assigned published, unassigned remains draft.
    await openDialog();
    await expect(assignedRadio).toBeChecked();
    const [resAssigned] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/shifts/publish-all") &&
          response.request().method() === "POST",
      ),
      dialog.locator('[data-testid="confirm-publish-all"]').click(),
    ]);
    expect(resAssigned.status()).toBe(200);
    expect(resAssigned.request().postDataJSON()).toEqual({
      weekStart: weekA,
      locationId,
      mode: "assigned",
    });
    await expect(dialog).toBeHidden();
    await expect(page.locator('[data-testid="schedule-action-status"]')).toHaveAttribute("role", "status");
    await expect
      .poll(async () =>
        expectJsonContent(await manager.get(`/api/shifts/${assignedA1.id}`), 200).shift.status,
      )
      .toBe("published");
    await expect
      .poll(async () =>
        expectJsonContent(await manager.get(`/api/shifts/${assignedA2.id}`), 200).shift.status,
      )
      .toBe("published");
    expect(expectJsonContent(await manager.get(`/api/shifts/${unassignedA.id}`), 200).shift.status).toBe(
      "draft",
    );

    // Mode assigned_and_delete_unassigned deletes remaining unassigned drafts.
    await openDialog();
    await expect(counts).toHaveText("0 assigned drafts, 1 unassigned draft");
    await deleteRadio.check();
    const [resDelete] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/shifts/publish-all") &&
          response.request().method() === "POST",
      ),
      dialog.locator('[data-testid="confirm-publish-all"]').click(),
    ]);
    expect(resDelete.status()).toBe(200);
    expect(resDelete.request().postDataJSON()).toEqual({
      weekStart: weekA,
      locationId,
      mode: "assigned_and_delete_unassigned",
    });
    await expect(dialog).toBeHidden();
    await expect
      .poll(async () => (await manager.get(`/api/shifts/${unassignedA.id}`)).status)
      .toBe(404);
    await expect(
      page.locator(`[data-testid="shift-block"][data-shift-id="${unassignedA.id}"]`),
    ).toHaveCount(0);

    // Mode all: assigns+publishes both, unassigned becomes published Open shift.
    const assignedB = await createShift(manager, dir, "owen@kestrel.test", {
      date: weekB,
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 publish B assigned",
      locationId,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "draft",
    });
    const unassignedB = await createShift(manager, dir, null, {
      date: addDays(weekB, 1),
      startTime: "10:00",
      endTime: "12:00",
      breakMinutes: 0,
      notes: "Phase15 publish B unassigned",
      locationId,
      areaId: dir.areaId("Retail"),
      status: "draft",
    });
    createdShiftIds.push(assignedB.id, unassignedB.id);
    await gotoSchedule(page, weekB, locationId);
    await openDialog();
    await expect(counts).toHaveText("1 assigned draft, 1 unassigned draft");
    await allRadio.check();
    const [resAll] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/shifts/publish-all") &&
          response.request().method() === "POST",
      ),
      dialog.locator('[data-testid="confirm-publish-all"]').click(),
    ]);
    expect(resAll.status()).toBe(200);
    expect(resAll.request().postDataJSON()).toEqual({
      weekStart: weekB,
      locationId,
      mode: "all",
    });
    await expect(dialog).toBeHidden();
    await expect
      .poll(async () => {
        const shift = expectJsonContent(await manager.get(`/api/shifts/${assignedB.id}`), 200).shift;
        return shift.status;
      })
      .toBe("published");
    await expect
      .poll(async () => {
        const shift = expectJsonContent(await manager.get(`/api/shifts/${unassignedB.id}`), 200).shift;
        return `${shift.status}/${shift.employeeId === null ? "open" : "assigned"}`;
      })
      .toBe("published/open");
    const openCardB = page.locator(`[data-testid="shift-block"][data-shift-id="${unassignedB.id}"]`);
    await expect(openCardB).toHaveAttribute("data-status", "published");
    await expect(openCardB).toHaveAttribute("data-open", "true");

    // No unassigned drafts: button immediately sends assigned mode without dialog.
    const assignedC = await createShift(manager, dir, "owen@kestrel.test", {
      date: weekC,
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 publish C assigned",
      locationId,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "draft",
    });
    createdShiftIds.push(assignedC.id);
    await gotoSchedule(page, weekC, locationId);
    const [resLegacy] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/shifts/publish-all") &&
          response.request().method() === "POST",
      ),
      page.getByRole("button", { name: /^Publish all drafts$/i }).click(),
    ]);
    expect(resLegacy.status()).toBe(200);
    expect(resLegacy.request().postDataJSON()).toEqual({
      weekStart: weekC,
      locationId,
      mode: "assigned",
    });
    await expect(page.locator('[data-testid="publish-all-dialog"]')).toHaveCount(0);
    await expect
      .poll(async () =>
        expectJsonContent(await manager.get(`/api/shifts/${assignedC.id}`), 200).shift.status,
      )
      .toBe("published");

    // Error response surfaces role=alert and keeps dialog context.
    const assignedD = await createShift(manager, dir, "owen@kestrel.test", {
      date: weekD,
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 publish D assigned",
      locationId,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "draft",
    });
    const unassignedD = await createShift(manager, dir, null, {
      date: addDays(weekD, 1),
      startTime: "10:00",
      endTime: "12:00",
      breakMinutes: 0,
      notes: "Phase15 publish D unassigned",
      locationId,
      areaId: dir.areaId("Retail"),
      status: "draft",
    });
    createdShiftIds.push(assignedD.id, unassignedD.id);
    await gotoSchedule(page, weekD, locationId);
    await openDialog();
    await deleteRadio.check();
    await page.route("**/api/shifts/publish-all", async (route) => {
      await route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({ error: "Unassigned draft has linked timesheet entries" }),
      });
    });
    await dialog.locator('[data-testid="confirm-publish-all"]').click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(dialog.getByRole("alert")).toContainText(/linked timesheet/i);
    await page.unroute("**/api/shifts/publish-all");
    await dialog.getByRole("button", { name: /^Cancel$/i }).click();
    await expect(dialog).toBeHidden();
    expect(expectJsonContent(await manager.get(`/api/shifts/${assignedD.id}`), 200).shift.status).toBe(
      "draft",
    );
    expect(expectJsonContent(await manager.get(`/api/shifts/${unassignedD.id}`), 200).shift.status).toBe(
      "draft",
    );
  } finally {
    await cleanupShifts(manager, createdShiftIds);
    for (const id of tempLocationIds) await deleteLocationQuietly(manager, id);
  }
});

test("AC-64..AC-68 UI mobile 390: controls/banner/dialogs fit, mobile-shift and deputy-week-block empty slots, >=40px targets, clone/delete and no overflow", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const digest = uniqueSuffix();
  const weekStart = weekStartOf("2032-05-12");
  const prevSourceDate = addDays(weekStart, -7);
  const createdShiftIds: Array<number | string> = [];
  const tempLocationIds: number[] = [];
  let linkedEntryId: number | null = null;
  try {
    const tempLocation = await createTemporaryLocation(manager, `Phase15 Mobile ${digest}`);
    const locationId = Number(tempLocation.id);
    tempLocationIds.push(locationId);
    const publishedAssigned = await createShift(manager, dir, "owen@kestrel.test", {
      date: weekStart,
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 mobile published",
      locationId,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "published",
    });
    const draftAssigned = await createShift(manager, dir, "tessa@kestrel.test", {
      date: weekStart,
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      notes: "Phase15 mobile draft",
      locationId,
      areaId: dir.areaId("Guest Experience"),
      status: "draft",
    });
    const emptyDraft = await createShift(manager, dir, null, {
      date: weekStart,
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 mobile empty",
      locationId,
      areaId: dir.areaId("Retail"),
      status: "draft",
    });
    const linkedDraft = await createShift(manager, dir, "nadia@kestrel.test", {
      date: weekStart,
      startTime: "14:00",
      endTime: "16:00",
      breakMinutes: 0,
      notes: "Phase15 mobile linked draft",
      locationId,
      areaId: dir.areaId("Reception and 7D Cinema"),
      status: "draft",
    });
    const previousSource = await createShift(manager, dir, "tessa@kestrel.test", {
      date: prevSourceDate,
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "Phase15 mobile previous source",
      locationId,
      areaId: dir.areaId("Guest Experience"),
      status: "published",
    });
    createdShiftIds.push(
      publishedAssigned.id,
      draftAssigned.id,
      emptyDraft.id,
      linkedDraft.id,
      previousSource.id,
    );
    linkedEntryId = insertLinkedTimesheetEntry(dir.staffId("nadia@kestrel.test"), linkedDraft.id);

    await page.setViewportSize(MOBILE);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await gotoSchedule(page, weekStart, locationId);
    await expect(page.locator('[data-testid="mobile-schedule"]')).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile schedule with Phase 15 cards");

    // Manager controls present and accessible on mobile.
    await expect(page.locator('[data-testid="week-template-button"]')).toBeVisible();
    await expect(page.locator('[data-testid="load-default-shifts-button"]')).toBeVisible();
    await expect(page.locator('[data-testid="copy-previous-week-button"]')).toBeVisible();

    // Day view mobile-shift rows: empty-slot attribute/class/badge, actions/targets.
    const mobileRow = (id: number | string) =>
      page.locator(`[data-testid="mobile-shift"][data-shift-id="${id}"]`);
    const emptyRow = mobileRow(emptyDraft.id);
    await expect(emptyRow).toBeVisible();
    await expect(emptyRow).toHaveAttribute("data-empty-slot", "true");
    await expect(emptyRow).toHaveClass(/hl-mobile-shift-empty/);
    await expect(emptyRow.locator('[data-testid="empty-slot-badge"]')).toHaveText(/Empty slot/i);
    await expect(emptyRow).toContainText(/Open Shift/i);
    for (const id of [publishedAssigned.id, draftAssigned.id, linkedDraft.id]) {
      await expect(mobileRow(id)).toBeVisible();
      await expect(mobileRow(id)).not.toHaveAttribute("data-empty-slot", "true");
    }
    await expect(mobileRow(publishedAssigned.id).locator('[data-testid="delete-shift"]')).toHaveCount(0);
    await expect(mobileRow(linkedDraft.id).locator('[data-testid="delete-shift"]')).toHaveCount(0);
    await expect(mobileRow(emptyDraft.id).locator('[data-testid="delete-shift"]')).toBeVisible();
    await expect(mobileRow(draftAssigned.id).locator('[data-testid="delete-shift"]')).toBeVisible();

    for (const id of [publishedAssigned.id, draftAssigned.id, emptyDraft.id, linkedDraft.id]) {
      await expectTouchTarget(mobileRow(id).locator('[data-testid="copy-shift"]'), `mobile copy ${id}`);
      await expectTouchTarget(mobileRow(id).locator('[data-testid="assign-shift"]'), `mobile assign ${id}`);
    }
    await expectTouchTarget(
      mobileRow(emptyDraft.id).locator('[data-testid="delete-shift"]'),
      "mobile draft delete",
    );

    // Week view deputy-week-block empty-slot styling/attributes/targets.
    await page.getByRole("button", { name: /^Toggle schedule view$/i }).click();
    const weekGrid = page.locator('[data-testid="deputy-week-grid"]');
    await expect(weekGrid).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile week view");
    const weekBlock = (id: number | string) =>
      page.locator(`[data-testid="deputy-week-block"][data-shift-id="${id}"]`);
    await expect(weekBlock(emptyDraft.id)).toBeVisible();
    await expect(weekBlock(emptyDraft.id)).toHaveAttribute("data-empty-slot", "true");
    await expect(weekBlock(emptyDraft.id)).toHaveClass(/hl-week-block-empty/);
    await expect(weekBlock(emptyDraft.id).locator('[data-testid="empty-slot-badge"]')).toHaveText(
      /Empty slot/i,
    );
    await expect(weekBlock(emptyDraft.id)).toContainText(/OPEN/i);
    for (const id of [publishedAssigned.id, draftAssigned.id, linkedDraft.id]) {
      await expect(weekBlock(id)).toBeVisible();
      await expect(weekBlock(id)).not.toHaveAttribute("data-empty-slot", "true");
    }
    await expect(weekBlock(publishedAssigned.id).locator('[data-testid="delete-shift"]')).toHaveCount(0);
    await expect(weekBlock(linkedDraft.id).locator('[data-testid="delete-shift"]')).toHaveCount(0);
    await expect(weekBlock(draftAssigned.id).locator('[data-testid="delete-shift"]')).toBeVisible();
    for (const id of [publishedAssigned.id, draftAssigned.id, emptyDraft.id, linkedDraft.id]) {
      await expectTouchTarget(weekBlock(id).locator('[data-testid="copy-shift"]'), `week copy ${id}`);
      await expectTouchTarget(weekBlock(id).locator('[data-testid="assign-shift"]'), `week assign ${id}`);
    }
    await expectTouchTarget(
      weekBlock(draftAssigned.id).locator('[data-testid="delete-shift"]'),
      "week draft delete",
    );

    // Toggle back to day view for interaction flows.
    await page.getByRole("button", { name: /^Toggle schedule view$/i }).click();
    await expect(mobileRow(emptyDraft.id)).toBeVisible();

    // Mobile dialogs fit and close by Escape without writing.
    const copyRequests: string[] = [];
    const publishRequests: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/schedule/copy-week") && req.method() === "POST") {
        copyRequests.push(req.url());
      }
      if (req.url().includes("/api/shifts/publish-all") && req.method() === "POST") {
        publishRequests.push(req.url());
      }
    });
    await page.locator('[data-testid="week-template-button"]').click();
    const templateDialog = page.locator('[data-testid="week-template-dialog"]');
    await expect(templateDialog).toBeVisible();
    await expectDialogFits(templateDialog, "mobile week template dialog", MOBILE.width);
    await expectTouchTarget(
      templateDialog.locator('[data-testid="week-template-close"]'),
      "mobile template close",
    );
    await expectTouchTarget(
      templateDialog.locator('[data-testid="add-template-slot"]'),
      "mobile add template slot",
    );
    await page.keyboard.press("Escape");
    await expect(templateDialog).toBeHidden();
    await expectNoHorizontalOverflow(page, "mobile after template dialog");

    await page.locator('[data-testid="copy-previous-week-button"]').click();
    const copyDialog = page.locator('[data-testid="copy-week-dialog"]');
    await expect(copyDialog).toBeVisible();
    await expectDialogFits(copyDialog, "mobile copy week dialog", MOBILE.width);
    await expectTouchTarget(
      copyDialog.locator('[data-testid="confirm-copy-week"]'),
      "mobile confirm copy",
    );
    await expectTouchTarget(
      copyDialog.getByRole("button", { name: /^Cancel$/i }),
      "mobile cancel copy",
    );
    await page.keyboard.press("Escape");
    await expect(copyDialog).toBeHidden();

    await page.getByRole("button", { name: /^Publish all drafts$/i }).click();
    const publishDialog = page.locator('[data-testid="publish-all-dialog"]');
    await expect(publishDialog).toBeVisible();
    await expectDialogFits(publishDialog, "mobile publish-all dialog", MOBILE.width);
    await expectTouchTarget(
      publishDialog.locator('[data-testid="confirm-publish-all"]'),
      "mobile confirm publish-all",
    );
    await expectTouchTarget(
      publishDialog.getByRole("button", { name: /^Cancel$/i }),
      "mobile cancel publish-all",
    );
    await page.keyboard.press("Escape");
    await expect(publishDialog).toBeHidden();
    await page.waitForTimeout(200);
    expect(copyRequests, "mobile dialog Escape must not request copy").toEqual([]);
    expect(publishRequests, "mobile dialog Escape must not request publish").toEqual([]);

    // Mobile one-click clone then draft quick delete.
    const [cloneRes] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === `/api/shifts/${publishedAssigned.id}/clone` &&
          response.request().method() === "POST",
      ),
      mobileRow(publishedAssigned.id).locator('[data-testid="copy-shift"]').click(),
    ]);
    expect(cloneRes.status()).toBe(201);
    const clone = (await cloneRes.json()).shift as Record<string, any>;
    createdShiftIds.push(clone.id);
    await expect(mobileRow(clone.id)).toBeVisible();
    await expect(mobileRow(clone.id)).toHaveAttribute("data-empty-slot", "true");
    await expect(mobileRow(clone.id)).toHaveClass(/hl-mobile-shift-empty/);

    const [deleteRes] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === `/api/shifts/${draftAssigned.id}` &&
          response.request().method() === "DELETE",
      ),
      mobileRow(draftAssigned.id).locator('[data-testid="delete-shift"]').click(),
    ]);
    expect([200, 204]).toContain(deleteRes.status());
    await expect(mobileRow(draftAssigned.id)).toHaveCount(0);

    // Row link navigation preserved.
    await mobileRow(publishedAssigned.id).locator("a").first().click();
    await expect(page).toHaveURL(new RegExp(`/shifts/${publishedAssigned.id}$`));
    await page.goBack();
    await expect(page.locator('[data-testid="mobile-schedule"]')).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile schedule after interactions");
  } finally {
    if (linkedEntryId !== null) deleteTimesheetEntry(linkedEntryId);
    await cleanupShifts(manager, createdShiftIds);
    for (const id of tempLocationIds) await deleteLocationQuietly(manager, id);
  }
});

test("AC-64..AC-68 RBAC: employee schedule has no manager template/load/copy/clone/delete/assign controls; unauthenticated redirects to login", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const weekStart = weekStartOf("2032-08-11");
  const locationKp = dir.locationId("Digipark Sydney");

  // Unauthenticated /schedule redirects to /login.
  await page.goto("/schedule");
  await expect(page).toHaveURL(/\/login(?:\?.*)?$/);

  const employee = await employeeClient("owen@kestrel.test");
  const rbacRoutes: Array<[string, string, unknown?]> = [
    ["GET", "/api/week-template", undefined],
    ["POST", "/api/week-template", { areaId: dir.areaId("Retail"), startTime: "09:00", endTime: "17:00", breakMinutes: 0, activeDays: ["monday"] }],
    ["PATCH", "/api/week-template/1", { breakMinutes: 15 }],
    ["DELETE", "/api/week-template/1", undefined],
    ["POST", "/api/schedule/load-defaults", { weekStart, locationId: locationKp }],
    ["POST", "/api/schedule/copy-week", { weekStart, locationId: locationKp, mode: "slots" }],
    ["POST", "/api/shifts/publish-all", { weekStart, locationId: locationKp }],
  ];
  for (const [method, path, data] of rbacRoutes) {
    expectJsonError(await employee.request(method, path, { data }), 403);
  }

  await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
  await gotoSchedule(page, weekStart, locationKp);
  await expect(page.locator('[data-testid="mobile-schedule"], [data-testid="week-grid"]').first()).toBeVisible();
  for (const testid of [
    "week-template-button",
    "manage-week-template-button",
    "load-default-shifts-button",
    "copy-previous-week-button",
    "empty-week-banner",
    "copy-shift",
    "delete-shift",
    "assign-shift",
    "manage-areas-button",
    "publish-all-dialog",
  ]) {
    await expect(page.locator(`[data-testid="${testid}"]`), `employee must not see ${testid}`).toHaveCount(0);
  }
  await expect(page.getByRole("button", { name: /^Publish all drafts$/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Add shift$/i })).toHaveCount(0);
  await expectNoHorizontalOverflow(page, "employee schedule");
});
