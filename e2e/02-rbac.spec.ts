/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import { loginClient } from "./support/http";
import {
  expectJsonContent,
  expectJsonError,
  expectNoInternalLeak,
} from "./support/assertions";
import { SEED_MANAGER_EMAIL, SEED_PASSWORD } from "./support/env";
import { signIn, expectRouteLoads } from "./support/ui";
import { queryOne } from "./support/db";

// AC-3: server-side RBAC on pages, APIs and mutations; own-record isolation;
// no cross-user or privilege-escalation changes.

async function managerStaff(manager: Awaited<ReturnType<typeof loginClient>>) {
  const res = await manager.get("/api/staff");
  const body = expectJsonContent(res, 200);
  return body.staff as Array<Record<string, any>>;
}

test("AC-3: employee is redirected/forbidden from manager pages /staff and /settings without data leaks", async ({ page }) => {
  await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
  for (const route of ["/staff", "/settings"]) {
    const response = await page.goto(route, { waitUntil: "domcontentloaded" });
    const pathname = new URL(page.url()).pathname;
    const forbiddenPage =
      pathname !== route || response?.status() === 403 || response?.status() === 401;
    expect(
      forbiddenPage,
      `employee must not be able to view ${route} (final URL ${page.url()}, status ${response?.status()})`,
    ).toBe(true);
    const text = await page.locator("body").innerText();
    expect(text, `employee ${route} response must not leak staff/settings data`).not.toMatch(
      /tessa@kestrel\.test|elizabeth@kestrel\.test|Add staff|Business name/i,
    );
  }
  // Allowed employee routes still load.
  for (const route of ["/home", "/schedule", "/calendar", "/timesheets", "/team", "/payroll", "/profile"]) {
    await expectRouteLoads(page, route);
  }
});

test("AC-3: manager-only APIs return 403 JSON to employees and change no data", async () => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const employee = await loginClient("owen@kestrel.test", SEED_PASSWORD);

  const baselineStaff = await managerStaff(manager);
  const owen = baselineStaff.find((s) => s.email === "owen@kestrel.test");
  const tessa = baselineStaff.find((s) => s.email === "tessa@kestrel.test");
  expect(owen, "seeded Owen").toBeTruthy();
  expect(tessa, "seeded Tessa").toBeTruthy();
  const profileRes = await manager.get("/api/profile");
  const profileBody = expectJsonContent(profileRes, 200);
  expect(profileBody.profile.email).toBe("maya@kestrel.test");
  const managerId = Number(profileBody.profile.id);
  const baselineSettings = expectJsonContent(await manager.get("/api/settings"), 200).settings;
  const baselineLocations = expectJsonContent(await manager.get("/api/locations"), 200).locations as Array<
    Record<string, any>
  >;
  const baselineAreas = expectJsonContent(await manager.get("/api/areas"), 200).areas as Array<
    Record<string, any>
  >;
  const seededLocationId = baselineLocations.find((l) => l.name === "Kestrel Pavilion")!.id;
  const seededAreaId = baselineAreas.find((a) => a.name === "Manager/Supervisor")!.id;

  const attempts: Array<[string, string, unknown?]> = [
    ["GET", "/api/staff"],
    ["GET", `/api/staff/${owen!.id}`],
    ["GET", "/api/settings"],
    ["POST", "/api/staff", {
      firstName: "Intruder",
      lastName: "Employee",
      email: "intruder@kestrel.test",
      employmentType: "casual",
      startDate: "2026-01-01",
      primaryLocationId: seededLocationId,
      areaId: seededAreaId,
      hourlyRateCents: 2000,
      annualLeaveDays: 0,
      sickLeaveDays: 0,
    }],
    ["PATCH", `/api/staff/${owen!.id}`, { preferredName: "Hacked" }],
    ["PATCH", `/api/staff/${managerId}`, { role: "employee" }],
    ["PATCH", "/api/settings", { businessName: "Hacked Business" }],
    ["POST", "/api/locations", { name: "Hacked Location" }],
    ["PATCH", `/api/locations/${seededLocationId}`, { name: "Hacked Location" }],
    ["DELETE", `/api/locations/${seededLocationId}`],
    ["POST", "/api/areas", { name: "Hacked Area", colour: "#123456" }],
    ["PATCH", `/api/areas/${seededAreaId}`, { colour: "#000000" }],
    ["DELETE", `/api/areas/${seededAreaId}`],
  ];
  for (const [method, path, data] of attempts) {
    const res = await employee.request(method, path, { data });
    expectJsonError(res, 403);
  }

  const afterSettings = expectJsonContent(await manager.get("/api/settings"), 200).settings;
  expect(afterSettings).toEqual(baselineSettings);
  const afterStaff = await managerStaff(manager);
  expect(afterStaff.length, "failed employee mutations must not add staff").toBe(baselineStaff.length);
  const afterOwen = afterStaff.find((s) => s.email === "owen@kestrel.test")!;
  expect(afterOwen.preferredName).toBe(owen!.preferredName);
  const afterManager = afterStaff.find((s) => s.email === SEED_MANAGER_EMAIL)!;
  expect(afterManager.role).toBe("manager");
  const afterLocations = expectJsonContent(await manager.get("/api/locations"), 200).locations;
  expect(afterLocations).toEqual(baselineLocations);
  const afterAreas = expectJsonContent(await manager.get("/api/areas"), 200).areas;
  expect(afterAreas).toEqual(baselineAreas);
  expect(queryOne("SELECT * FROM users WHERE email = ?", "intruder@kestrel.test")).toBeUndefined();
});

test("AC-3 / AC-4: employee can only read/edit own profile and cannot escalate role/pay or touch another employee", async () => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const employee = await loginClient("owen@kestrel.test", SEED_PASSWORD);
  const staffBefore = await managerStaff(manager);
  const owen = staffBefore.find((s) => s.email === "owen@kestrel.test")!;
  const tessa = staffBefore.find((s) => s.email === "tessa@kestrel.test")!;

  const ownRes = await employee.get("/api/profile");
  const own = expectJsonContent(ownRes, 200).profile;
  expect(own.email).toBe("owen@kestrel.test");
  expect(own.id).toBe(owen.id);
  expectNoInternalLeak(ownRes.text);
  expect(Object.keys(own)).not.toEqual(
    expect.arrayContaining(["password_hash", "passwordHash", "token_hash", "tokenHash"]),
  );

  const otherRead = await employee.get(`/api/profile?userId=${tessa.id}`);
  if (otherRead.status === 200) {
    const body = expectJsonContent(otherRead, 200);
    expect(body.profile.email).toBe("owen@kestrel.test");
    expect(otherRead.text).not.toContain("tessa@kestrel.test");
  } else {
    expectJsonError(otherRead, [400, 403]);
  }

  const escalation = await employee.patch("/api/profile", {
    data: {
      preferredName: "Escalated",
      phone: "0000",
      userId: tessa.id,
      id: tessa.id,
      firstName: "Hacked",
      lastName: "Hacked",
      email: "hacked@kestrel.test",
      role: "manager",
      hourlyRateCents: 99999,
      employmentType: "full-time",
      annualLeaveDays: 99,
      sickLeaveDays: 99,
      active: false,
    },
  });
  expectJsonError(escalation, [400, 403]);

  const queryEscalation = await employee.patch(`/api/profile?userId=${tessa.id}`, {
    data: { preferredName: "Query Hacked" },
  });
  expectJsonError(queryEscalation, [400, 403]);

  const crossStaff = await employee.patch(`/api/staff/${tessa.id}`, {
    data: { preferredName: "Hacked Tessa", hourlyRateCents: 1, role: "manager" },
  });
  expectJsonError(crossStaff, 403);

  const staffAfter = await managerStaff(manager);
  const owenAfter = staffAfter.find((s) => s.email === "owen@kestrel.test")!;
  const tessaAfter = staffAfter.find((s) => s.email === "tessa@kestrel.test")!;
  expect(owenAfter).toEqual(owen);
  expect(tessaAfter).toEqual(tessa);
  const ownAfterRes = await employee.get("/api/profile");
  const ownAfter = expectJsonContent(ownAfterRes, 200).profile;
  expect(ownAfter.role).toBe("employee");
  expect(ownAfter).not.toHaveProperty("hourlyRateCents");
  expect(ownAfterRes.text).not.toContain("hourlyRateCents");
});

test("AC-3: manager pages load for a manager session; employee page redirect keeps /home working", async ({ page }) => {
  await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
  for (const route of ["/home", "/schedule", "/calendar", "/timesheets", "/team", "/payroll", "/staff", "/settings", "/profile"]) {
    await expectRouteLoads(page, route);
  }
  await page.context().clearCookies();
  const unauth = await page.goto("/home", { waitUntil: "domcontentloaded" });
  expect(unauth?.status()).toBeLessThan(500);
  expect(new URL(page.url()).pathname).toBe("/login");
  const client = await loginClient("owen@kestrel.test", SEED_PASSWORD);
  const res = await client.get("/home");
  expect(res.status).toBe(200);
});
