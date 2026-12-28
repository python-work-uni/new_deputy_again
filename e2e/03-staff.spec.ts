/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import { loginClient, newClient, type HttpClient } from "./support/http";
import {
  expectJsonContent,
  expectJsonError,
  expectNoInternalLeak,
} from "./support/assertions";
import { SEED_MANAGER_EMAIL, SEED_PASSWORD } from "./support/env";
import { signIn, signOutViaUi } from "./support/ui";
import { execSql, queryAll, queryOne } from "./support/db";
import { createTemporaryLocation, deleteLocationQuietly } from "./support/phase2";

test.afterAll(() => {
  const rows = queryAll("SELECT id FROM users WHERE email LIKE 'e2e.%@kestrel.test'");
  for (const row of rows) {
    const id = Number(row.id);
    execSql("DELETE FROM sessions WHERE user_id = ?", id);
    execSql("DELETE FROM employee_profiles WHERE user_id = ?", id);
    execSql("DELETE FROM users WHERE id = ?", id);
  }
});

// AC-4: manager staff management (list/search/filter, create/edit/validate/
// deactivate/reactivate, last-active-manager protection) and employee
// self-profile/password change.

function uniqueSuffix(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function managerRefs(manager: HttpClient) {
  const locations = expectJsonContent(await manager.get("/api/locations"), 200).locations as Array<
    Record<string, any>
  >;
  const areas = expectJsonContent(await manager.get("/api/areas"), 200).areas as Array<Record<string, any>>;
  return { locations, areas };
}

async function createStaff(manager: HttpClient, overrides: Record<string, unknown> = {}) {
  const { locations, areas } = await managerRefs(manager);
  const suffix = uniqueSuffix();
  const payload: Record<string, unknown> = {
    firstName: "E2E",
    lastName: `Temp${suffix}`,
    preferredName: "Temp",
    email: `e2e.${suffix}@kestrel.test`,
    phone: "0400 123 456",
    employmentType: "casual",
    startDate: "2026-01-15",
    primaryLocationId: Number(locations[0].id),
    areaId: Number(areas[0].id),
    hourlyRateCents: 3125,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    role: "employee",
    ...overrides,
  };
  const res = await manager.post("/api/staff", { data: payload });
  return { payload, res, locations, areas };
}

async function staffList(manager: HttpClient): Promise<Array<Record<string, any>>> {
  const res = await manager.get("/api/staff");
  expectNoInternalLeak(res.text);
  return expectJsonContent(res, 200).staff as Array<Record<string, any>>;
}

test("AC-4: manager staff API lists, searches and filters staff", async () => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const tempLocation = await createTemporaryLocation(manager, "AC4 Temp Location");
  const { payload, res, locations, areas } = await createStaff(manager);
  expect(res.status, res.text).toBe(201);
  const created = expectJsonContent(res, 201).staff ?? expectJsonContent(res, 201);
  expect(created.email).toBe(payload.email);
  expect(created.preferredName).toBe("Temp");
  expect(created.employmentType).toBe("casual");
  expect(Number(created.hourlyRateCents)).toBe(3125);
  expect(Number(created.annualLeaveDays)).toBe(0);
  expect(Number(created.sickLeaveDays)).toBe(0);
  expect(created.active).toBe(true);

  const all = await staffList(manager);
  expect(all.length).toBeGreaterThanOrEqual(10);
  expect(all.some((s) => s.email === "owen@kestrel.test")).toBe(true);
  expect(all.some((s) => s.email === payload.email)).toBe(true);
  expect(JSON.stringify(all)).not.toMatch(/password_hash|passwordHash|token_hash|tokenHash/i);

  const searchEmail = await manager.get(`/api/staff?q=${encodeURIComponent(String(payload.email))}`);
  const searchEmailStaff = expectJsonContent(searchEmail, 200).staff as Array<Record<string, any>>;
  expect(searchEmailStaff.map((s) => s.email)).toEqual([payload.email]);

  const searchName = expectJsonContent(await manager.get("/api/staff?q=Owen"), 200).staff as Array<
    Record<string, any>
  >;
  expect(searchName.some((s) => s.email === "owen@kestrel.test")).toBe(true);
  expect(searchName.some((s) => s.email === "tessa@kestrel.test")).toBe(false);

  const secondLocation = locations.find((l) => l.id !== payload.primaryLocationId) ?? locations[1];
  const secondArea = areas.find((a) => a.id !== payload.areaId) ?? areas[1];
  const locFilter = expectJsonContent(
    await manager.get(`/api/staff?locationId=${Number(payload.primaryLocationId)}`),
    200,
  ).staff as Array<Record<string, any>>;
  expect(locFilter.length).toBeGreaterThan(0);
  expect(locFilter.every((s) => Number(s.primaryLocationId) === Number(payload.primaryLocationId))).toBe(true);

  const areaFilter = expectJsonContent(
    await manager.get(`/api/staff?areaId=${Number(payload.areaId)}`),
    200,
  ).staff as Array<Record<string, any>>;
  expect(areaFilter.every((s) => Number(s.areaId) === Number(payload.areaId))).toBe(true);

  const activeFilter = expectJsonContent(await manager.get("/api/staff?status=active"), 200).staff as Array<
    Record<string, any>
  >;
  expect(activeFilter.every((s) => s.active === true)).toBe(true);

  const deactivate = await manager.patch(`/api/staff/${created.id}`, { data: { active: false } });
  expectJsonContent(deactivate, 200);
  const inactiveFilter = expectJsonContent(await manager.get("/api/staff?status=inactive"), 200)
    .staff as Array<Record<string, any>>;
  expect(inactiveFilter.some((s) => s.email === payload.email)).toBe(true);
  expect(inactiveFilter.every((s) => s.active === false)).toBe(true);
  expect(activeFilter.some((s) => s.email === payload.email)).toBe(true);
  // Keep references used so both locations/areas are exercised for cleanup expectations.
  expect(secondLocation.id).not.toBeUndefined();
  expect(secondArea.id).not.toBeUndefined();
  expect(secondLocation.id).toBe(tempLocation.id);
  await deleteLocationQuietly(manager, tempLocation.id);
});

test("AC-4: create/edit staff validates all fields, uses integer cents and writes nothing on invalid payloads", async () => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const tempLocation = await createTemporaryLocation(manager, "AC4 Edit Temp Location");
  const { locations, areas } = await managerRefs(manager);
  const before = await staffList(manager);
  const valid = {
    firstName: "Valid",
    lastName: "Person",
    preferredName: "Val",
    email: `e2e.valid.${uniqueSuffix()}@kestrel.test`,
    phone: "0400 000 111",
    employmentType: "full-time",
    startDate: "2026-02-01",
    primaryLocationId: Number(locations[0].id),
    areaId: Number(areas[0].id),
    hourlyRateCents: 3456,
    annualLeaveDays: 12,
    sickLeaveDays: 7,
    role: "employee",
  };

  const createdRes = await manager.post("/api/staff", { data: valid });
  const createdBody = createdRes.json();
  expect(createdRes.status, createdRes.text).toBe(201);
  const created = createdBody.staff;
  expect(created.email).toBe(valid.email);
  expect(Number(created.hourlyRateCents)).toBe(3456);
  expect(Number(created.annualLeaveDays)).toBe(12);
  expect(Number(created.sickLeaveDays)).toBe(7);
  const createdId = Number(created.id);

  const afterValid = await staffList(manager);
  expect(afterValid.length).toBe(before.length + 1);

  const invalidPayloads: Array<{ label: string; payload: Record<string, unknown>; status: number | number[] }> = [
    { label: "duplicate email (case-insensitive)", payload: { ...valid, email: valid.email.toUpperCase() }, status: 409 },
    { label: "invalid email", payload: { ...valid, email: "not-an-email" }, status: 400 },
    { label: "missing first name", payload: { ...valid, firstName: "" }, status: 400 },
    { label: "whitespace-only first name", payload: { ...valid, firstName: "   " }, status: 400 },
    { label: "invalid employment type", payload: { ...valid, employmentType: "contract" }, status: 400 },
    { label: "invalid start date", payload: { ...valid, startDate: "2026-13-40" }, status: 400 },
    { label: "missing primary location", payload: { ...valid, primaryLocationId: 999999 }, status: 400 },
    { label: "missing area", payload: { ...valid, areaId: 999999 }, status: 400 },
    { label: "negative hourly rate", payload: { ...valid, hourlyRateCents: -100 }, status: 400 },
    { label: "fractional cents", payload: { ...valid, hourlyRateCents: 12.5 }, status: 400 },
    { label: "negative annual leave", payload: { ...valid, annualLeaveDays: -1 }, status: 400 },
    { label: "negative sick leave", payload: { ...valid, sickLeaveDays: -1 }, status: 400 },
    { label: "invalid role", payload: { ...valid, role: "admin" }, status: 400 },
  ];
  for (const item of invalidPayloads) {
    const email = item.label.startsWith("duplicate")
      ? valid.email.toUpperCase()
      : item.label === "invalid email"
        ? "not-an-email"
        : `bad.${uniqueSuffix()}@kestrel.test`;
    const res = await manager.post("/api/staff", {
      data: { ...item.payload, email },
    });
    expectJsonError(res, item.status);
  }
  const afterInvalid = await staffList(manager);
  expect(afterInvalid.length, "invalid staff creates must not insert any rows").toBe(afterValid.length);
  expect(afterInvalid.filter((s) => s.email === valid.email)).toHaveLength(1);

  // AC-48: blank or omitted last name is accepted for single-word names.
  const blankEmail = `e2e.blank.${uniqueSuffix()}@kestrel.test`;
  const blankLastRes = await manager.post("/api/staff", {
    data: { ...valid, firstName: "Elle", lastName: "", email: blankEmail },
  });
  const blankLast = expectJsonContent(blankLastRes, 201).staff;
  expect(blankLast.firstName).toBe("Elle");
  expect(blankLast.lastName).toBe("");
  expectJsonContent(await manager.get(`/api/staff/${Number(blankLast.id)}`), 200);
  const omittedEmail = `e2e.omitted.${uniqueSuffix()}@kestrel.test`;
  const omittedPayload: Record<string, unknown> = { ...valid, firstName: "DigiPark", email: omittedEmail };
  delete omittedPayload.lastName;
  const omittedLastRes = await manager.post("/api/staff", { data: omittedPayload });
  const omittedLast = expectJsonContent(omittedLastRes, 201).staff;
  expect(omittedLast.firstName).toBe("DigiPark");
  expect(omittedLast.lastName).toBe("");

  const otherLocation = locations.find((l) => Number(l.id) !== valid.primaryLocationId) ?? locations[1];
  const otherArea = areas.find((a) => Number(a.id) !== valid.areaId) ?? areas[1];
  const editRes = await manager.patch(`/api/staff/${createdId}`, {
    data: {
      preferredName: "Edited",
      phone: "0499 888 777",
      employmentType: "part-time",
      startDate: "2026-03-02",
      primaryLocationId: Number(otherLocation.id),
      areaId: Number(otherArea.id),
      hourlyRateCents: 3500,
      annualLeaveDays: 15,
      sickLeaveDays: 8,
    },
  });
  const edited = expectJsonContent(editRes, 200).staff;
  expect(edited.preferredName).toBe("Edited");
  expect(edited.phone).toBe("0499 888 777");
  expect(edited.employmentType).toBe("part-time");
  expect(edited.startDate).toBe("2026-03-02");
  expect(Number(edited.primaryLocationId)).toBe(Number(otherLocation.id));
  expect(Number(edited.areaId)).toBe(Number(otherArea.id));
  expect(Number(edited.hourlyRateCents)).toBe(3500);
  expect(Number(edited.annualLeaveDays)).toBe(15);
  expect(Number(edited.sickLeaveDays)).toBe(8);

  const badPatch = await manager.patch(`/api/staff/${createdId}`, {
    data: { preferredName: "ShouldNotApply", hourlyRateCents: -5 },
  });
  expectJsonError(badPatch, 400);
  const afterBadPatch = await staffList(manager);
  const unchanged = afterBadPatch.find((s) => Number(s.id) === createdId)!;
  expect(unchanged.preferredName, "failed PATCH must be all-or-nothing").toBe("Edited");
  expect(Number(unchanged.hourlyRateCents)).toBe(3500);

  expectJsonError(await manager.get("/api/staff/999999"), 404);
  expectJsonError(await manager.patch("/api/staff/999999", { data: { preferredName: "Ghost" } }), 404);
  const restore = await manager.patch(`/api/staff/${createdId}`, {
    data: { primaryLocationId: Number(valid.primaryLocationId) },
  });
  expectJsonContent(restore, 200);
  await deleteLocationQuietly(manager, tempLocation.id);
});

test("AC-4: deactivate/reactivate staff works and the last active manager cannot be deactivated", async () => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const all = await staffList(manager);
  const maya = all.find((s) => s.email === SEED_MANAGER_EMAIL)!;
  expect(maya).toBeTruthy();

  const lastManagerRes = await manager.patch(`/api/staff/${maya.id}`, { data: { active: false } });
  expectJsonError(lastManagerRes, 409);
  const afterLastManager = await staffList(manager);
  expect(afterLastManager.find((s) => s.email === SEED_MANAGER_EMAIL)!.active).toBe(true);
  expectJsonContent(await manager.get("/api/profile"), 200);

  const rianna = all.find((s) => s.email === "rianna@kestrel.test")!;
  const riannaId = Number(rianna.id);
  const employeeClient = await loginClient("rianna@kestrel.test", SEED_PASSWORD);
  try {
    const offRes = await manager.patch(`/api/staff/${riannaId}`, { data: { active: false } });
    expect(expectJsonContent(offRes, 200).staff.active).toBe(false);
    expectJsonError(await newClient().login("rianna@kestrel.test", SEED_PASSWORD), 401);
    expectJsonError(await employeeClient.get("/api/profile"), 401);
  } finally {
    const onRes = await manager.patch(`/api/staff/${riannaId}`, { data: { active: true } });
    expect(onRes.status).toBe(200);
  }
  expect(expectJsonContent(await manager.get(`/api/staff/${riannaId}`), 200).staff.active).toBe(true);
  const restored = await loginClient("rianna@kestrel.test", SEED_PASSWORD);
  expect(expectJsonContent(await restored.get("/api/profile"), 200).profile.email).toBe("rianna@kestrel.test");
});

test("AC-4: employee can edit own preferred name/phone and change password only with current password", async () => {
  const employee = await loginClient("sora@kestrel.test", SEED_PASSWORD);
  const original = expectJsonContent(await employee.get("/api/profile"), 200).profile;
  const originalPreferred = original.preferredName ?? "";
  const originalPhone = original.phone ?? "";

  let newPassword: string | null = null;
  try {
    const editRes = await employee.patch("/api/profile", {
      data: { preferredName: "Sora E2E", phone: "0411 222 333" },
    });
    const edited = expectJsonContent(editRes, 200).profile;
    expect(edited.preferredName).toBe("Sora E2E");
    expect(edited.phone).toBe("0411 222 333");
    const readBack = expectJsonContent(await employee.get("/api/profile"), 200).profile;
    expect(readBack.preferredName).toBe("Sora E2E");
    expect(readBack.phone).toBe("0411 222 333");
    expect(readBack.firstName).toBe("Sora");
    expect(readBack.lastName).toBe("Chen");
    expect(readBack).not.toHaveProperty("hourlyRateCents");

    const wrongCurrent = await employee.post("/api/profile/password", {
      data: { currentPassword: "not-the-password", newPassword: "newpass1234" },
    });
    expectJsonError(wrongCurrent, [400, 401, 403]);
    expectJsonContent(await newClient().login("sora@kestrel.test", SEED_PASSWORD), 200);

    const missingNew = await employee.post("/api/profile/password", {
      data: { currentPassword: SEED_PASSWORD, newPassword: "" },
    });
    expectJsonError(missingNew, 400);

    const changeRes = await employee.post("/api/profile/password", {
      data: { currentPassword: SEED_PASSWORD, newPassword: "newpass1234" },
    });
    expect(changeRes.status, changeRes.text).toBe(200);
    expect(changeRes.json()).toEqual({ ok: true });
    expect(
      changeRes.setCookies.some(
        (cookie) =>
          /^harbourline_session=;/.test(cookie) &&
          /max-age=0/i.test(cookie) &&
          /path=\//i.test(cookie),
      ),
      "password change must clear the harbourline_session cookie",
    ).toBe(true);
    newPassword = "newpass1234";
    expectJsonError(await newClient().login("sora@kestrel.test", SEED_PASSWORD), 401);
    expectJsonError(await employee.get("/api/profile"), 401);
    const withNew = await loginClient("sora@kestrel.test", newPassword);
    expect(expectJsonContent(await withNew.get("/api/profile"), 200).profile.email).toBe("sora@kestrel.test");

    const restorePass = await withNew.post("/api/profile/password", {
      data: { currentPassword: newPassword, newPassword: SEED_PASSWORD },
    });
    expect(restorePass.status, restorePass.text).toBe(200);
    expectJsonError(await withNew.get("/api/profile"), 401);
    newPassword = null;
  } finally {
    let cleanupClient: HttpClient | null = null;
    try {
      cleanupClient = await loginClient("sora@kestrel.test", newPassword ?? SEED_PASSWORD);
    } catch {
      cleanupClient = null;
    }
    if (cleanupClient) {
      if (newPassword) {
        const restorePass = await cleanupClient.post("/api/profile/password", {
          data: { currentPassword: newPassword, newPassword: SEED_PASSWORD },
        });
        expect(restorePass.status, "cleanup must restore password").toBeLessThan(300);
        cleanupClient = await loginClient("sora@kestrel.test", SEED_PASSWORD);
      }
      const restoreProfile = await cleanupClient.patch("/api/profile", {
        data: { preferredName: originalPreferred, phone: originalPhone },
      });
      expect(restoreProfile.status, "cleanup must restore profile").toBe(200);
    }
  }
});

test("AC-4: manager UI lists/search staff, creates and edits an employee with AUD rate conversion", async ({ page }) => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
  await page.goto("/staff");
  await expect(page.getByText("Owen Patel")).toBeVisible();
  await expect(page.getByText("Elizabeth Petrova")).toBeVisible();

  const search = page.getByLabel(/search staff/i);
  await search.fill("Owen");
  await expect(page.getByText("Owen Patel")).toBeVisible();
  await expect(page.getByText("Tessa Brooks")).not.toBeVisible();
  await search.fill("");

  await page.getByRole("button", { name: /add staff/i }).click();
  const suffix = uniqueSuffix();
  const email = `e2e.ui.${suffix}@kestrel.test`;
  await page.getByLabel(/^first name$/i).fill("E2E");
  await page.getByLabel(/^last name$/i).fill("UiTester");
  await page.getByLabel(/^preferred name$/i).fill("Ui");
  await page.getByLabel(/^email$/i).fill(email);
  await page.getByLabel(/^phone$/i).fill("0400 555 666");
  await page.getByLabel(/employment type/i).selectOption("casual");
  await page.getByLabel(/start date/i).fill("2026-01-15");
  await page.getByLabel(/primary location/i).selectOption({ label: "Digipark Sydney" });
  await page.getByLabel(/^area$/i).selectOption({ label: "Guest Experience" });
  await page.getByLabel(/hourly rate/i).fill("31.25");
  await page.getByLabel(/annual leave/i).fill("0");
  await page.getByLabel(/sick leave/i).fill("0");
  const roleField = page.getByLabel(/^role$/i);
  if (await roleField.count()) await roleField.selectOption("employee");
  await page.getByRole("button", { name: /^save$/i }).click();

  await expect(page.getByText(email)).toBeVisible({ timeout: 15_000 });
  await search.fill(email);
  const staffAfterCreate = expectJsonContent(await manager.get(`/api/staff?q=${encodeURIComponent(email)}`), 200)
    .staff as Array<Record<string, any>>;
  expect(staffAfterCreate).toHaveLength(1);
  expect(Number(staffAfterCreate[0].hourlyRateCents)).toBe(3125);
  expect(staffAfterCreate[0].primaryLocationId).toBeTruthy();

  const staffId = Number(staffAfterCreate[0].id);
  const row = page.locator("tr, li, article, [role='row']").filter({ hasText: email }).first();
  await row.getByRole("button", { name: /^edit$/i }).click();
  await page.getByLabel(/^preferred name$/i).fill("Ui Edited");
  await page.getByLabel(/^phone$/i).fill("0499 000 111");
  await page.getByRole("button", { name: /^save$/i }).click();
  await expect
    .poll(async () => {
      const res = await manager.get(`/api/staff/${staffId}`);
      return res.status === 200 ? expectJsonContent(res, 200).staff.preferredName : null;
    })
    .toBe("Ui Edited");
  const edited = expectJsonContent(await manager.get(`/api/staff/${staffId}`), 200).staff;
  expect(Number(edited.hourlyRateCents)).toBe(3125);
  expect(edited.preferredName).toBe("Ui Edited");
  expect(edited.phone).toBe("0499 000 111");
});

test("AC-4: manager deactivates/reactivates staff in UI and deactivated employee login is rejected", async ({ page }) => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const staff = expectJsonContent(await manager.get("/api/staff?q=liam@kestrel.test"), 200).staff as Array<
    Record<string, any>
  >;
  const liamId = Number(staff[0].id);
  let deactivated = false;
  try {
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await page.goto("/staff");
    await page.getByLabel(/search staff/i).fill("liam@kestrel.test");
    const row = page.locator("tr, li, article, [role='row']").filter({ hasText: /liam@kestrel/i }).first();
    page.once("dialog", (dialog) => void dialog.accept());
    await row.getByRole("button", { name: /deactivate/i }).click();
    const dialog = page.getByRole("dialog");
    if (await dialog.count()) {
      const confirm = dialog.getByRole("button", { name: /^(confirm|deactivate|yes)$/i });
      if (await confirm.count()) await confirm.first().click();
    }
    await expect
      .poll(async () => {
        const res = await manager.get(`/api/staff/${liamId}`);
        return res.status === 200 ? expectJsonContent(res, 200).staff.active : null;
      })
      .toBe(false);
    deactivated = true;

    await signOutViaUi(page);
    await page.goto("/login");
    await page.getByLabel(/email/i).fill("liam@kestrel.test");
    await page.getByLabel(/password/i).fill(SEED_PASSWORD);
    await page.getByRole("button", { name: /^(sign in|log in)$/i }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);

    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await page.goto("/staff");
    await page.getByLabel(/search staff/i).fill("liam@kestrel.test");
    const inactiveRow = page.locator("tr, li, article, [role='row']").filter({ hasText: /liam@kestrel/i }).first();
    await inactiveRow.getByRole("button", { name: /reactivate/i }).click();
    await expect
      .poll(async () => {
        const res = await manager.get(`/api/staff/${liamId}`);
        return res.status === 200 ? expectJsonContent(res, 200).staff.active : null;
      })
      .toBe(true);
    deactivated = false;
  } finally {
    if (deactivated) {
      const res = await manager.patch(`/api/staff/${liamId}`, { data: { active: true } });
      expect(res.status, "cleanup must reactivate Liam").toBe(200);
    }
  }
  expect(queryOne("SELECT active FROM users WHERE email = ?", "liam@kestrel.test")!.active).toBeTruthy();
});

test("AC-4: employee UI edits own profile and changes password (confirmation, all-session sign-out and redirect)", async ({ page }) => {
  const soraClient = await loginClient("sora@kestrel.test", SEED_PASSWORD);
  const original = expectJsonContent(await soraClient.get("/api/profile"), 200).profile;
  const originalPreferred = original.preferredName ?? "";
  const originalPhone = original.phone ?? "";
  try {
    await signIn(page, "sora@kestrel.test", SEED_PASSWORD);
    await page.goto("/profile");
    await page.getByLabel(/^preferred name$/i).fill("Sora UI");
    await page.getByLabel(/^phone$/i).fill("0422 333 444");
    await page.getByRole("button", { name: /save profile|^save$/i }).click();
    await expect
      .poll(async () => {
        const p = expectJsonContent(await soraClient.get("/api/profile"), 200).profile;
        return p.preferredName;
      })
      .toBe("Sora UI");
    await page.reload();
    await expect(page.getByLabel(/^preferred name$/i)).toHaveValue("Sora UI");
    await expect(page.getByLabel(/^phone$/i)).toHaveValue("0422 333 444");

    await page.getByLabel(/^current password$/i).fill("wrong-current-password");
    await page.getByLabel(/^new password$/i).fill("newpass1234");
    await page.getByRole("button", { name: /^change password$/i }).click();
    const confirm = page.getByRole("dialog", { name: /^change password$/i });
    await expect(confirm).toBeVisible();
    await confirm.getByRole("button", { name: /^confirm$/i }).click();
    await expect(page.getByRole("alert")).toContainText(/incorrect/i);
    await expect
      .poll(async () => (await newClient().login("sora@kestrel.test", "newpass1234")).status)
      .toBe(401);

    await page.getByLabel(/^current password$/i).fill(SEED_PASSWORD);
    await page.getByLabel(/^new password$/i).fill("newpass1234");
    await page.getByRole("button", { name: /^change password$/i }).click();
    await expect(confirm).toBeVisible();
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/profile/password") &&
          res.request().method() === "POST" &&
          res.status() === 200,
      ),
      confirm.getByRole("button", { name: /^confirm$/i }).click(),
    ]);
    await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
    const cookies = await page.context().cookies();
    expect(cookies.some((cookie) => cookie.name === "harbourline_session" && cookie.value !== "")).toBe(false);
    expect((await newClient().login("sora@kestrel.test", SEED_PASSWORD)).status).toBe(401);
    expect((await newClient().login("sora@kestrel.test", "newpass1234")).status).toBe(200);

    const newClientLogin = await loginClient("sora@kestrel.test", "newpass1234");
    const restorePass = await newClientLogin.post("/api/profile/password", {
      data: { currentPassword: "newpass1234", newPassword: SEED_PASSWORD },
    });
    expect(restorePass.status, restorePass.text).toBe(200);
    const restored = await loginClient("sora@kestrel.test", SEED_PASSWORD);
    expect(restored).toBeTruthy();
  } finally {
    // Restore password then profile through API regardless of UI outcome.
    const candidate = newClient();
    const candidateLogin = await candidate.login("sora@kestrel.test", "newpass1234");
    if (candidateLogin.status === 200) {
      await candidate.post("/api/profile/password", {
        data: { currentPassword: "newpass1234", newPassword: SEED_PASSWORD },
      });
    }
    const cleanup = await loginClient("sora@kestrel.test", SEED_PASSWORD);
    const restore = await cleanup.patch("/api/profile", {
      data: { preferredName: originalPreferred, phone: originalPhone },
    });
    expect(restore.status, "cleanup must restore Sora profile").toBe(200);
  }
});
