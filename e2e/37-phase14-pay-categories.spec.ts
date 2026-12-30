/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Page } from "@playwright/test";
import { newClient, type HttpClient } from "./support/http";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_MANAGER_EMAIL, SEED_PASSWORD } from "./support/env";
import {
  desktopNav,
  expectNoHorizontalOverflow,
  mobileNav,
  openAccountMenu,
  signIn,
} from "./support/ui";
import { execSql } from "./support/db";
import {
  createShift,
  employeeClient,
  loadDirectory,
  managerClient,
  weekStartOf,
  type Directory,
} from "./support/phase2";
import {
  cleanupPhase4,
  createApprovedEntryFor,
  createHoliday,
  getPayrollSettings,
  snapshotPhase4,
} from "./support/phase4";

// Phase 14 AC-60 / AC-61 / AC-62 (parent RYA-99):
// - manager-only /api/pay-categories CRUD/mass assignment/deletion semantics,
//   validation/status/error shapes, Staff API category fields/sync/conflict
//   409, /api/profile rate/category omission and employee privacy.
// - /pay-categories page manager desktop 1280px + manager mobile 390px: nav/
//   drawer link, list/rate formatting ($33.05/hr, $46.00/hr, $72.00/hr),
//   counts, create/edit defaults, delete dialog affected count/replacement/
//   leave-unassigned/disabled-until-choice/Cancel/Escape/backdrop zero request/
//   last-category role=alert/API failure state retention, mass-assignment
//   checklist tick/uncheck/save/move/reload persistence, Staff category +
//   disabled read-only derived rate vs uncategorized editable rate, Schedule
//   weekday/Sunday/public-holiday costs with category rates, Payroll draft
//   preview recomputing category rates, employee/unauth RBAC, no overflow,
//   >=40px mobile targets, accessible roles/labels/focus/keyboard.

const DESKTOP = { width: 1280, height: 800 };
const MOBILE = { width: 390, height: 844 };

const SEED_RATE_BY_EMAIL: Record<string, number> = {
  "maya@kestrel.test": 4500,
  "owen@kestrel.test": 3250,
  "tessa@kestrel.test": 3000,
  "liam@kestrel.test": 2950,
  "sora@kestrel.test": 2900,
  "nadia@kestrel.test": 2850,
  "rianna@kestrel.test": 2700,
  "vincent@kestrel.test": 2800,
  "elizabeth@kestrel.test": 3300,
};

const DEFAULT_CATEGORIES = [
  { id: 1, name: "Casual", normalRateCents: 3305, sundayRateCents: 4600, publicHolidayRateCents: 7200 },
  { id: 2, name: "Part-time(Employees)", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 },
  { id: 3, name: "Part-time(Managers)", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 },
];

const PAY_CATEGORY_KEYS = [
  "assignedEmployeeCount",
  "id",
  "name",
  "normalRateCents",
  "publicHolidayRateCents",
  "sundayRateCents",
];

async function listCategories(manager: HttpClient): Promise<Array<Record<string, any>>> {
  const res = await manager.get("/api/pay-categories");
  expect(res.status, res.text).toBe(200);
  return expectJsonContent(res, 200).payCategories as Array<Record<string, any>>;
}

async function createCategoryApi(
  manager: HttpClient,
  data: { name: string; normalRateCents: number; sundayRateCents: number; publicHolidayRateCents: number },
): Promise<Record<string, any>> {
  const res = await manager.post("/api/pay-categories", { data });
  const body = expectJsonContent(res, 201);
  return body.payCategory as Record<string, any>;
}

async function assignCategoryApi(
  manager: HttpClient,
  categoryId: number | string,
  employeeIds: number[],
): Promise<Record<string, any>> {
  const res = await manager.put(`/api/pay-categories/${categoryId}/employees`, {
    data: { employeeIds },
  });
  return expectJsonContent(res, 200);
}

async function cleanupPayCategories(manager: HttpClient): Promise<void> {
  try {
    const listRes = await manager.get("/api/pay-categories");
    if (listRes.status === 200) {
      const categories = (listRes.json()?.payCategories ?? []) as Array<Record<string, any>>;
      for (const category of categories) {
        try {
          await manager.put(`/api/pay-categories/${category.id}/employees`, {
            data: { employeeIds: [] },
          });
        } catch {
          // best effort
        }
      }
      // Delete custom categories, then restore default names/rates by id.
      for (const category of categories) {
        const isDefault = DEFAULT_CATEGORIES.some((def) => def.id === Number(category.id));
        if (!isDefault) {
          try {
            const del = await manager.delete(`/api/pay-categories/${category.id}`);
            if (del.status >= 400) {
              await manager.delete(`/api/pay-categories/${category.id}?unassignEmployees=true`);
            }
          } catch {
            // best effort
          }
        }
      }
      for (const def of DEFAULT_CATEGORIES) {
        const current = categories.find((category) => Number(category.id) === def.id);
        if (!current) continue;
        try {
          await manager.patch(`/api/pay-categories/${def.id}`, {
            data: {
              name: def.name,
              normalRateCents: def.normalRateCents,
              sundayRateCents: def.sundayRateCents,
              publicHolidayRateCents: def.publicHolidayRateCents,
            },
          });
        } catch {
          // best effort
        }
      }
    }
  } catch {
    // best effort during red phase
  }
  try {
    const staffRes = await manager.get("/api/staff");
    if (staffRes.status === 200) {
      const staff = (staffRes.json()?.staff ?? []) as Array<Record<string, any>>;
      for (const person of staff) {
        const email = String(person.email).toLowerCase();
        const expectedRate = SEED_RATE_BY_EMAIL[email];
        const updates: Record<string, unknown> = {};
        if (expectedRate !== undefined && Number(person.hourlyRateCents) !== expectedRate) {
          updates.hourlyRateCents = expectedRate;
        }
        if (email === "owen@kestrel.test" && person.preferredName !== "Owen") {
          updates.preferredName = "Owen";
        }
        if (email === "tessa@kestrel.test" && person.preferredName !== "Tessa") {
          updates.preferredName = "Tessa";
        }
        if (Object.keys(updates).length > 0) {
          try {
            await manager.patch(`/api/staff/${person.id}`, { data: updates });
          } catch {
            // best effort
          }
        }
      }
    }
  } catch {
    // best effort
  }
}

function categoryRow(page: Page, name: string) {
  return page.locator(`[data-testid="pay-category-row"][data-category-name="${name}"]`);
}

function categoryForm(page: Page) {
  return page.locator('[data-testid="pay-category-form"]');
}

function deleteDialog(page: Page) {
  return page.locator('[data-testid="delete-pay-category-dialog"]');
}

async function expectTouchTarget(locator: ReturnType<Page["locator"]>, label: string): Promise<void> {
  const box = await locator.boundingBox();
  expect(box, `${label} must be visible`).not.toBeNull();
  expect(box!.height, `${label} height >= 40px`).toBeGreaterThanOrEqual(40);
  expect(box!.width, `${label} width >= 40px`).toBeGreaterThanOrEqual(40);
}

async function fillCategoryForm(
  page: Page,
  values: { name?: string; normal?: string; sunday?: string; publicHoliday?: string },
): Promise<void> {
  const form = categoryForm(page);
  await expect(form).toBeVisible();
  if (values.name !== undefined) await form.getByLabel(/^Name$/i).fill(values.name);
  if (values.normal !== undefined) await form.getByLabel(/Normal rate \(AUD\/hr\)/i).fill(values.normal);
  if (values.sunday !== undefined) await form.getByLabel(/Sunday rate \(AUD\/hr\)/i).fill(values.sunday);
  if (values.publicHoliday !== undefined) {
    await form.getByLabel(/Public holiday rate \(AUD\/hr\)/i).fill(values.publicHoliday);
  }
}

async function openAssignPanel(page: Page, categoryName: string): Promise<void> {
  await categoryRow(page, categoryName)
    .getByRole("button", { name: new RegExp(`^assign employees to ${categoryName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") })
    .click();
}

async function closeAssignPanelIfOpen(page: Page, categoryId: number): Promise<void> {
  const panel = assignPanel(page, categoryId);
  if ((await panel.count()) > 0 && (await panel.first().isVisible())) {
    await panel.getByRole("button", { name: /^cancel$/i }).click();
  }
}

function assignPanel(page: Page, categoryId: number) {
  return page.locator(
    `[data-testid="mass-assignment-panel"][data-category-id="${categoryId}"]`,
  );
}

function assignCheckbox(page: Page, categoryId: number, fullName: string, email: string) {
  return assignPanel(page, categoryId).getByRole("checkbox", {
    name: new RegExp(`^Assign ${fullName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\(${email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)$`, "i"),
  });
}

test("AC-60 API: manager-only pay-categories CRUD/mass assignment/deletion semantics, validation, Staff sync/conflict and profile/employee privacy", async () => {
  const manager = await managerClient();
  const employee = await employeeClient("owen@kestrel.test");
  const anon = newClient();
  try {
    await cleanupPayCategories(manager);
    const defaults = await listCategories(manager);
    expect(
      defaults.map((row) => ({
        id: Number(row.id),
        name: row.name,
        normalRateCents: row.normalRateCents,
        sundayRateCents: row.sundayRateCents,
        publicHolidayRateCents: row.publicHolidayRateCents,
        assignedEmployeeCount: row.assignedEmployeeCount,
      })),
    ).toEqual(DEFAULT_CATEGORIES.map((def) => ({ ...def, assignedEmployeeCount: 0 })));
    for (const row of defaults) {
      expect(Object.keys(row).sort()).toEqual(PAY_CATEGORY_KEYS);
    }

    const dir = await loadDirectory(manager);
    const owenId = dir.staffId("owen@kestrel.test");
    const tessaId = dir.staffId("tessa@kestrel.test");

    // RBAC: all pay-category routes unauth 401, employee 403, { error } shape.
    const routeProbes: Array<{ method: "get" | "post" | "patch" | "put" | "delete"; path: string; data?: unknown }> = [
      { method: "get", path: "/api/pay-categories" },
      { method: "post", path: "/api/pay-categories", data: { name: "X", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 } },
      { method: "patch", path: "/api/pay-categories/1", data: { name: "X" } },
      { method: "put", path: "/api/pay-categories/1/employees", data: { employeeIds: [] } },
      { method: "delete", path: "/api/pay-categories/1" },
    ];
    for (const probe of routeProbes) {
      expectJsonError(await anon.request(probe.method.toUpperCase(), probe.path, { data: probe.data }), 401);
      expectJsonError(await employee.request(probe.method.toUpperCase(), probe.path, { data: probe.data }), 403);
    }

    // POST validation matrix.
    const invalidPosts: Array<Record<string, unknown>> = [
      {},
      { name: "Only Name" },
      { name: "Missing Rate", normalRateCents: 0, sundayRateCents: 0 },
      { name: "X", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0, extra: 1 },
      { name: "", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 },
      { name: "   ", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 },
      { name: 123, normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 },
      { name: "x".repeat(121), normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 },
      { name: "Neg", normalRateCents: -1, sundayRateCents: 0, publicHolidayRateCents: 0 },
      { name: "Frac", normalRateCents: 1.5, sundayRateCents: 0, publicHolidayRateCents: 0 },
      { name: "Str", normalRateCents: "100", sundayRateCents: 0, publicHolidayRateCents: 0 },
      { name: "Null", normalRateCents: 0, sundayRateCents: null, publicHolidayRateCents: 0 },
      { name: "Bool", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: true },
      { name: "Unsafe", normalRateCents: Number.MAX_SAFE_INTEGER + 1, sundayRateCents: 0, publicHolidayRateCents: 0 },
    ];
    for (const payload of invalidPosts) {
      expectJsonError(await manager.post("/api/pay-categories", { data: payload }), 400);
    }
    expect((await listCategories(manager)).length).toBe(3);

    // Case-insensitive duplicate -> 409.
    for (const duplicate of ["casual", "CASUAL", "Part-time(Employees)"]) {
      expectJsonError(
        await manager.post("/api/pay-categories", {
          data: { name: duplicate, normalRateCents: 100, sundayRateCents: 100, publicHolidayRateCents: 100 },
        }),
        409,
      );
    }

    const createdRes = await manager.post("/api/pay-categories", {
      data: { name: "  API Custom  ", normalRateCents: 3500, sundayRateCents: 4500, publicHolidayRateCents: 7000 },
    });
    const created = expectJsonContent(createdRes, 201).payCategory;
    expect(Object.keys(created).sort()).toEqual(PAY_CATEGORY_KEYS);
    expect(created).toMatchObject({
      name: "API Custom",
      normalRateCents: 3500,
      sundayRateCents: 4500,
      publicHolidayRateCents: 7000,
      assignedEmployeeCount: 0,
    });
    const customId = Number(created.id);

    // PATCH validation/errors and partial updates.
    expectJsonError(await manager.patch("/api/pay-categories/abc", { data: { name: "X" } }), 400);
    expectJsonError(await manager.patch("/api/pay-categories/999999", { data: { name: "X" } }), 404);
    expectJsonError(await manager.patch(`/api/pay-categories/${customId}`, { data: { unknown: 1 } }), 400);
    expectJsonError(await manager.patch(`/api/pay-categories/${customId}`, { data: { normalRateCents: -1 } }), 400);
    expectJsonError(await manager.patch(`/api/pay-categories/${customId}`, { data: { sundayRateCents: 1.25 } }), 400);
    expectJsonError(await manager.patch(`/api/pay-categories/${customId}`, { data: { publicHolidayRateCents: null } }), 400);
    expectJsonError(await manager.patch(`/api/pay-categories/${customId}`, { data: { name: "CASUAL" } }), 409);
    const patched = expectJsonContent(
      await manager.patch(`/api/pay-categories/${customId}`, {
        data: { name: "API Custom Edited", sundayRateCents: 4700, publicHolidayRateCents: 7100 },
      }),
      200,
    ).payCategory;
    expect(Object.keys(patched).sort()).toEqual(PAY_CATEGORY_KEYS);
    expect(patched).toMatchObject({
      id: customId,
      name: "API Custom Edited",
      normalRateCents: 3500,
      sundayRateCents: 4700,
      publicHolidayRateCents: 7100,
      assignedEmployeeCount: 0,
    });

    // PUT employees validation with zero writes.
    expectJsonError(await manager.put(`/api/pay-categories/${customId}/employees`, { data: { employeeIds: [owenId], extra: true } }), 400);
    expectJsonError(await manager.put(`/api/pay-categories/${customId}/employees`, { data: {} }), 400);
    expectJsonError(await manager.put(`/api/pay-categories/${customId}/employees`, { data: { employeeIds: "1" } }), 400);
    for (const invalidIds of [[0], [-1], [1.5], ["1"], [null], [999999], [owenId, 999999]]) {
      expectJsonError(await manager.put(`/api/pay-categories/${customId}/employees`, { data: { employeeIds: invalidIds } }), 400);
    }
    expectJsonError(await manager.put(`/api/pay-categories/999999/employees`, { data: { employeeIds: [owenId] } }), 404);
    expect(
      (await listCategories(manager)).find((row) => Number(row.id) === customId)!.assignedEmployeeCount,
    ).toBe(0);

    // Exact membership: assign Owen + Tessa (duplicates deduplicated), normal rate sync.
    const assigned = await assignCategoryApi(manager, customId, [owenId, tessaId, owenId]);
    expect(assigned.ok).toBe(true);
    expect(assigned.payCategory.assignedEmployeeCount).toBe(2);
    expect(assigned.employeeIds).toEqual([owenId, tessaId].sort((a, b) => a - b));
    let owenStaff = expectJsonContent(await manager.get(`/api/staff/${owenId}`), 200).staff;
    let tessaStaff = expectJsonContent(await manager.get(`/api/staff/${tessaId}`), 200).staff;
    expect(owenStaff).toMatchObject({ payCategoryId: customId, payCategoryName: "API Custom Edited", hourlyRateCents: 3500 });
    expect(tessaStaff).toMatchObject({ payCategoryId: customId, payCategoryName: "API Custom Edited", hourlyRateCents: 3500 });
    const allStaff = expectJsonContent(await manager.get("/api/staff"), 200).staff as Array<Record<string, any>>;
    expect(allStaff.find((row) => Number(row.id) === owenId)).toMatchObject({ payCategoryId: customId, payCategoryName: "API Custom Edited", hourlyRateCents: 3500 });

    // PATCH Normal rate syncs every assigned staff hourly rate; Sunday/PH-only does not.
    expectJsonContent(await manager.patch(`/api/pay-categories/${customId}`, { data: { normalRateCents: 3600 } }), 200);
    owenStaff = expectJsonContent(await manager.get(`/api/staff/${owenId}`), 200).staff;
    tessaStaff = expectJsonContent(await manager.get(`/api/staff/${tessaId}`), 200).staff;
    expect(owenStaff.hourlyRateCents).toBe(3600);
    expect(tessaStaff.hourlyRateCents).toBe(3600);
    expectJsonContent(await manager.patch(`/api/pay-categories/${customId}`, { data: { sundayRateCents: 4800, publicHolidayRateCents: 7200 } }), 200);
    expect(expectJsonContent(await manager.get(`/api/staff/${owenId}`), 200).staff.hourlyRateCents).toBe(3600);

    // Move Tessa to Part-time(Employees): Owen stays; then unassign Owen retaining last synced rate.
    const moved = await assignCategoryApi(manager, 2, [tessaId]);
    expect(moved.payCategory.assignedEmployeeCount).toBe(1);
    expect(moved.employeeIds).toEqual([tessaId]);
    tessaStaff = expectJsonContent(await manager.get(`/api/staff/${tessaId}`), 200).staff;
    expect(tessaStaff).toMatchObject({ payCategoryId: 2, payCategoryName: "Part-time(Employees)", hourlyRateCents: 0 });
    owenStaff = expectJsonContent(await manager.get(`/api/staff/${owenId}`), 200).staff;
    expect(owenStaff).toMatchObject({ payCategoryId: customId, hourlyRateCents: 3600 });
    const cleared = await assignCategoryApi(manager, customId, []);
    expect(cleared.payCategory.assignedEmployeeCount).toBe(0);
    expect(cleared.employeeIds).toEqual([]);
    owenStaff = expectJsonContent(await manager.get(`/api/staff/${owenId}`), 200).staff;
    expect(owenStaff).toMatchObject({ payCategoryId: null, payCategoryName: null, hourlyRateCents: 3600 });
    // Idempotent re-assign/re-submit.
    await assignCategoryApi(manager, customId, [owenId]);
    const sameAgain = await assignCategoryApi(manager, customId, [owenId]);
    expect(sameAgain.employeeIds).toEqual([owenId]);
    expect(sameAgain.payCategory.assignedEmployeeCount).toBe(1);

    // Staff API POST creates uncategorized staff and rejects category fields; PATCH assigned conflict 409 no writes.
    const dirNow = await loadDirectory(manager);
    const staffBase = {
      firstName: "API",
      lastName: "Staff",
      preferredName: "API",
      email: "e2e.phase14.api@kestrel.test",
      phone: "0400 123 456",
      employmentType: "casual",
      startDate: "2026-12-30",
      primaryLocationId: Number(dirNow.locations[0].id),
      areaId: Number(dirNow.areas[0].id),
      hourlyRateCents: 3125,
      annualLeaveDays: 0,
      sickLeaveDays: 0,
      role: "employee",
      active: true,
    };
    expectJsonError(await manager.post("/api/staff", { data: { ...staffBase, payCategoryId: 1 } }), 400);
    const createdStaff = expectJsonContent(await manager.post("/api/staff", { data: staffBase }), 201).staff;
    expect(createdStaff).toMatchObject({ payCategoryId: null, payCategoryName: null, hourlyRateCents: 3125 });
    // Remove the temp staff created by this test (no delete API): direct DB cleanup after API checks.
    const beforeConflict = expectJsonContent(await manager.get(`/api/staff/${owenId}`), 200).staff;
    expectJsonError(
      await manager.patch(`/api/staff/${owenId}`, {
        data: { preferredName: "Should Not Persist", hourlyRateCents: 4000 },
      }),
      409,
    );
    const afterConflict = expectJsonContent(await manager.get(`/api/staff/${owenId}`), 200).staff;
    expect(afterConflict).toMatchObject({
      preferredName: beforeConflict.preferredName,
      payCategoryId: customId,
      hourlyRateCents: 3600,
    });
    expectJsonContent(await manager.patch(`/api/staff/${owenId}`, { data: { hourlyRateCents: 3600, phone: "0400 999 000" } }), 200);
    const unchangedRate = expectJsonContent(await manager.get(`/api/staff/${owenId}`), 200).staff;
    expect(unchangedRate.hourlyRateCents).toBe(3600);
    expect(unchangedRate.phone).toBe("0400 999 000");
    expectJsonContent(await manager.patch(`/api/staff/${owenId}`, { data: { phone: beforeConflict.phone } }), 200);

    // /api/profile omits rate/category fields for manager and employee; employee schedule omits category/cost fields.
    const managerProfile = expectJsonContent(await manager.get("/api/profile"), 200).profile;
    const employeeProfile = expectJsonContent(await employee.get("/api/profile"), 200).profile;
    for (const profile of [managerProfile, employeeProfile]) {
      const keys = Object.keys(profile);
      for (const forbidden of ["hourlyRateCents", "payCategoryId", "payCategoryName"]) {
        expect(keys, `profile must omit ${forbidden}`).not.toContain(forbidden);
      }
    }
    const employeeProfilePatched = expectJsonContent(
      await employee.patch("/api/profile", { data: { preferredName: "Owen" } }),
      200,
    ).profile;
    for (const forbidden of ["hourlyRateCents", "payCategoryId", "payCategoryName"]) {
      expect(Object.keys(employeeProfilePatched)).not.toContain(forbidden);
    }
    const scheduleRes = await employee.get("/api/schedule?weekStart=2027-03-01");
    expect(scheduleRes.status).toBe(200);
    for (const forbidden of ["costs", "hourlyRateCents", "costCents", "payCategory", "normalRateCents", "sundayRateCents", "publicHolidayRateCents"]) {
      expect(scheduleRes.text).not.toContain(forbidden);
    }

    // DELETE semantics: in-use 409, invalid/conflicting/missing options with zero writes, replacement, unassign, unused.
    expectJsonError(await manager.delete(`/api/pay-categories/${customId}`), 409);
    expectJsonError(await manager.delete(`/api/pay-categories/${customId}?replacementCategoryId=${customId}`), 400);
    expectJsonError(await manager.delete(`/api/pay-categories/${customId}?replacementCategoryId=0`), 400);
    expectJsonError(await manager.delete(`/api/pay-categories/${customId}?replacementCategoryId=999999`), 404);
    expectJsonError(await manager.delete(`/api/pay-categories/${customId}?replacementCategoryId=2&unassignEmployees=true`), 400);
    expectJsonError(await manager.delete(`/api/pay-categories/${customId}?unassignEmployees=maybe`), 400);
    expectJsonError(await manager.delete("/api/pay-categories/abc"), 400);
    expectJsonError(await manager.delete("/api/pay-categories/999999"), 404);
    expect((await listCategories(manager)).some((row) => Number(row.id) === customId)).toBe(true);
    expect(expectJsonContent(await manager.get(`/api/staff/${owenId}`), 200).staff.payCategoryId).toBe(customId);

    const replaced = expectJsonContent(
      await manager.delete(`/api/pay-categories/${customId}?replacementCategoryId=2`),
      200,
    );
    expect(replaced).toEqual({
      ok: true,
      deletedCategoryId: customId,
      replacementCategoryId: 2,
      moved: { employeeCount: 1 },
    });
    owenStaff = expectJsonContent(await manager.get(`/api/staff/${owenId}`), 200).staff;
    expect(owenStaff).toMatchObject({ payCategoryId: 2, payCategoryName: "Part-time(Employees)", hourlyRateCents: 0 });
    expect((await listCategories(manager)).some((row) => Number(row.id) === customId)).toBe(false);

    const unassignCreate = await createCategoryApi(manager, {
      name: "API Unassign Custom",
      normalRateCents: 4100,
      sundayRateCents: 5000,
      publicHolidayRateCents: 8000,
    });
    await assignCategoryApi(manager, Number(unassignCreate.id), [owenId]);
    expect(expectJsonContent(await manager.get(`/api/staff/${owenId}`), 200).staff.hourlyRateCents).toBe(4100);
    const unassignedDelete = expectJsonContent(
      await manager.delete(`/api/pay-categories/${unassignCreate.id}?unassignEmployees=true`),
      200,
    );
    expect(unassignedDelete).toEqual({
      ok: true,
      deletedCategoryId: Number(unassignCreate.id),
      replacementCategoryId: null,
      moved: { employeeCount: 1 },
    });
    owenStaff = expectJsonContent(await manager.get(`/api/staff/${owenId}`), 200).staff;
    expect(owenStaff).toMatchObject({ payCategoryId: null, payCategoryName: null, hourlyRateCents: 4100 });

    const unusedCreate = await createCategoryApi(manager, {
      name: "API Unused Custom",
      normalRateCents: 100,
      sundayRateCents: 200,
      publicHolidayRateCents: 300,
    });
    const unusedDeleted = expectJsonContent(await manager.delete(`/api/pay-categories/${unusedCreate.id}`), 200);
    expect(unusedDeleted).toEqual({
      ok: true,
      deletedCategoryId: Number(unusedCreate.id),
      replacementCategoryId: null,
      moved: { employeeCount: 0 },
    });
  } finally {
    await cleanupPayCategories(manager);
    try {
      // Remove temp staff row created in this test (no public delete API).
      execSql(
        "DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE email = ?)",
        "e2e.phase14.api@kestrel.test",
      );
      execSql(
        "DELETE FROM employee_profiles WHERE user_id IN (SELECT id FROM users WHERE email = ?)",
        "e2e.phase14.api@kestrel.test",
      );
      execSql("DELETE FROM users WHERE email = ?", "e2e.phase14.api@kestrel.test");
    } catch {
      // best effort during red phase
    }
  }
});

test("AC-61 desktop 1280px: Pay Categories list/rates, create/edit defaults, mass assignment move/unassign persistence, delete dialog rules/error alerts, Staff read-only derived rate, no overflow", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owenId = dir.staffId("owen@kestrel.test");
  const soraId = dir.staffId("sora@kestrel.test");
  const liamId = dir.staffId("liam@kestrel.test");
  await page.setViewportSize(DESKTOP);
  try {
    await cleanupPayCategories(manager);

    // Fixtures for delete flows created via API (unused/replace/unassign).
    const replaceCat = await createCategoryApi(manager, {
      name: "UI Delete Replace",
      normalRateCents: 3900,
      sundayRateCents: 4900,
      publicHolidayRateCents: 7500,
    });
    await assignCategoryApi(manager, Number(replaceCat.id), [soraId]);
    const unassignCat = await createCategoryApi(manager, {
      name: "UI Delete Unassign",
      normalRateCents: 3950,
      sundayRateCents: 4950,
      publicHolidayRateCents: 7550,
    });
    await assignCategoryApi(manager, Number(unassignCat.id), [liamId]);
    await createCategoryApi(manager, {
      name: "UI Delete Unused",
      normalRateCents: 111,
      sundayRateCents: 222,
      publicHolidayRateCents: 333,
    });

    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    const nav = desktopNav(page);
    const navLink = nav.getByRole("link", { name: "Pay Categories", exact: true });
    await expect(navLink).toBeVisible();
    await expect(navLink).toHaveAttribute("href", "/pay-categories");
    await navLink.click();
    await expect(page).toHaveURL(/\/pay-categories$/);
    await expect(page.locator('[data-testid="pay-categories-page"]')).toBeVisible();
    await expect(page.getByRole("heading", { name: "Pay Categories", level: 1 })).toBeVisible();
    await expectNoHorizontalOverflow(page, "desktop /pay-categories");

    // Default list rates/counts exact formatting.
    await expect(page.locator('[data-testid="pay-category-row"]')).toHaveCount(6);
    const casualRow = categoryRow(page, "Casual");
    await expect(casualRow.locator('[data-testid="pay-category-name"]')).toHaveText("Casual");
    await expect(casualRow.locator('[data-testid="pay-category-normal-rate"]')).toHaveText("$33.05/hr");
    await expect(casualRow.locator('[data-testid="pay-category-sunday-rate"]')).toHaveText("$46.00/hr");
    await expect(casualRow.locator('[data-testid="pay-category-public-holiday-rate"]')).toHaveText("$72.00/hr");
    await expect(casualRow.locator('[data-testid="pay-category-assigned-count"]')).toHaveText("0 assigned");
    await expect(casualRow).toContainText("Normal");
    await expect(casualRow).toContainText("Sunday");
    await expect(casualRow).toContainText("Public holiday");
    const ptRow = categoryRow(page, "Part-time(Employees)");
    await expect(ptRow.locator('[data-testid="pay-category-normal-rate"]')).toHaveText("$0.00/hr");
    await expect(ptRow.locator('[data-testid="pay-category-sunday-rate"]')).toHaveText("$0.00/hr");
    await expect(ptRow.locator('[data-testid="pay-category-public-holiday-rate"]')).toHaveText("$0.00/hr");

    // Create custom category through the form.
    await page.getByRole("button", { name: /^add pay category$/i }).click();
    const form = categoryForm(page);
    await expect(form).toBeVisible();
    await fillCategoryForm(page, {
      name: "Desktop Custom",
      normal: "35.00",
      sunday: "45.50",
      publicHoliday: "70.25",
    });
    await form.getByRole("button", { name: /^save category$/i }).click();
    await expect(form).toHaveCount(0);
    await expect(page.getByRole("status")).toContainText(/saved|updated/i);
    const desktopRow = categoryRow(page, "Desktop Custom");
    await expect(desktopRow).toBeVisible();
    await expect(desktopRow.locator('[data-testid="pay-category-normal-rate"]')).toHaveText("$35.00/hr");
    await expect(desktopRow.locator('[data-testid="pay-category-sunday-rate"]')).toHaveText("$45.50/hr");
    await expect(desktopRow.locator('[data-testid="pay-category-public-holiday-rate"]')).toHaveText("$70.25/hr");
    await expect(desktopRow.locator('[data-testid="pay-category-assigned-count"]')).toHaveText("0 assigned");
    await page.reload();
    await expect(categoryRow(page, "Desktop Custom")).toBeVisible();

    // Edit custom category and a default category; reload persistence.
    await categoryRow(page, "Desktop Custom")
      .getByRole("button", { name: /^edit desktop custom$/i })
      .click();
    await expect(categoryForm(page)).toBeVisible();
    await expect(categoryForm(page).getByLabel(/^Name$/i)).toHaveValue("Desktop Custom");
    await expect(categoryForm(page).getByLabel(/Normal rate \(AUD\/hr\)/i)).toHaveValue("35.00");
    await expect(categoryForm(page).getByLabel(/Sunday rate \(AUD\/hr\)/i)).toHaveValue("45.50");
    await expect(categoryForm(page).getByLabel(/Public holiday rate \(AUD\/hr\)/i)).toHaveValue("70.25");
    await fillCategoryForm(page, { name: "Desktop Edited", normal: "36.10", sunday: "46.60", publicHoliday: "72.10" });
    await categoryForm(page).getByRole("button", { name: /^save category$/i }).click();
    await expect(categoryForm(page)).toHaveCount(0);
    const editedRow = categoryRow(page, "Desktop Edited");
    await expect(editedRow).toBeVisible();
    await expect(editedRow.locator('[data-testid="pay-category-normal-rate"]')).toHaveText("$36.10/hr");

    await categoryRow(page, "Casual").getByRole("button", { name: /^edit casual$/i }).click();
    await expect(categoryForm(page).getByLabel(/^Name$/i)).toHaveValue("Casual");
    await expect(categoryForm(page).getByLabel(/Normal rate \(AUD\/hr\)/i)).toHaveValue("33.05");
    await fillCategoryForm(page, { sunday: "47.00" });
    await categoryForm(page).getByRole("button", { name: /^save category$/i }).click();
    await expect(categoryRow(page, "Casual").locator('[data-testid="pay-category-sunday-rate"]')).toHaveText("$47.00/hr");
    await page.reload();
    await expect(categoryRow(page, "Casual").locator('[data-testid="pay-category-sunday-rate"]')).toHaveText("$47.00/hr");
    await expect(categoryRow(page, "Desktop Edited")).toBeVisible();

    // Mass assignment: tick Owen + Tessa, save, reload/pre-ticked, uncheck Tessa, move Owen to Casual, unassign.
    const editedId = Number((await listCategories(manager)).find((row) => row.name === "Desktop Edited")!.id);
    await openAssignPanel(page, "Desktop Edited");
    const panel = assignPanel(page, editedId);
    await expect(panel).toBeVisible();
    const owenBox = assignCheckbox(page, editedId, "Owen Patel", "owen@kestrel.test");
    const tessaBox = assignCheckbox(page, editedId, "Tessa Brooks", "tessa@kestrel.test");
    await expect(owenBox).not.toBeChecked();
    await expect(panel.locator('[data-testid="mass-assignment-employee"]', { hasText: "Owen Patel" })).toBeVisible();
    await expect(panel).toContainText("owen@kestrel.test");
    await owenBox.check();
    await tessaBox.check();
    await panel.getByRole("button", { name: /^save assignments$/i }).click();
    await expect(page.getByRole("status")).toContainText(/saved|updated/i);
    await expect(categoryRow(page, "Desktop Edited").locator('[data-testid="pay-category-assigned-count"]')).toHaveText("2 assigned");
    await page.reload();
    await expect(categoryRow(page, "Desktop Edited").locator('[data-testid="pay-category-assigned-count"]')).toHaveText("2 assigned");
    await openAssignPanel(page, "Desktop Edited");
    await expect(assignCheckbox(page, editedId, "Owen Patel", "owen@kestrel.test")).toBeChecked();
    await expect(assignCheckbox(page, editedId, "Tessa Brooks", "tessa@kestrel.test")).toBeChecked();
    await expect(
      assignPanel(page, editedId).locator(
        '[data-testid="mass-assignment-row"][data-employee-id="' + owenId + '"] [data-testid="mass-assignment-current-category"]',
      ),
    ).toHaveText("Desktop Edited");

    // Uncheck Tessa -> unassigns her, count 1.
    await assignCheckbox(page, editedId, "Tessa Brooks", "tessa@kestrel.test").uncheck();
    await assignPanel(page, editedId).getByRole("button", { name: /^save assignments$/i }).click();
    await expect(categoryRow(page, "Desktop Edited").locator('[data-testid="pay-category-assigned-count"]')).toHaveText("1 assigned");
    await closeAssignPanelIfOpen(page, editedId);

    // Move Owen to Casual via Casual checklist; both counts update.
    const casualId = 1;
    await openAssignPanel(page, "Casual");
    await expect(assignCheckbox(page, casualId, "Owen Patel", "owen@kestrel.test")).not.toBeChecked();
    await assignCheckbox(page, casualId, "Owen Patel", "owen@kestrel.test").check();
    await assignPanel(page, casualId).getByRole("button", { name: /^save assignments$/i }).click();
    await expect(categoryRow(page, "Casual").locator('[data-testid="pay-category-assigned-count"]')).toHaveText("1 assigned");
    await expect(categoryRow(page, "Desktop Edited").locator('[data-testid="pay-category-assigned-count"]')).toHaveText("0 assigned");
    await closeAssignPanelIfOpen(page, casualId);

    // API failure during mass assignment: alert retains previous persisted state.
    await page.route("**/api/pay-categories/*/employees", async (route) => {
      if (route.request().method() === "PUT") {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "Simulated assignment failure" }),
        });
      } else {
        await route.continue();
      }
    });
    await openAssignPanel(page, "Desktop Edited");
    await assignCheckbox(page, editedId, "Tessa Brooks", "tessa@kestrel.test").check();
    await assignPanel(page, editedId).getByRole("button", { name: /^save assignments$/i }).click();
    await expect(page.getByRole("alert")).toContainText(/Simulated assignment failure|assignment/i);
    await expect(categoryRow(page, "Desktop Edited").locator('[data-testid="pay-category-assigned-count"]')).toHaveText("0 assigned");
    await assignPanel(page, editedId).getByRole("button", { name: /^cancel$/i }).click();
    await page.unroute("**/api/pay-categories/*/employees");

    // API failure during create: alert and form values retained; no row added.
    await page.route("**/api/pay-categories", async (route) => {
      if (route.request().method() === "POST") {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "Simulated create failure" }),
        });
      } else {
        await route.continue();
      }
    });
    await page.getByRole("button", { name: /^add pay category$/i }).click();
    await fillCategoryForm(page, { name: "Should Fail", normal: "20.00", sunday: "25.00", publicHoliday: "30.00" });
    await categoryForm(page).getByRole("button", { name: /^save category$/i }).click();
    await expect(page.getByRole("alert")).toContainText(/Simulated create failure/);
    await expect(categoryForm(page)).toBeVisible();
    await expect(categoryForm(page).getByLabel(/^Name$/i)).toHaveValue("Should Fail");
    await expect(categoryRow(page, "Should Fail")).toHaveCount(0);
    await categoryForm(page).getByRole("button", { name: /^cancel$/i }).click();
    await page.unroute("**/api/pay-categories");

    // Delete dialog rules: in-use replacement with Cancel/Escape/backdrop zero request then confirm.
    const deleteRequests: string[] = [];
    const onRequest = (request: import("@playwright/test").Request) => {
      if (request.method() === "DELETE" && request.url().includes("/api/pay-categories/")) {
        deleteRequests.push(request.url());
      }
    };
    page.on("request", onRequest);
    const replaceRow = categoryRow(page, "UI Delete Replace");
    await expect(replaceRow.locator('[data-testid="pay-category-assigned-count"]')).toHaveText("1 assigned");
    await replaceRow.getByRole("button", { name: /^delete ui delete replace$/i }).click();
    let dialog = deleteDialog(page);
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-testid="delete-affected-count"]')).toContainText(/1 assigned employee/i);
    const confirm = dialog.locator('[data-testid="confirm-delete-category"]');
    await expect(confirm).toBeDisabled();
    const replacementSelect = dialog.getByLabel(/^Replacement category$/i);
    await replacementSelect.selectOption({ label: "Casual" });
    await expect(confirm).toBeEnabled();
    await dialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(deleteDialog(page)).toHaveCount(0);
    await expect(categoryRow(page, "UI Delete Replace")).toBeVisible();
    expect(deleteRequests, "Cancel must send no DELETE request").toHaveLength(0);

    await categoryRow(page, "UI Delete Replace").getByRole("button", { name: /^delete ui delete replace$/i }).click();
    await expect(deleteDialog(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(deleteDialog(page)).toHaveCount(0);
    expect(deleteRequests, "Escape must send no DELETE request").toHaveLength(0);

    await categoryRow(page, "UI Delete Replace").getByRole("button", { name: /^delete ui delete replace$/i }).click();
    await expect(deleteDialog(page)).toBeVisible();
    await page.locator(".hl-overlay").click({ position: { x: 3, y: 3 } });
    await expect(deleteDialog(page)).toHaveCount(0);
    expect(deleteRequests, "Backdrop click must send no DELETE request").toHaveLength(0);

    await categoryRow(page, "UI Delete Replace").getByRole("button", { name: /^delete ui delete replace$/i }).click();
    dialog = deleteDialog(page);
    await dialog.getByLabel(/^Replacement category$/i).selectOption({ label: "Casual" });
    await dialog.locator('[data-testid="confirm-delete-category"]').click();
    await expect(categoryRow(page, "UI Delete Replace")).toHaveCount(0);
    await expect(page.getByRole("status")).toContainText(/saved|deleted|updated/i);
    expect(deleteRequests).toHaveLength(1);
    expect(deleteRequests[0]).toContain("replacementCategoryId=1");
    const soraStaff = expectJsonContent(await manager.get(`/api/staff/${soraId}`), 200).staff;
    expect(soraStaff).toMatchObject({ payCategoryId: 1, hourlyRateCents: 3305 });

    // Delete in-use with Leave employees unassigned.
    await categoryRow(page, "UI Delete Unassign").getByRole("button", { name: /^delete ui delete unassign$/i }).click();
    dialog = deleteDialog(page);
    await dialog.getByLabel(/^Replacement category$/i).selectOption({ label: "Leave employees unassigned" });
    await dialog.locator('[data-testid="confirm-delete-category"]').click();
    await expect(categoryRow(page, "UI Delete Unassign")).toHaveCount(0);
    const liamStaff = expectJsonContent(await manager.get(`/api/staff/${liamId}`), 200).staff;
    expect(liamStaff).toMatchObject({ payCategoryId: null, hourlyRateCents: 3950 });

    // Delete unused: confirm enabled immediately, affected 0.
    await categoryRow(page, "UI Delete Unused").getByRole("button", { name: /^delete ui delete unused$/i }).click();
    dialog = deleteDialog(page);
    await expect(dialog.locator('[data-testid="delete-affected-count"]')).toContainText(/0 assigned employees/i);
    await expect(dialog.locator('[data-testid="confirm-delete-category"]')).toBeEnabled();
    await dialog.locator('[data-testid="confirm-delete-category"]').click();
    await expect(categoryRow(page, "UI Delete Unused")).toHaveCount(0);

    // Last-category guard error surfaces in role=alert and retains the row.
    const probe = await createCategoryApi(manager, {
      name: "Last Guard Probe",
      normalRateCents: 10,
      sundayRateCents: 20,
      publicHolidayRateCents: 30,
    });
    await page.reload();
    await page.route(`**/api/pay-categories/${probe.id}*`, async (route) => {
      if (route.request().method() === "DELETE") {
        await route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({ error: "At least one pay category must remain" }),
        });
      } else {
        await route.continue();
      }
    });
    await categoryRow(page, "Last Guard Probe").getByRole("button", { name: /^delete last guard probe$/i }).click();
    dialog = deleteDialog(page);
    await dialog.locator('[data-testid="confirm-delete-category"]').click();
    await expect(page.getByRole("alert")).toContainText(/at least one|remain|category/i);
    await expect(deleteDialog(page)).toBeVisible();
    await expect(categoryRow(page, "Last Guard Probe")).toBeVisible();
    await dialog.getByRole("button", { name: /^cancel$/i }).click();
    await page.unroute(`**/api/pay-categories/${probe.id}*`);
    page.off("request", onRequest);

    // Staff UI: Owen assigned to Casual -> category name + disabled/read-only derived rate + guidance.
    await page.goto("/staff");
    await expect(page.locator('[data-testid="deputy-staff"]')).toBeVisible();
    const owenStaffRow = page.locator('tr:has([data-testid="staff-name"]:has-text("Owen Patel"))');
    await expect(owenStaffRow.locator('[data-testid="staff-category"]')).toHaveText("Casual");
    await owenStaffRow.getByRole("button", { name: /^edit$/i }).click();
    const rateInput = page.locator("#staff-hourly-rate");
    await expect(rateInput).toBeDisabled();
    await expect(rateInput).toHaveValue("33.05");
    await expect(page.locator('[data-testid="staff-assigned-category"]')).toContainText("Casual");
    await expect(page.locator('[data-testid="staff-rate-category-guidance"]')).toContainText(/category|unassign/i);
    await page.getByRole("button", { name: /^cancel$/i }).click();

    // Uncategorized Tessa keeps editable hourly rate and persists changes.
    const tessaRow = page.locator('tr:has([data-testid="staff-name"]:has-text("Tessa Brooks"))');
    await expect(tessaRow.locator('[data-testid="staff-category"]')).toHaveText("Unassigned");
    await tessaRow.getByRole("button", { name: /^edit$/i }).click();
    const tessaRate = page.locator("#staff-hourly-rate");
    await expect(tessaRate).toBeEnabled();
    await expect(tessaRate).not.toHaveAttribute("readonly", /.*/);
    await expect(tessaRate).toHaveValue("36.10");
    await tessaRate.fill("31.25");
    await page.getByRole("button", { name: /^save$/i }).click();
    await expect(page.getByRole("status")).toBeVisible();
    await page.reload();
    const tessaRowReload = page.locator('tr:has([data-testid="staff-name"]:has-text("Tessa Brooks"))');
    await expect(tessaRowReload.locator('[data-testid="staff-category"]')).toHaveText("Unassigned");
    await tessaRowReload.getByRole("button", { name: /^edit$/i }).click();
    await expect(page.locator("#staff-hourly-rate")).toHaveValue("31.25");
    await expectNoHorizontalOverflow(page, "desktop /staff after rate edit");
  } finally {
    await cleanupPayCategories(manager);
  }
});

test("AC-61 manager mobile 390px: Pay Categories drawer/nav/topbar, list rates, create/edit, mass assignment, delete choice fit, touch targets, no overflow and employee/unauth RBAC", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const manager = await managerClient();
  await page.setViewportSize(MOBILE);
  try {
    await cleanupPayCategories(manager);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await expect(page.locator(".hl-app--manager")).toBeVisible();

    // Employee nav/drawer never exposes Pay Categories.
    await openAccountMenu(page);
    const managerDrawer = page.locator('[data-testid="deputy-account-drawer"]');
    await expect(managerDrawer).toBeVisible();
    const drawerLink = managerDrawer.getByRole("link", { name: /^Pay Categories$/i });
    await expect(drawerLink).toBeVisible();
    await expect(drawerLink).toHaveAttribute("href", "/pay-categories");
    await expectTouchTarget(drawerLink, "Mobile drawer Pay Categories");
    await drawerLink.click();
    await expect(page).toHaveURL(/\/pay-categories$/);
    await expect(managerDrawer).toHaveCount(0);
    const topbar = page.locator('[data-testid="deputy-topbar"]');
    await expect(topbar.getByRole("heading", { name: /^Pay Categories$/i })).toBeVisible();
    await expect(topbar.getByRole("link", { name: /^Back$/i })).toBeVisible();
    await expect(page.locator('[data-testid="pay-categories-page"]')).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile /pay-categories");

    await expect(categoryRow(page, "Casual").locator('[data-testid="pay-category-normal-rate"]')).toHaveText("$33.05/hr");
    await expect(categoryRow(page, "Casual").locator('[data-testid="pay-category-sunday-rate"]')).toHaveText("$46.00/hr");
    await expect(categoryRow(page, "Casual").locator('[data-testid="pay-category-public-holiday-rate"]')).toHaveText("$72.00/hr");
    await expect(categoryRow(page, "Casual").locator('[data-testid="pay-category-assigned-count"]')).toHaveText("0 assigned");

    const addButton = page.getByRole("button", { name: /^add pay category$/i });
    await expectTouchTarget(addButton, "Add pay category");
    await addButton.click();
    await fillCategoryForm(page, {
      name: "Mobile Custom",
      normal: "34.20",
      sunday: "44.40",
      publicHoliday: "69.60",
    });
    await expectTouchTarget(page.getByLabel(/^Name$/i), "Name input");
    await expectTouchTarget(categoryForm(page).getByLabel(/Normal rate \(AUD\/hr\)/i), "Normal rate input");
    await expectTouchTarget(categoryForm(page).getByRole("button", { name: /^save category$/i }), "Save category");
    await categoryForm(page).getByRole("button", { name: /^save category$/i }).click();
    await expect(categoryForm(page)).toHaveCount(0);
    await expect(categoryRow(page, "Mobile Custom").locator('[data-testid="pay-category-normal-rate"]')).toHaveText("$34.20/hr");
    await expect(page.getByRole("status")).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile /pay-categories after create");
    await page.reload();
    await expect(categoryRow(page, "Mobile Custom")).toBeVisible();

    // Edit mobile custom.
    await categoryRow(page, "Mobile Custom").getByRole("button", { name: /^edit mobile custom$/i }).click();
    await fillCategoryForm(page, { sunday: "48.00" });
    await categoryForm(page).getByRole("button", { name: /^save category$/i }).click();
    await expect(categoryRow(page, "Mobile Custom").locator('[data-testid="pay-category-sunday-rate"]')).toHaveText("$48.00/hr");

    // Mass assign Sora, reload persists.
    const mobileId = Number((await listCategories(manager)).find((row) => row.name === "Mobile Custom")!.id);
    await openAssignPanel(page, "Mobile Custom");
    const mobilePanel = assignPanel(page, mobileId);
    await expect(mobilePanel).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile mass assignment panel");
    await expectTouchTarget(mobilePanel.getByRole("button", { name: /^save assignments$/i }), "Save assignments");
    await assignCheckbox(page, mobileId, "Sora Chen", "sora@kestrel.test").check();
    await mobilePanel.getByRole("button", { name: /^save assignments$/i }).click();
    await expect(categoryRow(page, "Mobile Custom").locator('[data-testid="pay-category-assigned-count"]')).toHaveText("1 assigned");
    await page.reload();
    await openAssignPanel(page, "Mobile Custom");
    await expect(assignCheckbox(page, mobileId, "Sora Chen", "sora@kestrel.test")).toBeChecked();

    // Delete dialog fits viewport, choice flow works, Escape closes without request.
    const mobileDeleteRequests: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "DELETE" && request.url().includes("/api/pay-categories/")) {
        mobileDeleteRequests.push(request.url());
      }
    });
    await categoryRow(page, "Mobile Custom").getByRole("button", { name: /^delete mobile custom$/i }).click();
    const dialog = deleteDialog(page);
    await expect(dialog).toBeVisible();
    const dialogBox = await dialog.boundingBox();
    expect(dialogBox).not.toBeNull();
    expect(dialogBox!.x).toBeGreaterThanOrEqual(-1);
    expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(391);
    await expect(dialog.locator('[data-testid="delete-affected-count"]')).toContainText(/1 assigned employee/i);
    await expect(dialog.locator('[data-testid="confirm-delete-category"]')).toBeDisabled();
    await dialog.getByLabel(/^Replacement category$/i).selectOption({ label: "Leave employees unassigned" });
    await expectTouchTarget(dialog.locator('[data-testid="confirm-delete-category"]'), "Delete category");
    await page.keyboard.press("Escape");
    await expect(deleteDialog(page)).toHaveCount(0);
    expect(mobileDeleteRequests).toHaveLength(0);

    await categoryRow(page, "Mobile Custom").getByRole("button", { name: /^delete mobile custom$/i }).click();
    await deleteDialog(page).getByLabel(/^Replacement category$/i).selectOption({ label: "Leave employees unassigned" });
    await deleteDialog(page).locator('[data-testid="confirm-delete-category"]').click();
    await expect(categoryRow(page, "Mobile Custom")).toHaveCount(0);
    expect(mobileDeleteRequests).toHaveLength(1);
    expect(mobileDeleteRequests[0]).toContain("unassignEmployees=true");
    await expectNoHorizontalOverflow(page, "mobile /pay-categories after delete");

    // Employee and unauthenticated RBAC.
    await page.context().clearCookies();
    await page.goto("/pay-categories");
    await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await expect(page.locator(".hl-app--employee")).toBeVisible();
    await expect(mobileNav(page).locator('a[href="/pay-categories"]')).toHaveCount(0);
    await openAccountMenu(page);
    await expect(
      page.locator('[data-testid="deputy-account-drawer"] a[href="/pay-categories"]'),
    ).toHaveCount(0);
    await page.goto("/pay-categories");
    await expect(page).toHaveURL(/\/home(?:\?.*)?$/);
    await expectNoHorizontalOverflow(page, "employee blocked from /pay-categories");
  } finally {
    await cleanupPayCategories(manager);
  }
});

test("AC-62 integration: Schedule shows category weekday/Sunday/public-holiday costs and Payroll draft preview recomputes category day rates (desktop UI + API)", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const manager = await managerClient();
  const dir: Directory = await loadDirectory(manager);
  const owenId = dir.staffId("owen@kestrel.test");
  const locationId = Number(dir.locations.find((loc) => loc.name === "Digipark Sydney")?.id ?? 1);
  const areaId = Number(dir.areas[0].id);
  const snapshot = snapshotPhase4();
  const baselineSettings = await getPayrollSettings(manager);
  const shiftIds: number[] = [];
  await page.setViewportSize(DESKTOP);
  try {
    await cleanupPayCategories(manager);
    await assignCategoryApi(manager, 1, [owenId]);
    await createHoliday(manager, { date: "2028-03-10", name: "Phase14 E2E Holiday" });

    const weekStart = weekStartOf("2028-03-06");
    expect(weekStart).toBe("2028-03-06");
    // Shifts: Mon weekday 8h (26440), Fri public holiday 8h (57600), Sun 8h (36800), plus open excluded.
    for (const [date, startTime, endTime] of [
      ["2028-03-06", "09:00", "17:00"],
      ["2028-03-10", "09:00", "17:00"],
      ["2028-03-12", "09:00", "17:00"],
    ] as const) {
      const shift = await createShift(manager, dir, "owen@kestrel.test", {
        date,
        startTime,
        endTime,
        breakMinutes: 0,
        locationId,
        areaId,
        status: "published",
        notes: "Phase14 cost fixture",
      });
      shiftIds.push(Number(shift.id));
    }
    const openRes = await manager.post("/api/shifts", {
      data: {
        employeeId: null,
        locationId,
        areaId,
        date: "2028-03-06",
        startTime: "09:00",
        endTime: "17:00",
        breakMinutes: 0,
        notes: "Phase14 open excluded",
        status: "published",
      },
    });
    expectJsonContent(openRes, 201);
    if (openRes.json()?.shift?.id) shiftIds.push(Number(openRes.json().shift.id));

    const expectedWeekly = 26440 + 57600 + 36800;
    const scheduleCosts = expectJsonContent(
      await manager.get(`/api/schedule?weekStart=2028-03-06`),
      200,
    ).costs as Record<string, any>;
    expect(scheduleCosts.dailyCents["2028-03-06"]).toBe(26440);
    expect(scheduleCosts.dailyCents["2028-03-10"]).toBe(57600);
    expect(scheduleCosts.dailyCents["2028-03-12"]).toBe(36800);
    expect(scheduleCosts.weeklyCents).toBe(expectedWeekly);

    // Manager desktop Schedule displays exact formatted daily/weekly costs.
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await page.goto("/schedule?weekStart=2028-03-06");
    await expect(page.locator('[data-testid="schedule-toolbar"]')).toBeVisible();
    const monCost = page.locator('[data-testid="day-cost"][data-date="2028-03-06"]');
    const friCost = page.locator('[data-testid="day-cost"][data-date="2028-03-10"]');
    const sunCost = page.locator('[data-testid="day-cost"][data-date="2028-03-12"]');
    await expect(monCost).toHaveAttribute("data-cents", "26440");
    await expect(monCost).toContainText("$264.40");
    await expect(friCost).toHaveAttribute("data-cents", "57600");
    await expect(friCost).toContainText("$576.00");
    await expect(sunCost).toHaveAttribute("data-cents", "36800");
    await expect(sunCost).toContainText("$368.00");
    const weeklyCost = page.locator('[data-testid="weekly-cost"]');
    await expect(weeklyCost).toHaveAttribute("data-cents", String(expectedWeekly));
    await expect(weeklyCost).toContainText("$1,208.40");
    await expectNoHorizontalOverflow(page, "desktop schedule category costs");

    // Payroll draft preview: approved entries Mon 8h, Tue 9h, Fri PH 8h, Sun 8h.
    await createApprovedEntryFor(manager, dir, "owen@kestrel.test", "2028-03-06", "09:00", "17:00");
    await createApprovedEntryFor(manager, dir, "owen@kestrel.test", "2028-03-07", "09:00", "18:00");
    await createApprovedEntryFor(manager, dir, "owen@kestrel.test", "2028-03-10", "09:00", "17:00");
    await createApprovedEntryFor(manager, dir, "owen@kestrel.test", "2028-03-12", "09:00", "17:00");

    await page.goto("/payroll");
    await expect(page.locator('[data-testid="payroll-manager"]')).toBeVisible();
    await page.getByLabel(/^Period start$/i).fill("2028-03-06");
    await page.getByLabel(/^Period end$/i).fill("2028-03-12");
    await page.getByRole("button", { name: /^Create draft$/i }).click();
    const detail = page.locator('[data-testid="pay-run-detail"]');
    await expect(detail).toBeVisible();
    await expect(detail).toHaveAttribute("data-status", "draft");
    const runId = await detail.getAttribute("data-pay-run-id");
    expect(runId).toBeTruthy();
    const draftOrdinary = 26440 + 26440 + 57600 + 36800;
    const draftOvertime = 4958;
    const draftGross = draftOrdinary + draftOvertime;
    await expect(detail.locator('[data-testid="pay-run-total"][data-total="ordinaryPay"]')).toHaveAttribute("data-cents", String(draftOrdinary));
    await expect(detail.locator('[data-testid="pay-run-total"][data-total="overtimePay"]')).toHaveAttribute("data-cents", String(draftOvertime));
    await expect(detail.locator('[data-testid="pay-run-total"][data-total="gross"]')).toHaveAttribute("data-cents", String(draftGross));
    const owenCard = detail.locator(`[data-testid="pay-run-employee"][data-employee-id="${owenId}"]`);
    await expect(owenCard).toBeVisible();
    await expect(owenCard.locator('[data-testid="pay-line"][data-work-date="2028-03-10"]')).toHaveAttribute("data-day-type", "public_holiday");
    await expect(owenCard.locator('[data-testid="pay-line"][data-work-date="2028-03-12"]')).toHaveAttribute("data-day-type", "sunday");
    await expect(owenCard.locator('[data-testid="pay-line"][data-work-date="2028-03-06"]')).toContainText("$264.40");
    await expect(owenCard.locator('[data-testid="pay-line"][data-work-date="2028-03-10"]')).toContainText("$576.00");
    await expect(owenCard.locator('[data-testid="pay-line"][data-work-date="2028-03-12"]')).toContainText("$368.00");

    // Edit category rates -> Recalculate -> draft preview recomputes at new rates.
    const categoryEdit = await manager.patch("/api/pay-categories/1", {
      data: { normalRateCents: 3400, sundayRateCents: 4800, publicHolidayRateCents: 7500 },
    });
    expectJsonContent(categoryEdit, 200);
    await detail.getByRole("button", { name: /^Recalculate$/i }).click();
    const updatedOrdinary = 27200 + 27200 + 60000 + 38400;
    const updatedOvertime = 5100;
    const updatedGross = updatedOrdinary + updatedOvertime;
    await expect(detail.locator('[data-testid="pay-run-total"][data-total="ordinaryPay"]')).toHaveAttribute("data-cents", String(updatedOrdinary));
    await expect(detail.locator('[data-testid="pay-run-total"][data-total="overtimePay"]')).toHaveAttribute("data-cents", String(updatedOvertime));
    await expect(detail.locator('[data-testid="pay-run-total"][data-total="gross"]')).toHaveAttribute("data-cents", String(updatedGross));
    await expect(detail.locator('[data-testid="pay-run-total"][data-total="gross"]')).toContainText("$1579.00");

    // Finalise and verify snapshot stays immutable after another category rate edit.
    await detail.getByRole("button", { name: /^Finalise pay run$/i }).click();
    await expect(detail).toHaveAttribute("data-status", "finalised");
    await expect(detail.locator('[data-testid="pay-run-total"][data-total="gross"]')).toHaveAttribute("data-cents", String(updatedGross));
    expectJsonContent(
      await manager.patch("/api/pay-categories/1", {
        data: { normalRateCents: 4000, sundayRateCents: 5200, publicHolidayRateCents: 8200 },
      }),
      200,
    );
    await page.reload();
    const finalisedRow = page.locator(`[data-testid="pay-run-row"][data-pay-run-id="${runId}"]`);
    await expect(finalisedRow).toBeVisible();
    await finalisedRow.getByRole("button", { name: /^View$/i }).click();
    const reloadedDetail = page.locator('[data-testid="pay-run-detail"][data-status="finalised"]');
    await expect(reloadedDetail).toBeVisible();
    await expect(reloadedDetail.locator('[data-testid="pay-run-total"][data-total="gross"]')).toHaveAttribute("data-cents", String(updatedGross));
  } finally {
    await cleanupPhase4(snapshot, {
      manager,
      baselineSettings,
      shiftIds: shiftIds.filter((id): id is number => Number.isFinite(id)),
    });
    await cleanupPayCategories(manager);
  }
});
