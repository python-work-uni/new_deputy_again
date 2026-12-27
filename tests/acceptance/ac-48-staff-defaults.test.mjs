import test from "node:test";
import assert from "node:assert/strict";
import { cleanupDir, createSeededDatabase } from "./helpers.mjs";
import { assertRepoFile, readRepoText, runTsxCheck } from "./phase7-helpers.mjs";

// AC-48: Staff creation defaults to exact Demo1234 (local seed stays lowercase
// demo1234), single-word/blank last names are accepted and stored as "" while
// first names remain required, and person-name displays trim cleanly.

test("AC-48: shared person-name helper and display components trim single-word names cleanly", () => {
  assertRepoFile("src/lib/names.ts", "Phase 11 requires src/lib/names.ts formatPersonName helper");
  assertRepoFile("src/components/ProfileClient.tsx", "Phase 11 requires ProfileClient.tsx");
  assertRepoFile("src/components/StaffClient.tsx", "Phase 11 requires StaffClient.tsx");
  assertRepoFile("src/components/ManagerTimesheetsClient.tsx", "Phase 11 requires ManagerTimesheetsClient.tsx");

  const code = `
    import assert from "node:assert/strict";
    const { formatPersonName } = await import("./src/lib/names.ts");
    assert.equal(typeof formatPersonName, "function", "src/lib/names.ts must export formatPersonName");
    assert.equal(formatPersonName("Elle", ""), "Elle");
    assert.equal(formatPersonName("DigiPark", ""), "DigiPark");
    assert.equal(formatPersonName("RYAN", ""), "RYAN");
    assert.equal(formatPersonName("Ryan", "Liang"), "Ryan Liang");
    assert.equal(formatPersonName("Aneeza", "Jhulia Sanchez Gutierrez"), "Aneeza Jhulia Sanchez Gutierrez");
    assert.equal(formatPersonName("Elle", "   "), "Elle");
    assert.equal(formatPersonName("  Elle  ", ""), "Elle");
    assert.equal(formatPersonName("  Ryan ", " Liang  "), "Ryan Liang");
    assert.equal(formatPersonName("", "OnlyLast"), "OnlyLast");
    assert.equal(formatPersonName("  ", ""), "");
  `;
  runTsxCheck(code, { label: "AC-48 formatPersonName contract" });

  const profile = readRepoText("src/components/ProfileClient.tsx");
  assert.ok(
    profile.includes("formatPersonName"),
    "ProfileClient.tsx must use formatPersonName for displayed names",
  );
  assert.ok(
    profile.includes('data-testid="profile-display-name"'),
    'ProfileClient.tsx must expose the trimmed name as [data-testid="profile-display-name"]',
  );
  assert.doesNotMatch(
    profile,
    /\{profile\.firstName\}\s+\{profile\.lastName\}/,
    "ProfileClient.tsx must not render firstName + space + lastName directly",
  );

  const staff = readRepoText("src/components/StaffClient.tsx");
  assert.ok(staff.includes("formatPersonName"), "StaffClient.tsx must use formatPersonName for displayed names");
  assert.ok(
    staff.includes('data-testid="staff-name"'),
    'StaffClient.tsx must expose trimmed names as [data-testid="staff-name"] in table/cards',
  );
  assert.doesNotMatch(
    staff,
    /\{person\.firstName\}\s+\{person\.lastName\}/,
    "StaffClient.tsx must not render firstName + space + lastName directly",
  );
  assert.doesNotMatch(
    staff,
    /Deactivate \$\{person\.firstName\} \$\{person\.lastName\}\?/,
    "StaffClient.tsx deactivate prompt must use the formatted trimmed name",
  );

  const timesheets = readRepoText("src/components/ManagerTimesheetsClient.tsx");
  assert.ok(
    timesheets.includes("formatPersonName"),
    "ManagerTimesheetsClient.tsx must use formatPersonName for displayed names",
  );
  assert.doesNotMatch(
    timesheets,
    /\{person\.firstName\}\s+\{person\.lastName\}/,
    "ManagerTimesheetsClient.tsx must not render firstName + space + lastName directly",
  );
});

test("AC-48: store default password is exact Demo1234, seed stays demo1234, blank lastName persists and profile edits keep sessions", () => {
  assertRepoFile("src/lib/store.ts", "Phase 11 requires src/lib/store.ts");
  assertRepoFile("src/lib/seed.ts", "Phase 11 requires src/lib/seed.ts");
  const seeded = createSeededDatabase();
  try {
    const code = `
      import assert from "node:assert/strict";
      const store = await import("./src/lib/store.ts");
      const seed = await import("./src/lib/seed.ts");
      const { hashPassword, verifyPassword } = await import("./src/lib/password.ts");
      const { getDb } = await import("./src/lib/db.ts");
      const SCRYPT = ${/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/};

      assert.equal(store.DEFAULT_STAFF_PASSWORD, "Demo1234", "DEFAULT_STAFF_PASSWORD must be exact Demo1234");
      assert.equal(seed.SEED_PASSWORD, "demo1234", "local seed password must stay lowercase demo1234");

      const db = await getDb();
      const seededUsers = await db.prepare("SELECT id, email, password_hash FROM users ORDER BY id").all();
      assert.equal(seededUsers.length, 9, "local seed must keep the 9 seeded demo accounts");
      for (const user of seededUsers) {
        assert.match(String(user.password_hash), SCRYPT);
        assert.equal(verifyPassword("demo1234", String(user.password_hash)), true, "seeded " + user.email + " must keep lowercase demo1234");
        assert.equal(verifyPassword("Demo1234", String(user.password_hash)), false, "seeded " + user.email + " must not use Demo1234");
      }

      const unique = "ac48-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
      const baseInput = {
        role: "employee",
        active: true,
        firstName: "Elle",
        lastName: "",
        preferredName: "Elle",
        phone: "",
        employmentType: "casual",
        startDate: "2026-12-27",
        primaryLocationId: 1,
        areaId: 1,
        hourlyRateCents: 0,
        annualLeaveDays: 0,
        sickLeaveDays: 0,
      };
      const elleEmail = "elle." + unique + "@kestrel.test";
      const created = await store.createStaffRecord({ ...baseInput, email: elleEmail });
      assert.equal(created.firstName, "Elle");
      assert.equal(created.lastName, "");
      assert.equal(created.email, elleEmail);
      assert.doesNotMatch(JSON.stringify(created), /password|hash|scrypt|Demo1234|demo1234/i);

      const userRow = await db.prepare("SELECT id, email, password_hash FROM users WHERE lower(email) = lower(?)").bind(elleEmail).first();
      assert.match(String(userRow.password_hash), SCRYPT);
      assert.equal(verifyPassword("Demo1234", String(userRow.password_hash)), true, "new staff must sign in with Demo1234");
      assert.equal(verifyPassword("demo1234", String(userRow.password_hash)), false, "new staff must not use lowercase demo1234");
      assert.ok(!String(userRow.password_hash).includes("Demo1234"), "hash must not contain plaintext password");

      const digiEmail = "digipark." + unique + "@kestrel.test";
      const second = await store.createStaffRecord({ ...baseInput, email: digiEmail, firstName: "DigiPark", preferredName: "DigiPark" });
      assert.equal(second.lastName, "");
      const secondRow = await db.prepare("SELECT password_hash FROM users WHERE lower(email) = lower(?)").bind(digiEmail).first();
      assert.notEqual(String(secondRow.password_hash), String(userRow.password_hash), "each created staff must get a distinct salted hash");
      assert.equal(verifyPassword("Demo1234", String(secondRow.password_hash)), true);

      const updated = await store.updateStaffRecord(Number(created.id), { ...baseInput, email: elleEmail, preferredName: "Elle Edited" });
      assert.equal(updated.firstName, "Elle");
      assert.equal(updated.lastName, "");
      assert.equal(updated.preferredName, "Elle Edited");
      const listed = await store.listStaff({ q: "Elle" });
      assert.ok(listed.some((person) => Number(person.id) === Number(created.id) && person.lastName === ""));

      const now = new Date().toISOString();
      const future = new Date(Date.now() + 86400000).toISOString();
      await db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, ?, ?, NULL, ?)").bind("ac48-session-" + unique, Number(created.id), future, now).run();
      await store.updateProfileFields(Number(created.id), "Elle Profile", "0400 000 000");
      const session = await db.prepare("SELECT revoked_at FROM sessions WHERE token_hash = ?").bind("ac48-session-" + unique).first();
      assert.ok(session, "session fixture must exist");
      assert.equal(session.revoked_at, null, "preferred name/phone profile edits must not revoke sessions");
    `;
    runTsxCheck(code, { label: "AC-48 staff defaults/store behavior", env: { DATABASE_PATH: seeded.dbPath } });
  } finally {
    cleanupDir(seeded.dir);
  }
});

test("AC-48: staff POST/PATCH routes accept blank or omitted lastName while keeping non-empty firstName validation", () => {
  assertRepoFile("src/app/api/staff/route.ts", "Phase 11 requires src/app/api/staff/route.ts");
  assertRepoFile("src/app/api/staff/[id]/route.ts", "Phase 11 requires src/app/api/staff/[id]/route.ts");

  const postSource = readRepoText("src/app/api/staff/route.ts");
  assert.doesNotMatch(
    postSource,
    /const\s+lastName\s*=\s*expectString\(\s*body\.lastName\s*,\s*["']lastName["']\s*,\s*\{\s*maxLength:\s*100\s*\}\s*\)/,
    "POST /api/staff must accept blank or omitted lastName as ''",
  );
  assert.match(
    postSource,
    /lastName[\s\S]{0,240}(?:expectOptionalString|allowEmpty:\s*true)/,
    "POST /api/staff must parse lastName with expectOptionalString/allowEmpty",
  );
  assert.match(
    postSource,
    /body\.firstName/,
    "POST /api/staff must keep validating firstName",
  );
  assert.match(
    postSource,
    /expectString\s*\(/,
    "POST /api/staff must keep using string validation for required fields such as firstName",
  );

  const patchSource = readRepoText("src/app/api/staff/[id]/route.ts");
  assert.doesNotMatch(
    patchSource,
    /if \(hasOwn\(body, "lastName"\)\) lastName = expectString\(body\.lastName, "lastName", \{ maxLength: 100 \}\)/,
    "PATCH /api/staff/[id] must accept blank lastName as ''",
  );
  assert.match(
    patchSource,
    /lastName[\s\S]{0,240}(?:expectOptionalString|allowEmpty:\s*true)/,
    "PATCH /api/staff/[id] must parse supplied lastName with expectOptionalString/allowEmpty",
  );
  assert.match(
    patchSource,
    /body\.firstName/,
    "PATCH /api/staff/[id] must keep validating firstName when supplied",
  );
  assert.match(
    patchSource,
    /expectString\s*\(/,
    "PATCH /api/staff/[id] must keep using string validation for required fields such as firstName",
  );
});
