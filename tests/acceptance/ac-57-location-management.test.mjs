import test from "node:test";
import assert from "node:assert/strict";
import { cleanupDir, createSeededDatabase, openDb } from "./helpers.mjs";
import { assertRepoFile, readRepoText, runTsxCheck } from "./phase7-helpers.mjs";

// AC-57: managers keep easy Settings -> Locations add/edit/delete (desktop and
// manager mobile). Store/API regression: one seeded Digipark Sydney location
// (id 1) with all staff attached; create trims/persists a new location (name/
// address/state), appears in listLocations (Schedule filter + Staff primary
// select consume it), edit persists, unused delete succeeds, in-use delete is
// refused (409) without orphaned references, validation/duplicate/error shapes
// and manager-only RBAC (401 unauthenticated, 403 employee) stay intact.

test("AC-57 location API routes retain manager-only RBAC, validation, { error } error shape and consistent location response schemas", () => {
  assertRepoFile("src/app/api/locations/route.ts", "Phase 13 requires GET/POST /api/locations");
  assertRepoFile("src/app/api/locations/[id]/route.ts", "Phase 13 requires PATCH/DELETE /api/locations/[id]");
  const collection = readRepoText("src/app/api/locations/route.ts");
  for (const token of [
    "requireApiUser",
    "requireApiManager",
    "listLocations",
    "createLocation",
    "rejectUnknownKeys",
    "expectString",
    "maxLength: 120",
  ]) {
    assert.ok(collection.includes(token), `src/app/api/locations/route.ts must use/export ${token}`);
  }
  assert.match(collection, /GET[\s\S]*requireApiUser\s*\(\s*\)|requireApiUser\s*\(\s*\)/, "GET /api/locations must require an authenticated user");
  assert.match(collection, /POST[\s\S]*requireApiManager\s*\(\s*\)/, "POST /api/locations must require a manager");
  assert.ok(
    collection.includes("NextResponse.json({ locations: await listLocations() })"),
    "GET /api/locations response shape must remain { locations }",
  );
  assert.ok(
    collection.includes("NextResponse.json({ location }, { status: 201 })") ||
      /NextResponse\.json\(\s*\{\s*location\s*\},\s*\{\s*status:\s*201\s*\}\s*\)/.test(collection),
    "POST /api/locations success must remain 201 { location }",
  );
  assert.ok(collection.includes("address") && collection.includes("state"), "POST must accept name/address/state");

  const item = readRepoText("src/app/api/locations/[id]/route.ts");
  for (const token of [
    "requireApiManager",
    "parseIdParam",
    "getLocationById",
    "updateLocationRecord",
    "deleteLocationRecord",
    "rejectUnknownKeys",
    "ApiError",
    "409",
    "404",
  ]) {
    assert.ok(item.includes(token), `src/app/api/locations/[id]/route.ts must use/export ${token}`);
  }
  assert.match(item, /PATCH[\s\S]*requireApiManager\s*\(\s*\)/, "PATCH /api/locations/[id] must require a manager");
  assert.match(item, /DELETE[\s\S]*requireApiManager\s*\(\s*\)/, "DELETE /api/locations/[id] must require a manager");
  assert.match(item, /in_use[\s\S]*409|409[\s\S]*in_use/, "in-use delete must remain 409 { error }");
  assert.match(item, /not_found[\s\S]*404|404[\s\S]*not_found/, "missing location must remain 404 { error }");
  assert.ok(item.includes("Location not found"), "missing location error must stay consistent");

  // Existing Settings -> Locations UI and Schedule/Staff consumers remain wired to these APIs.
  const settings = readRepoText("src/components/SettingsClient.tsx");
  for (const token of ["/api/locations", "data-location-row", "Add location", "Save location", "DELETE"]) {
    assert.ok(settings.includes(token), `SettingsClient locations UI must keep ${token}`);
  }
  const schedulePage = readRepoText("src/app/(app)/schedule/page.tsx");
  assert.ok(schedulePage.includes("listLocations"), "Schedule page must keep loading locations for the filter");
  const staffPage = readRepoText("src/app/(app)/staff/page.tsx");
  assert.ok(staffPage.includes("listLocations"), "Staff page must keep loading locations for the primary-location select");
});

test("AC-57 location store: seeded single Digipark Sydney, create/update/delete unused, refuse in-use delete without orphans", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const code = `
      import assert from "node:assert/strict";
      const store = await import("./src/lib/store.ts");
      const { getDb } = await import("./src/lib/db.ts");
      for (const name of [
        "listLocations",
        "getLocationById",
        "createLocation",
        "updateLocationRecord",
        "deleteLocationRecord",
      ]) {
        assert.equal(typeof store[name], "function", "store must export " + name);
      }
      const db = await getDb();

      const seeded = await store.listLocations();
      assert.deepEqual(
        seeded.map((row) => ({ id: Number(row.id), name: String(row.name), address: String(row.address), state: String(row.state) })),
        [{ id: 1, name: "Digipark Sydney", address: "1 Harbour Esplanade", state: "NSW" }],
        "seeded baseline must expose exactly one Digipark Sydney location",
      );

      const created = await store.createLocation({
        name: "Phase13 Temporary Site",
        address: "2 Test St",
        state: "NSW",
      });
      assert.ok(Number(created.id) > 1);
      assert.equal(created.name, "Phase13 Temporary Site");
      assert.equal(created.address, "2 Test St");
      assert.equal(created.state, "NSW");
      const afterCreate = await store.listLocations();
      assert.equal(afterCreate.length, 2, "created location must persist in listLocations");
      assert.ok(afterCreate.some((row) => Number(row.id) === Number(created.id) && row.name === "Phase13 Temporary Site"));

      const updated = await store.updateLocationRecord(Number(created.id), {
        name: "Phase13 Temporary Site Edited",
        address: "3 Test St",
        state: "VIC",
      });
      assert.equal(updated.name, "Phase13 Temporary Site Edited");
      assert.equal(updated.address, "3 Test St");
      assert.equal(updated.state, "VIC");
      const reloaded = await store.getLocationById(Number(created.id));
      assert.ok(reloaded);
      assert.equal(reloaded.name, "Phase13 Temporary Site Edited");

      const deleted = await store.deleteLocationRecord(Number(created.id));
      assert.equal(deleted, "deleted", "unused location must delete");
      assert.equal(await store.getLocationById(Number(created.id)), null);
      assert.equal(
        (await store.listLocations()).some((row) => Number(row.id) === Number(created.id)),
        false,
      );
      assert.equal(await store.deleteLocationRecord(Number(created.id)), "not_found");
      assert.equal(await store.deleteLocationRecord(999999), "not_found");

      // Seeded Digipark Sydney is in use by all 9 staff and must refuse deletion without changes/orphans.
      const refsBefore = Number((await db.prepare("SELECT COUNT(*) AS count FROM employee_profiles WHERE primary_location_id = 1").first()).count);
      assert.equal(refsBefore, 9, "all seeded staff must reference Digipark Sydney");
      const result = await store.deleteLocationRecord(1);
      assert.equal(result, "in_use", "in-use baseline location delete must be refused");
      assert.ok(await store.getLocationById(1), "in-use location must remain");
      const refsAfter = Number((await db.prepare("SELECT COUNT(*) AS count FROM employee_profiles WHERE primary_location_id = 1").first()).count);
      assert.equal(refsAfter, refsBefore, "in-use delete refusal must not change references");
      const orphanProfiles = Number(
        (
          await db
            .prepare(
              "SELECT COUNT(*) AS count FROM employee_profiles p LEFT JOIN locations l ON l.id = p.primary_location_id WHERE l.id IS NULL",
            )
            .first()
        ).count,
      );
      assert.equal(orphanProfiles, 0, "no orphaned staff location references allowed");

      // Create a location then attach an existing staff member to it: delete is refused while referenced.
      const second = await store.createLocation({ name: "Phase13 Attached Site", address: "4 Test St", state: "QLD" });
      await db.prepare("UPDATE employee_profiles SET primary_location_id = ? WHERE user_id = 2").bind(Number(second.id)).run();
      assert.equal(await store.deleteLocationRecord(Number(second.id)), "in_use");
      assert.ok(await store.getLocationById(Number(second.id)));
      const attached = await db.prepare("SELECT primary_location_id FROM employee_profiles WHERE user_id = 2").first();
      assert.equal(Number(attached.primary_location_id), Number(second.id), "refused delete must keep staff reference intact");
      await db.prepare("UPDATE employee_profiles SET primary_location_id = 1 WHERE user_id = 2").run();
      assert.equal(await store.deleteLocationRecord(Number(second.id)), "deleted");
    `;
    runTsxCheck(code, {
      label: "AC-57 location store regression",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
    // Confirm no stray rows were left in the isolated DB fixture.
    const db = openDb(dbPath);
    try {
      const rows = db.prepare("SELECT id, name FROM locations ORDER BY id").all();
      assert.deepEqual(
        rows.map((row) => ({ id: Number(row.id), name: String(row.name) })),
        [{ id: 1, name: "Digipark Sydney" }],
      );
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});
