/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import { newClient, loginClient } from "./support/http";
import {
  expectJsonContent,
  expectJsonError,
  expectNoInternalLeak,
  expectRedirectToLogin,
} from "./support/assertions";
import {
  ALL_SEED_EMAILS,
  SEED_AREAS,
  SEED_EMPLOYEES,
  SEED_LOCATIONS,
  SEED_MANAGER_EMAIL,
  SEED_PASSWORD,
} from "./support/env";
import {
  execSql,
  findColumn,
  getSessions,
  getUserByEmail,
  queryAll,
  queryOne,
} from "./support/db";

// AC-1 (single seeded business, no signup/tenants, demo credentials) and
// AC-2 (redirects, cookie flags, hashed server sessions, logout revocation,
// generic auth errors, deactivated users).

function sessionRowsToText(): string {
  return JSON.stringify(getSessions());
}

test("AC-1: no public signup, tenant creation or organisation switcher routes/APIs exist", async () => {
  const client = newClient();
  const paths = [
    "/signup",
    "/register",
    "/tenants",
    "/tenants/new",
    "/organisations",
    "/organizations",
    "/org/switch",
    "/api/signup",
    "/api/register",
    "/api/tenants",
    "/api/organizations",
    "/api/organisations",
  ];
  for (const path of paths) {
    const isApi = path.startsWith("/api/");
    const getRes = await client.get(path);
    if (isApi) {
      expect(
        [404, 401].includes(getRes.status),
        `GET ${path} must not be a working public API (got ${getRes.status})`,
      ).toBe(true);
      expect(getRes.location ?? "").not.toMatch(/signup|tenant|org/i);
    } else {
      if (getRes.status === 404) {
        // not implemented
      } else {
        expect(
          [301, 302, 303, 307, 308].includes(getRes.status),
          `GET ${path} must 404 or redirect to /login (got ${getRes.status})`,
        ).toBe(true);
        expect(getRes.location ?? "").toMatch(/\/login(?:\?.*)?$/);
      }
    }
    const postRes = await client.post(path, { data: { name: "Acme", email: "owner@example.test" } });
    if (isApi) {
      expect(
        [404, 401, 405].includes(postRes.status),
        `POST ${path} must not create a tenant/signup (got ${postRes.status})`,
      ).toBe(true);
    } else {
      if (postRes.status === 404) {
        // not implemented
      } else {
        expect(
          [301, 302, 303, 307, 308, 405].includes(postRes.status),
          `POST ${path} must not create a tenant/signup (got ${postRes.status})`,
        ).toBe(true);
        if ([301, 302, 303, 307, 308].includes(postRes.status)) {
          expect(postRes.location ?? "").toMatch(/\/login(?:\?.*)?$/);
        }
      }
    }
    expect(postRes.text.toLowerCase()).not.toContain("account created");
    expect(postRes.setCookies.some((c) => c.startsWith("harbourline_session="))).toBe(false);
  }
});

test("AC-1: all documented demo credentials log in with the documented roles", async () => {
  for (const email of ALL_SEED_EMAILS) {
    const client = newClient();
    const res = await client.login(email, SEED_PASSWORD);
    const body = expectJsonContent(res, 200);
    expect(body.user, `login ${email} must return { user }`).toBeTruthy();
    expect(String(body.user.email).toLowerCase()).toBe(email);
    expect(body.user.role).toBe(email === SEED_MANAGER_EMAIL ? "manager" : "employee");
    expectNoInternalLeak(res.text);
  }
});

test("AC-1: production server boot keeps the exact seeded business, staff, locations and areas (no duplicate seed)", async () => {
  const client = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);

  const settingsRes = await client.get("/api/settings");
  const settingsBody = expectJsonContent(settingsRes, 200);
  const settings = settingsBody.settings ?? settingsBody;
  expect(settings.businessName).toBe("Kestrel Pavilion");
  expect(settings.timezone).toBe("Australia/Sydney");
  expect(settings.currency).toBe("AUD");
  expect(String(settings.weekStart).toLowerCase()).toBe("monday");

  const locationsRes = await client.get("/api/locations");
  const locationsBody = expectJsonContent(locationsRes, 200);
  const locationNames = (locationsBody.locations as Array<{ name: string }>).map((l) => l.name).sort();
  expect(locationNames).toEqual([...SEED_LOCATIONS].sort());

  const areasRes = await client.get("/api/areas");
  const areasBody = expectJsonContent(areasRes, 200);
  const areas = areasBody.areas as Array<{ name: string; colour: string }>;
  expect(areas).toHaveLength(6);
  for (const seeded of SEED_AREAS) {
    const area = areas.find((a) => a.name === seeded.name);
    expect(area, `seeded area ${seeded.name}`).toBeTruthy();
    expect(String(area!.colour).toLowerCase()).toBe(seeded.colour);
  }

  const staffRes = await client.get("/api/staff");
  const staffBody = expectJsonContent(staffRes, 200);
  const staff = staffBody.staff as Array<Record<string, any>>;
  expect(staff, "seed must contain exactly 1 manager + 8 employees").toHaveLength(9);
  expectNoInternalLeak(staffRes.text);
  for (const seeded of SEED_EMPLOYEES) {
    const row = staff.find((s) => String(s.email).toLowerCase() === seeded.email);
    expect(row, `seeded employee ${seeded.email} in /api/staff`).toBeTruthy();
    expect(row!.role).toBe("employee");
    expect(row!.active).toBe(true);
    expect(row!.firstName).toBe(seeded.firstName);
    expect(row!.lastName).toBe(seeded.lastName);
    expect(row!.employmentType).toBe(seeded.employmentType);
    expect(row!.areaId).toBeTruthy();
    expect(Number(row!.hourlyRateCents)).toBe(seeded.hourlyRateCents);
    expect(Number(row!.annualLeaveDays)).toBe(seeded.annualLeaveDays);
    expect(Number(row!.sickLeaveDays)).toBe(seeded.sickLeaveDays);
  }
  const managerRow = staff.find((s) => String(s.email).toLowerCase() === SEED_MANAGER_EMAIL);
  expect(managerRow, "seeded manager in /api/staff").toBeTruthy();
  expect(managerRow!.role).toBe("manager");
  expect(managerRow!.firstName).toBe("Maya");
  expect(managerRow!.lastName).toBe("Lin");
  expect(Number(managerRow!.hourlyRateCents)).toBe(4500);

  // Direct DB check catches a startup auto-seed that duplicates an existing seed.
  expect(queryAll("SELECT * FROM business")).toHaveLength(1);
  expect(queryAll("SELECT * FROM users")).toHaveLength(9);
});

test("AC-2: unauthenticated pages redirect to /login and protected APIs return 401 JSON", async () => {
  const client = newClient();
  const pages = [
    "/",
    "/home",
    "/schedule",
    "/calendar",
    "/timesheets",
    "/team",
    "/payroll",
    "/pay-categories",
    "/staff",
    "/profile",
    "/settings",
  ];
  for (const pagePath of pages) {
    const res = await client.get(pagePath);
    expect(
      [301, 302, 303, 307, 308],
      `GET ${pagePath} must redirect unauthenticated visitors to /login (got ${res.status})`,
    ).toContain(res.status);
    if (pagePath === "/") {
      expect(res.location ?? "").toMatch(/\/login(?:\?.*)?$/);
    } else {
      expectRedirectToLogin(res);
    }
  }
  const loginPage = await client.get("/login");
  expect(loginPage.status).toBe(200);

  const apiEndpoints: Array<[string, string, unknown?]> = [
    ["GET", "/api/profile"],
    ["GET", "/api/staff"],
    ["GET", "/api/staff/1"],
    ["GET", "/api/settings"],
    ["GET", "/api/locations"],
    ["GET", "/api/areas"],
    ["GET", "/api/pay-categories"],
    ["POST", "/api/pay-categories", { name: "No Auth", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 }],
    ["POST", "/api/staff", { firstName: "No", lastName: "Auth", email: "noauth@example.test" }],
    ["PATCH", "/api/staff/1", { preferredName: "No" }],
    ["POST", "/api/locations", { name: "No Auth Location" }],
    ["POST", "/api/areas", { name: "No Auth Area", colour: "#123456" }],
    ["PATCH", "/api/settings", { businessName: "No Auth" }],
    ["POST", "/api/profile/password", { currentPassword: "x", newPassword: "y" }],
  ];
  for (const [method, path, data] of apiEndpoints) {
    const res = await client.request(method, path, { data });
    expectJsonError(res, 401);
  }
});

test("AC-2: login creates an HttpOnly SameSite=Lax Secure session cookie and stores only a hashed session token", async () => {
  const beforeIds = new Set(getSessions().map((s) => Number(s.id)));
  const client = newClient();
  const res = await client.login(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const body = expectJsonContent(res, 200);
  expect(body.user.email).toBe(SEED_MANAGER_EMAIL);
  expect(body.user.role).toBe("manager");
  expectNoInternalLeak(res.text);

  const setCookie = res.setCookies.find((c) => c.startsWith("harbourline_session="));
  expect(setCookie, "login must set harbourline_session cookie").toBeTruthy();
  expect(setCookie!).toMatch(/HttpOnly/i);
  expect(setCookie!).toMatch(/SameSite=Lax/i);
  expect(setCookie!).toMatch(/Path=\//i);
  expect(setCookie!).toMatch(/Secure/i);
  expect(setCookie!).toMatch(/Max-Age=\d+|Expires=/i);

  const token = client.cookie("harbourline_session");
  expect(token, "cookie jar must capture session token").toBeTruthy();
  expect(token!.length).toBeGreaterThan(16);
  expect(res.text).not.toContain(token!);

  const user = getUserByEmail(SEED_MANAGER_EMAIL);
  expect(user, "manager user row").toBeTruthy();
  const hash = String(user!.password_hash ?? "");
  expect(hash.length).toBeGreaterThan(20);
  expect(res.text).not.toContain(hash);

  const sessionsText = sessionRowsToText();
  expect(sessionsText).not.toContain(token!);
  const newSessions = getSessions().filter((s) => !beforeIds.has(Number(s.id)));
  expect(newSessions.length, "login must create a server-side session row").toBeGreaterThanOrEqual(1);
  const tokenHashCol = findColumn("sessions", /token_?hash/i);
  expect(tokenHashCol, "sessions table must store a hashed token column").toBeTruthy();
  const newSession = newSessions[newSessions.length - 1];
  const storedHash = String(newSession[tokenHashCol!] ?? "");
  expect(storedHash.length).toBeGreaterThanOrEqual(32);
  expect(storedHash).not.toBe(token);
  expect(Number(newSession.user_id)).toBe(Number(user!.id));
  const expiresCol = findColumn("sessions", /expir/i);
  expect(expiresCol, "sessions table must have an expiry column").toBeTruthy();
  expect(newSession[expiresCol!], "session expiry must be set").toBeTruthy();
});

test("AC-2: signed-in users are redirected away from /login and / redirects to /home", async () => {
  const client = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const loginRes = await client.get("/login");
  expect([301, 302, 303, 307, 308]).toContain(loginRes.status);
  expect(loginRes.location ?? "").toMatch(/\/home(?:\?.*)?$/);
  const rootRes = await client.get("/");
  expect([301, 302, 303, 307, 308]).toContain(rootRes.status);
  expect(rootRes.location ?? "").toMatch(/\/home(?:\?.*)?$/);
});

test("AC-2: invalid credentials return the same generic error for unknown email and wrong password (API + UI)", async ({ page }) => {
  const unknown = newClient();
  const unknownRes = await unknown.login("nobody@kestrel.test", SEED_PASSWORD);
  const unknownError = expectJsonError(unknownRes, 401);
  expect(unknownRes.text.toLowerCase()).not.toContain("nobody@kestrel.test");

  const wrong = newClient();
  const wrongRes = await wrong.login(SEED_MANAGER_EMAIL, "definitely-wrong-password");
  const wrongError = expectJsonError(wrongRes, 401);
  expect(unknownRes.status).toBe(wrongRes.status);
  expect(unknownError).toBe(wrongError);
  expect(unknownError).not.toMatch(/not found|no such|unknown email|no account|does not exist|user not/i);
  expect(unknownRes.setCookies.some((c) => c.startsWith("harbourline_session="))).toBe(false);

  const missing = newClient();
  const missingRes = await missing.post("/api/auth/login", { data: {} });
  expectJsonError(missingRes, 400);

  await page.goto("/login");
  await page.getByLabel(/email/i).fill("nobody@kestrel.test");
  await page.getByLabel(/password/i).fill(SEED_PASSWORD);
  await page.getByRole("button", { name: /^(sign in|log in)$/i }).click();
  const alert1 = page.getByRole("alert");
  await expect(alert1).toBeVisible();
  const msg1 = (await alert1.innerText()).trim();
  expect(msg1).not.toMatch(/not found|no such|unknown email|no account|does not exist|user not/i);

  await page.getByLabel(/email/i).fill(SEED_MANAGER_EMAIL);
  await page.getByLabel(/password/i).fill("definitely-wrong-password");
  await page.getByRole("button", { name: /^(sign in|log in)$/i }).click();
  await expect(alert1).toBeVisible();
  const msg2 = (await alert1.innerText()).trim();
  expect(msg2).toBe(msg1);
  await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
  const cookies = await page.context().cookies();
  expect(cookies.some((c) => c.name === "harbourline_session")).toBe(false);
});

test("AC-2: logout revokes the server-side session, clears the cookie and rejects the old cookie", async () => {
  const beforeIds = new Set(getSessions().map((s) => Number(s.id)));
  const client = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const oldCookieHeader = client.cookieHeader();
  const newSessions = getSessions().filter((s) => !beforeIds.has(Number(s.id)));
  expect(newSessions.length).toBeGreaterThanOrEqual(1);
  const sessionRow = newSessions[newSessions.length - 1];

  const logoutRes = await client.post("/api/auth/logout");
  expect([200, 204]).toContain(logoutRes.status);
  const cleared = logoutRes.setCookies.find((c) => c.startsWith("harbourline_session="));
  expect(cleared, "logout must clear the session cookie").toBeTruthy();
  expect(cleared!).toMatch(/Max-Age=0|Expires=/i);
  expect(client.cookie("harbourline_session")).toBeUndefined();

  const remaining = queryOne("SELECT * FROM sessions WHERE id = ?", sessionRow.id);
  if (remaining) {
    const revokedCol = findColumn("sessions", /revok/i);
    expect(revokedCol, "sessions table must have a revocation column").toBeTruthy();
    const revokedValue = remaining[revokedCol!];
    expect(
      revokedValue !== null && revokedValue !== undefined && revokedValue !== 0 && revokedValue !== false && revokedValue !== "",
      "logout must revoke the session server-side",
    ).toBe(true);
  }

  const replay = newClient();
  const profileRes = await replay.get("/api/profile", { cookie: oldCookieHeader });
  expectJsonError(profileRes, 401);
  const pageRes = await replay.get("/home", { cookie: oldCookieHeader });
  expectRedirectToLogin(pageRes);
});

test("AC-2 / P1-T3: expired sessions are rejected server-side", async () => {
  const beforeIds = new Set(getSessions().map((s) => Number(s.id)));
  const client = await loginClient("nadia@kestrel.test", SEED_PASSWORD);
  const newSessions = getSessions().filter((s) => !beforeIds.has(Number(s.id)));
  expect(newSessions.length).toBeGreaterThanOrEqual(1);
  const row = newSessions[newSessions.length - 1];
  const expiresCol = findColumn("sessions", /expir/i);
  expect(expiresCol, "sessions table must have an expiry column").toBeTruthy();
  const currentValue = row[expiresCol!];
  const pastValue =
    typeof currentValue === "number" ? 1 : /^\d+$/.test(String(currentValue)) ? "1" : "1970-01-01T00:00:00.000Z";
  execSql(`UPDATE sessions SET "${expiresCol}" = ? WHERE id = ?`, pastValue, row.id);

  const profileRes = await client.get("/api/profile");
  expectJsonError(profileRes, 401);
  const pageRes = await client.get("/home");
  expectRedirectToLogin(pageRes);
});

test("AC-4 / AC-2: manager deactivation blocks login and existing sessions; reactivation restores login", async () => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const staffRes = await manager.get("/api/staff?q=liam@kestrel.test");
  const staffBody = expectJsonContent(staffRes, 200);
  const liam = (staffBody.staff as Array<Record<string, any>>).find(
    (s) => String(s.email).toLowerCase() === "liam@kestrel.test",
  );
  expect(liam, "seeded Liam account must exist").toBeTruthy();
  const liamId = Number(liam!.id);
  const employee = await loginClient("liam@kestrel.test", SEED_PASSWORD);

  let deactivated = false;
  try {
    const deactivateRes = await manager.patch(`/api/staff/${liamId}`, { data: { active: false } });
    const deactivateBody = expectJsonContent(deactivateRes, 200);
    expect(deactivateBody.staff.active).toBe(false);
    deactivated = true;

    const relogin = newClient();
    const loginRes = await relogin.login("liam@kestrel.test", SEED_PASSWORD);
    expectJsonError(loginRes, 401);

    const existingApi = await employee.get("/api/profile");
    expectJsonError(existingApi, 401);
    const existingPage = await employee.get("/home");
    expectRedirectToLogin(existingPage);
  } finally {
    if (deactivated) {
      const reactivateRes = await manager.patch(`/api/staff/${liamId}`, { data: { active: true } });
      expect(reactivateRes.status, "cleanup must reactivate Liam").toBe(200);
    }
  }
  const restored = await loginClient("liam@kestrel.test", SEED_PASSWORD);
  const profileRes = await restored.get("/api/profile");
  const profileBody = expectJsonContent(profileRes, 200);
  expect(profileBody.profile.email).toBe("liam@kestrel.test");
});
