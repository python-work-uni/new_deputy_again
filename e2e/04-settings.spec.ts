/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import { loginClient, type HttpClient } from "./support/http";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_MANAGER_EMAIL, SEED_PASSWORD } from "./support/env";
import { signIn } from "./support/ui";
import { queryOne } from "./support/db";

// AC-5: business settings (name, timezone, currency, week start), location and
// area CRUD with validation and safe in-use deletion rules, persistence.

async function getSettings(manager: HttpClient): Promise<Record<string, any>> {
  return expectJsonContent(await manager.get("/api/settings"), 200).settings;
}

async function getLocations(manager: HttpClient): Promise<Array<Record<string, any>>> {
  return expectJsonContent(await manager.get("/api/locations"), 200).locations;
}

async function getAreas(manager: HttpClient): Promise<Array<Record<string, any>>> {
  return expectJsonContent(await manager.get("/api/areas"), 200).areas;
}

function settingsTab(page: import("@playwright/test").Page, name: string) {
  const re = new RegExp(`^${name}$`, "i");
  return page
    .getByRole("tab", { name: re })
    .or(page.getByRole("link", { name: re }))
    .or(page.getByRole("button", { name: re }))
    .first();
}

test("AC-5: manager can view/edit business settings; invalid values are rejected with no partial change", async () => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const baseline = await getSettings(manager);
  expect(baseline.businessName).toBe("Kestrel Pavilion");
  expect(baseline.timezone).toBe("Australia/Sydney");
  expect(baseline.currency).toBe("AUD");
  expect(String(baseline.weekStart).toLowerCase()).toBe("monday");

  try {
    const updateRes = await manager.patch("/api/settings", {
      data: {
        businessName: "Kestrel Pavilion E2E",
        timezone: "Australia/Brisbane",
        currency: "NZD",
        weekStart: "sunday",
      },
    });
    const updated = expectJsonContent(updateRes, 200).settings;
    expect(updated.businessName).toBe("Kestrel Pavilion E2E");
    expect(updated.timezone).toBe("Australia/Brisbane");
    expect(updated.currency).toBe("NZD");
    expect(String(updated.weekStart).toLowerCase()).toBe("sunday");
    expect(await getSettings(manager)).toEqual(updated);

    const invalidCases: Array<Record<string, unknown>> = [
      { businessName: "" },
      { businessName: "   " },
      { timezone: "Not/AZone" },
      { currency: "AU" },
      { currency: "AUDD" },
      { weekStart: "funday" },
    ];
    for (const data of invalidCases) {
      const res = await manager.patch("/api/settings", { data });
      expectJsonError(res, 400);
    }

    const partialRes = await manager.patch("/api/settings", {
      data: { businessName: "Should Not Persist", timezone: "Not/AZone" },
    });
    expectJsonError(partialRes, 400);
    const afterInvalid = await getSettings(manager);
    expect(afterInvalid.businessName, "invalid PATCH must not partially update").toBe("Kestrel Pavilion E2E");
    expect(afterInvalid.timezone).toBe("Australia/Brisbane");
  } finally {
    const restore = await manager.patch("/api/settings", {
      data: {
        businessName: baseline.businessName,
        timezone: baseline.timezone,
        currency: baseline.currency,
        weekStart: String(baseline.weekStart).toLowerCase(),
      },
    });
    expect(restore.status, "cleanup must restore business settings").toBe(200);
  }
});

test("AC-5: locations CRUD validates input and rejects deleting a location in use without orphans", async () => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const baseline = await getLocations(manager);
  expect(baseline.map((l) => l.name).sort()).toEqual(["Kestrel Pavilion", "North Quay"]);
  const seeded = baseline.find((l) => l.name === "Kestrel Pavilion")!;
  const seededId = Number(seeded.id);
  const referencesBefore = queryOne(
    "SELECT COUNT(*) AS count FROM employee_profiles WHERE primary_location_id = ?",
    seededId,
  )!.count;
  expect(Number(referencesBefore)).toBeGreaterThan(0);

  const inUseDelete = await manager.delete(`/api/locations/${seededId}`);
  expectJsonError(inUseDelete, 409);
  expect((await getLocations(manager)).some((l) => Number(l.id) === seededId)).toBe(true);
  const referencesAfter = queryOne(
    "SELECT COUNT(*) AS count FROM employee_profiles WHERE primary_location_id = ?",
    seededId,
  )!.count;
  expect(Number(referencesAfter)).toBe(Number(referencesBefore));

  expectJsonError(await manager.post("/api/locations", { data: { name: "" } }), 400);
  expectJsonError(await manager.post("/api/locations", { data: { name: "   " } }), 400);

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  let createdId: number | null = null;
  try {
    const createRes = await manager.post("/api/locations", {
      data: { name: `E2E Location ${suffix}`, address: "1 Test St", state: "NSW" },
    });
    const created = expectJsonContent(createRes, 201).location;
    createdId = Number(created.id);
    expect(created.name).toBe(`E2E Location ${suffix}`);
    expect(created.address).toBe("1 Test St");
    expect(created.state).toBe("NSW");

    const patchRes = await manager.patch(`/api/locations/${createdId}`, {
      data: { name: `E2E Location Edited ${suffix}` },
    });
    const patched = expectJsonContent(patchRes, 200).location;
    expect(patched.name).toBe(`E2E Location Edited ${suffix}`);
    expect((await getLocations(manager)).some((l) => Number(l.id) === createdId)).toBe(true);

    expectJsonError(await manager.patch("/api/locations/999999", { data: { name: "Ghost" } }), 404);
    const deleteRes = await manager.delete(`/api/locations/${createdId}`);
    expect([200, 204]).toContain(deleteRes.status);
    createdId = null;
    expect((await getLocations(manager)).some((l) => Number(l.id) === Number(created.id))).toBe(false);
    expectJsonError(await manager.delete(`/api/locations/${created.id}`), 404);
  } finally {
    if (createdId !== null) {
      await manager.delete(`/api/locations/${createdId}`);
    }
  }
});

test("AC-5: areas CRUD validates colour hex and rejects deleting an area in use without orphans", async () => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const baseline = await getAreas(manager);
  expect(baseline).toHaveLength(6);
  const seeded = baseline.find((a) => a.name === "Retail")!;
  const seededId = Number(seeded.id);
  const referencesBefore = queryOne(
    "SELECT COUNT(*) AS count FROM employee_profiles WHERE area_id = ?",
    seededId,
  )!.count;
  expect(Number(referencesBefore)).toBeGreaterThan(0);

  const inUseDelete = await manager.delete(`/api/areas/${seededId}`);
  expectJsonError(inUseDelete, 409);
  expect((await getAreas(manager)).some((a) => Number(a.id) === seededId)).toBe(true);
  const referencesAfter = queryOne("SELECT COUNT(*) AS count FROM employee_profiles WHERE area_id = ?", seededId)!
    .count;
  expect(Number(referencesAfter)).toBe(Number(referencesBefore));

  for (const colour of ["red", "#12345", "#1234567", "#gggggg", ""]) {
    const res = await manager.post("/api/areas", { data: { name: `Bad Area ${colour}`, colour } });
    expectJsonError(res, 400);
  }
  expectJsonError(await manager.post("/api/areas", { data: { name: "", colour: "#123456" } }), 400);

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  let createdId: number | null = null;
  try {
    const createRes = await manager.post("/api/areas", {
      data: { name: `E2E Area ${suffix}`, colour: "#AbCdEf" },
    });
    const created = expectJsonContent(createRes, 201).area;
    createdId = Number(created.id);
    expect(created.name).toBe(`E2E Area ${suffix}`);
    expect(String(created.colour).toLowerCase()).toBe("#abcdef");

    const patchRes = await manager.patch(`/api/areas/${createdId}`, { data: { colour: "#112233" } });
    const patched = expectJsonContent(patchRes, 200).area;
    expect(String(patched.colour).toLowerCase()).toBe("#112233");

    const badPatch = await manager.patch(`/api/areas/${createdId}`, { data: { colour: "#xyz" } });
    expectJsonError(badPatch, 400);
    const unchanged = (await getAreas(manager)).find((a) => Number(a.id) === createdId)!;
    expect(String(unchanged.colour).toLowerCase()).toBe("#112233");

    expectJsonError(await manager.delete("/api/areas/999999"), 404);
    const deleteRes = await manager.delete(`/api/areas/${createdId}`);
    expect([200, 204]).toContain(deleteRes.status);
    createdId = null;
    expect((await getAreas(manager)).some((a) => Number(a.id) === Number(created.id))).toBe(false);
  } finally {
    if (createdId !== null) {
      await manager.delete(`/api/areas/${createdId}`);
    }
  }
});

test("AC-5: manager settings UI shows tabs, edits business name, area colour and location with reload persistence", async ({ page }) => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const baselineSettings = await getSettings(manager);
  const baselineAreas = await getAreas(manager);
  const guestDesk = baselineAreas.find((a) => a.name === "Guest Experience")!;
  const originalGuestDeskColour = String(guestDesk.colour).toLowerCase();
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const tempLocationName = `E2E UI Location ${suffix}`;
  let createdLocationId: number | null = null;

  try {
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await page.goto("/settings");
    for (const tab of ["Profile", "Business", "Locations", "Areas"]) {
      await expect(settingsTab(page, tab), `settings must expose ${tab} tab/link`).toBeVisible();
    }

    await settingsTab(page, "Business").click();
    const businessNameInput = page.getByLabel(/business name/i);
    await expect(businessNameInput).toBeVisible();
    await expect(page.getByLabel(/timezone/i)).toBeVisible();
    await expect(page.getByLabel(/currency/i)).toBeVisible();
    await expect(page.getByLabel(/week start/i)).toBeVisible();
    await businessNameInput.fill("Kestrel Pavilion UI");
    await page.getByRole("button", { name: /^save/i }).first().click();
    await expect
      .poll(async () => (await getSettings(manager)).businessName)
      .toBe("Kestrel Pavilion UI");
    await page.reload();
    await settingsTab(page, "Business").click();
    await expect(page.getByLabel(/business name/i)).toHaveValue("Kestrel Pavilion UI");

    await settingsTab(page, "Areas").click();
    const areaRow = page
      .locator("tr, li, article, [role='row'], [data-area-row]")
      .filter({ hasText: "Guest Experience" })
      .first();
    await areaRow.getByRole("button", { name: /edit/i }).click();
    await page.getByLabel(/colou?r/i).fill("#1f77bd");
    await page.getByRole("button", { name: /^save/i }).first().click();
    await expect
      .poll(async () => {
        const areas = await getAreas(manager);
        return String(areas.find((a) => a.name === "Guest Experience")?.colour ?? "").toLowerCase();
      })
      .toBe("#1f77bd");
    await page.reload();
    await settingsTab(page, "Areas").click();
    const reloadedAreaRow = page
      .locator("tr, li, article, [role='row'], [data-area-row]")
      .filter({ hasText: "Guest Experience" })
      .first();
    await reloadedAreaRow.getByRole("button", { name: /edit/i }).click();
    await expect(page.getByLabel(/colou?r/i)).toHaveValue("#1f77bd");

    await settingsTab(page, "Locations").click();
    await page.getByRole("button", { name: /add location/i }).click();
    await page.getByLabel(/^name$/i).fill(tempLocationName);
    await page.getByLabel(/address/i).fill("2 Test Ave");
    await page.getByLabel(/state/i).fill("NSW");
    await page.getByRole("button", { name: /^save/i }).first().click();
    await expect
      .poll(async () => (await getLocations(manager)).some((l) => l.name === tempLocationName))
      .toBe(true);
    const created = (await getLocations(manager)).find((l) => l.name === tempLocationName)!;
    createdLocationId = Number(created.id);
    await page.reload();
    await settingsTab(page, "Locations").click();
    await expect(page.getByText(tempLocationName)).toBeVisible();
  } finally {
    const restoreSettings = await manager.patch("/api/settings", {
      data: {
        businessName: baselineSettings.businessName,
        timezone: baselineSettings.timezone,
        currency: baselineSettings.currency,
        weekStart: String(baselineSettings.weekStart).toLowerCase(),
      },
    });
    expect(restoreSettings.status, "cleanup must restore business settings").toBe(200);
    const restoreArea = await manager.patch(`/api/areas/${guestDesk.id}`, {
      data: { colour: originalGuestDeskColour },
    });
    expect(restoreArea.status, "cleanup must restore Guest Experience colour").toBe(200);
    if (createdLocationId === null) {
      const stale = (await getLocations(manager)).find((l) => l.name === tempLocationName);
      if (stale) createdLocationId = Number(stale.id);
    }
    if (createdLocationId !== null) {
      await manager.delete(`/api/locations/${createdLocationId}`);
    }
  }
});
