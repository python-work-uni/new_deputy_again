/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import { loginClient, newClient, type HttpClient } from "./support/http";
import {
  expectJsonContent,
  expectJsonError,
  expectNoInternalLeak,
} from "./support/assertions";
import { SEED_MANAGER_EMAIL, SEED_PASSWORD } from "./support/env";
import { execSql, getUserByEmail, queryAll, queryOne } from "./support/db";

test.afterAll(() => {
  const rows = queryAll("SELECT id FROM users WHERE email LIKE 'partial.%@kestrel.test'");
  for (const row of rows) {
    const id = Number(row.id);
    execSql("DELETE FROM sessions WHERE user_id = ?", id);
    execSql("DELETE FROM employee_profiles WHERE user_id = ?", id);
    execSql("DELETE FROM users WHERE id = ?", id);
  }
});

// AC-33: server-side input validation, consistent JSON errors, no partial
// writes, parameterised SQL/injection safety, no hash/token/secret leakage.

const DEMO_PASSWORD = SEED_PASSWORD;

function uniqueSuffix(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function refs(manager: HttpClient) {
  const locations = expectJsonContent(await manager.get("/api/locations"), 200).locations as Array<
    Record<string, any>
  >;
  const areas = expectJsonContent(await manager.get("/api/areas"), 200).areas as Array<Record<string, any>>;
  return { locations, areas };
}

async function staffCount(manager: HttpClient): Promise<number> {
  const res = await manager.get("/api/staff");
  return (expectJsonContent(res, 200).staff as Array<unknown>).length;
}

test("AC-33: errors use one consistent { error } JSON shape for 400/401/403/404/409 with no leaks", async () => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const employee = await loginClient("owen@kestrel.test", SEED_PASSWORD);
  const anon = newClient();
  const { locations, areas } = await refs(manager);
  const locationId = Number(locations[0].id);
  const areaId = Number(areas[0].id);

  const cases: Array<{ label: string; res: Awaited<ReturnType<HttpClient["request"]>>; status: number | number[] }> = [
    {
      label: "400 missing login fields",
      res: await anon.post("/api/auth/login", { data: {} }),
      status: 400,
    },
    {
      label: "400 invalid staff email",
      res: await manager.post("/api/staff", {
        data: {
          firstName: "Bad",
          lastName: "Email",
          email: "not-an-email",
          employmentType: "casual",
          startDate: "2026-01-01",
          primaryLocationId: locationId,
          areaId,
          hourlyRateCents: 2000,
          annualLeaveDays: 0,
          sickLeaveDays: 0,
        },
      }),
      status: 400,
    },
    {
      label: "400 invalid settings timezone",
      res: await manager.patch("/api/settings", { data: { timezone: "Not/AZone" } }),
      status: 400,
    },
    {
      label: "400 invalid area colour",
      res: await manager.post("/api/areas", { data: { name: "Bad colour", colour: "blue" } }),
      status: 400,
    },
    {
      label: "400 missing new password",
      res: await employee.post("/api/profile/password", {
        data: { currentPassword: DEMO_PASSWORD, newPassword: "" },
      }),
      status: 400,
    },
    {
      label: "401 unauthenticated API",
      res: await anon.get("/api/profile"),
      status: 401,
    },
    {
      label: "401 wrong login password",
      res: await anon.login(SEED_MANAGER_EMAIL, "wrong-password"),
      status: 401,
    },
    {
      label: "403 employee manager API",
      res: await employee.get("/api/staff"),
      status: 403,
    },
    {
      label: "403 employee settings mutation",
      res: await employee.patch("/api/settings", { data: { businessName: "Nope" } }),
      status: 403,
    },
    {
      label: "404 unknown staff",
      res: await manager.get("/api/staff/999999"),
      status: 404,
    },
    {
      label: "404 unknown location",
      res: await manager.delete("/api/locations/999999"),
      status: 404,
    },
    {
      label: "404 unknown area",
      res: await manager.delete("/api/areas/999999"),
      status: 404,
    },
    {
      label: "409 duplicate staff email",
      res: await manager.post("/api/staff", {
        data: {
          firstName: "Dup",
          lastName: "Person",
          email: SEED_MANAGER_EMAIL.toUpperCase(),
          employmentType: "casual",
          startDate: "2026-01-01",
          primaryLocationId: locationId,
          areaId,
          hourlyRateCents: 2000,
          annualLeaveDays: 0,
          sickLeaveDays: 0,
        },
      }),
      status: 409,
    },
    {
      label: "409 delete in-use location",
      res: await manager.delete(`/api/locations/${locationId}`),
      status: 409,
    },
    {
      label: "409 delete in-use area",
      res: await manager.delete(`/api/areas/${areaId}`),
      status: 409,
    },
  ];

  for (const item of cases) {
    const message = expectJsonError(item.res, item.status);
    expect(message.length, `${item.label} error message`).toBeGreaterThan(0);
    const body = item.res.json();
    for (const key of Object.keys(body)) {
      expect(["error", "fields", "details"], `${item.label} unexpected error key ${key}`).toContain(key);
    }
    expect(typeof body.error, `${item.label} error must be a string`).toBe("string");
  }
});

test("AC-33: invalid payloads cause no partial writes across staff, profile, settings and areas", async () => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const employee = await loginClient("owen@kestrel.test", SEED_PASSWORD);
  const { locations, areas } = await refs(manager);
  const locationId = Number(locations[0].id);
  const areaId = Number(areas[0].id);
  const countBefore = await staffCount(manager);
  const usersBefore = queryAll("SELECT id FROM users").length;
  const profilesBefore = queryAll("SELECT user_id FROM employee_profiles").length;

  const suffix = uniqueSuffix();
  const badEmails = [`partial.${suffix}.a@kestrel.test`, `partial.${suffix}.b@kestrel.test`];
  const invalidCreates: Array<Record<string, unknown>> = [
    {
      firstName: "Partial",
      lastName: "A",
      email: badEmails[0],
      employmentType: "casual",
      startDate: "2026-01-01",
      primaryLocationId: locationId,
      areaId: 999999,
      hourlyRateCents: 2000,
      annualLeaveDays: 0,
      sickLeaveDays: 0,
    },
    {
      firstName: "Partial",
      lastName: "B",
      email: badEmails[1],
      employmentType: "casual",
      startDate: "2026-01-01",
      primaryLocationId: locationId,
      areaId,
      hourlyRateCents: 2000,
      annualLeaveDays: -5,
      sickLeaveDays: 0,
    },
  ];
  for (const data of invalidCreates) {
    expectJsonError(await manager.post("/api/staff", { data }), 400);
  }
  expect(await staffCount(manager)).toBe(countBefore);
  expect(queryAll("SELECT id FROM users").length).toBe(usersBefore);
  expect(queryAll("SELECT user_id FROM employee_profiles").length).toBe(profilesBefore);
  for (const email of badEmails) {
    expect(queryOne("SELECT id FROM users WHERE lower(email) = ?", email)).toBeUndefined();
  }

  // Create one valid temp staff, then make a PATCH that is valid in one field and invalid in another.
  const validEmail = `partial.${suffix}.valid@kestrel.test`;
  const created = expectJsonContent(
    await manager.post("/api/staff", {
      data: {
        firstName: "Partial",
        lastName: "Valid",
        email: validEmail,
        employmentType: "casual",
        startDate: "2026-01-01",
        primaryLocationId: locationId,
        areaId,
        hourlyRateCents: 2000,
        annualLeaveDays: 0,
        sickLeaveDays: 0,
      },
    }),
    201,
  ).staff;
  const beforeBadPatch = expectJsonContent(await manager.get(`/api/staff/${created.id}`), 200).staff;
  const badPatch = await manager.patch(`/api/staff/${created.id}`, {
    data: { preferredName: "Partial Update", hourlyRateCents: -1 },
  });
  expectJsonError(badPatch, 400);
  const afterBadPatch = expectJsonContent(await manager.get(`/api/staff/${created.id}`), 200).staff;
  expect(afterBadPatch).toEqual(beforeBadPatch);
  expect(Number(afterBadPatch.hourlyRateCents)).toBe(2000);

  const settingsBefore = expectJsonContent(await manager.get("/api/settings"), 200).settings;
  expectJsonError(
    await manager.patch("/api/settings", {
      data: { businessName: "Partial Business", timezone: "Not/AZone" },
    }),
    400,
  );
  expect(expectJsonContent(await manager.get("/api/settings"), 200).settings).toEqual(settingsBefore);

  const owenBefore = (expectJsonContent(await manager.get("/api/staff?q=owen@kestrel.test"), 200).staff as Array<
    Record<string, any>
  >)[0];
  const badProfile = await employee.patch("/api/profile", {
    data: { preferredName: "Partial Owen", phone: "0400 000 000", role: "manager" },
  });
  expectJsonError(badProfile, [400, 403]);
  const owenAfter = (expectJsonContent(await manager.get("/api/staff?q=owen@kestrel.test"), 200).staff as Array<
    Record<string, any>
  >)[0];
  expect(owenAfter).toEqual(owenBefore);

  const areaName = `Partial Area ${suffix}`;
  expectJsonError(await manager.post("/api/areas", { data: { name: areaName, colour: "#12" } }), 400);
  const areasAfter = expectJsonContent(await manager.get("/api/areas"), 200).areas as Array<
    Record<string, any>
  >;
  expect(areasAfter.some((a) => a.name === areaName)).toBe(false);
});

test("AC-33: SQL injection payloads in login, search, IDs and text fields are treated literally and do not corrupt data", async () => {
  const injectionClient = newClient();
  for (const [email, password] of [
    ["maya@kestrel.test' OR '1'='1", DEMO_PASSWORD],
    ["' OR 1=1 --", DEMO_PASSWORD],
    ["maya@kestrel.test", "' OR '1'='1"],
  ]) {
    const res = await injectionClient.login(email, password);
    expectJsonError(res, 401);
  }

  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const injection = "' OR 1=1 --";
  const searchRes = await manager.get(`/api/staff?q=${encodeURIComponent(injection)}`);
  const searchRows = expectJsonContent(searchRes, 200).staff as Array<Record<string, any>>;
  expect(searchRows, "SQL injection search must not list all staff").toHaveLength(0);

  const forgedId = await manager.get(`/api/staff/${encodeURIComponent("1 OR 1=1")}`);
  expectJsonError(forgedId, [400, 404]);

  const employee = await loginClient("sora@kestrel.test", SEED_PASSWORD);
  const originalProfile = expectJsonContent(await employee.get("/api/profile"), 200).profile;
  const injectionName = "O'Brien'; DROP TABLE users; --";
  let areaId: number | null = null;
  try {
    const profileRes = await employee.patch("/api/profile", { data: { preferredName: injectionName } });
    if (profileRes.status === 200) {
      const edited = expectJsonContent(profileRes, 200).profile;
      expect(edited.preferredName).toBe(injectionName);
      expect(expectJsonContent(await employee.get("/api/profile"), 200).profile.preferredName).toBe(injectionName);
    } else {
      expectJsonError(profileRes, 400);
      const unchangedProfile = expectJsonContent(await employee.get("/api/profile"), 200).profile;
      expect(unchangedProfile.preferredName ?? null).toBe(originalProfile.preferredName ?? null);
    }
    expect(queryOne("SELECT COUNT(*) AS count FROM users")!.count).toBeGreaterThanOrEqual(9);

    const suffix = uniqueSuffix();
    const areaName = `Area ${injection} ${suffix}`;
    const areaRes = await manager.post("/api/areas", {
      data: { name: areaName, colour: "#0a0b0c" },
    });
    if (areaRes.status === 201) {
      const area = expectJsonContent(areaRes, 201).area;
      areaId = Number(area.id);
      expect(area.name).toBe(areaName);
      const areas = expectJsonContent(await manager.get("/api/areas"), 200).areas as Array<Record<string, any>>;
      expect(areas.some((a) => a.name === areaName)).toBe(true);
    } else {
      expectJsonError(areaRes, 400);
      const areas = expectJsonContent(await manager.get("/api/areas"), 200).areas as Array<Record<string, any>>;
      expect(areas.some((a) => a.name === areaName)).toBe(false);
    }
    expect(queryOne("SELECT COUNT(*) AS count FROM areas")!.count).toBeGreaterThanOrEqual(4);
  } finally {
    if (areaId !== null) {
      const del = await manager.delete(`/api/areas/${areaId}`);
      expect([200, 204]).toContain(del.status);
    }
    const restore = await employee.patch("/api/profile", {
      data: { preferredName: originalProfile.preferredName ?? "" },
    });
    expect(restore.status, "cleanup must restore Sora preferred name").toBe(200);
  }

  // Auth and DB remain usable after the injection attempts.
  const loginAfter = await loginClient(SEED_MANAGER_EMAIL, DEMO_PASSWORD);
  expect(loginAfter).toBeTruthy();
  expect(expectJsonContent(await manager.get("/api/profile"), 200).profile.email).toBe(SEED_MANAGER_EMAIL);
});

test("AC-33: responses never expose password hashes, session tokens or plaintext passwords", async () => {
  const before = newClient();
  const loginRes = await before.login(SEED_MANAGER_EMAIL, DEMO_PASSWORD);
  expectJsonContent(loginRes, 200);
  const token = before.cookie("harbourline_session")!;
  expectNoInternalLeak(loginRes.text, [token]);

  const managerHash = String(getUserByEmail(SEED_MANAGER_EMAIL)!.password_hash ?? "");
  const owenHash = String(getUserByEmail("owen@kestrel.test")!.password_hash ?? "");
  const secrets = [token, managerHash, owenHash];

  const manager = before;
  const responses = [
    await manager.get("/api/staff"),
    await manager.get("/api/staff?q=owen"),
    await manager.get(`/api/staff/${expectJsonContent(await manager.get("/api/staff?q=owen"), 200).staff[0].id}`),
    await manager.get("/api/profile"),
    await manager.get("/api/settings"),
    await manager.get("/api/locations"),
    await manager.get("/api/areas"),
  ];
  for (const res of responses) {
    expectNoInternalLeak(res.text, secrets);
    expect(res.text).not.toMatch(/"(?:password|password_hash|passwordHash|salt|token_hash|tokenHash|session_token)"/i);
  }

  const managerProfile = expectJsonContent(responses[3], 200).profile;
  const employee = await loginClient("owen@kestrel.test", DEMO_PASSWORD);
  const employeeProfile = expectJsonContent(await employee.get("/api/profile"), 200).profile;
  const staffItem = expectJsonContent(responses[0], 200).staff[0];
  for (const object of [managerProfile, employeeProfile, staffItem]) {
    const keys = Object.keys(object);
    expect(keys).not.toContain("password");
    expect(keys).not.toContain("password_hash");
    expect(keys).not.toContain("passwordHash");
    expect(keys).not.toContain("token_hash");
    expect(keys).not.toContain("tokenHash");
    expect(keys).not.toContain("salt");
  }
});
