import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { cleanupDir, makeTempDir } from "./helpers.mjs";
import { assertRepoFile, readRepoText, runTsxCheck } from "./phase7-helpers.mjs";

// AC-47: self-service profile sign-in email/password changes with current
// password verification, strict @digipark.com.au validation, own-account only,
// atomic credential + all-session revocation and cookie clearing, while
// preferred-name/phone profile edits remain non-auth changes.

const SCRIPT_PATTERN = /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/;

test("AC-47: profile routes pin own-account endpoints, field allow-lists, cookie clearing and non-auth profile edits", () => {
  assertRepoFile("src/lib/profile-security.ts", "Phase 11 requires src/lib/profile-security.ts");
  assertRepoFile("src/app/api/profile/email/route.ts", "Phase 11 requires POST /api/profile/email");
  assertRepoFile("src/app/api/profile/password/route.ts", "Phase 11 requires POST /api/profile/password");
  assertRepoFile("src/app/api/profile/route.ts", "AC-47 keeps GET/PATCH /api/profile");

  const emailRoute = readRepoText("src/app/api/profile/email/route.ts");
  for (const token of ["requireApiUser", "rejectUnknownKeys", "changeProfileEmail", "SESSION_COOKIE", "clearedSessionCookieOptions"]) {
    assert.ok(emailRoute.includes(token), `POST /api/profile/email must use ${token}`);
  }
  assert.match(
    emailRoute,
    /rejectUnknownKeys\s*\(\s*body\s*,\s*\[\s*"currentPassword"\s*,\s*"email"\s*\]\s*\)/,
    "POST /api/profile/email must accept only currentPassword and email",
  );
  assert.match(
    emailRoute,
    /cookies\.set\s*\(\s*SESSION_COOKIE\s*,\s*""\s*,\s*clearedSessionCookieOptions\s*\(\s*\)\s*\)/,
    "POST /api/profile/email must clear harbourline_session with clearedSessionCookieOptions()",
  );
  assert.doesNotMatch(
    emailRoute,
    /password_hash|passwordHash|hashPassword\s*\(/,
    "POST /api/profile/email route must not expose or generate password hashes itself",
  );

  const passwordRoute = readRepoText("src/app/api/profile/password/route.ts");
  for (const token of ["requireApiUser", "rejectUnknownKeys", "changeProfilePassword", "SESSION_COOKIE", "clearedSessionCookieOptions"]) {
    assert.ok(passwordRoute.includes(token), `POST /api/profile/password must use ${token}`);
  }
  assert.match(
    passwordRoute,
    /rejectUnknownKeys\s*\(\s*body\s*,\s*\[\s*"currentPassword"\s*,\s*"newPassword"\s*\]\s*\)/,
    "POST /api/profile/password must accept only currentPassword and newPassword",
  );
  assert.match(
    passwordRoute,
    /cookies\.set\s*\(\s*SESSION_COOKIE\s*,\s*""\s*,\s*clearedSessionCookieOptions\s*\(\s*\)\s*\)/,
    "POST /api/profile/password must clear harbourline_session with clearedSessionCookieOptions()",
  );

  const profileRoute = readRepoText("src/app/api/profile/route.ts");
  assert.match(
    profileRoute,
    /rejectUnknownKeys\s*\(\s*body\s*,\s*\[\s*"preferredName"\s*,\s*"phone"\s*\]\s*\)/,
    "PATCH /api/profile must keep accepting only preferredName and phone",
  );
  assert.ok(profileRoute.includes("updateProfileFields"), "PATCH /api/profile must keep using updateProfileFields");
  assert.doesNotMatch(
    profileRoute,
    /revoked_at|clearedSessionCookieOptions|SESSION_COOKIE|changeProfile(?:Email|Password)/,
    "preferred name/phone profile edits must remain non-signing-out changes",
  );

  const securityModule = readRepoText("src/lib/profile-security.ts");
  assert.doesNotMatch(
    securityModule,
    /node:(?:sqlite|fs)|from\s+["']\.\/db["']|from\s+["']\.\/seed["']|\bSEED_PASSWORD\b|\bdemo1234\b/,
    "profile-security helpers must stay on the portable async SQL layer and never use the demo seed",
  );
  assert.doesNotMatch(
    securityModule,
    /console\.(?:log|error|warn)/,
    "profile-security helpers must not log passwords, hashes or tokens",
  );
});

test("AC-47: profile email/password helpers validate, update atomically, revoke all sessions and keep other users intact", () => {
  assertRepoFile("src/lib/profile-security.ts", "Phase 11 requires src/lib/profile-security.ts");
  const dir = makeTempDir("harbourline-ac47-security-");
  const dbPath = path.join(dir, "security.sqlite");
  try {
    const code = `
      import assert from "node:assert/strict";
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { migrateDatabase } = await import("./src/lib/schema.ts");
      const { hashPassword, verifyPassword } = await import("./src/lib/password.ts");
      const security = await import("./src/lib/profile-security.ts");
      const SCRYPT = ${SCRIPT_PATTERN};
      const db = createNodeSqlDatabase(${JSON.stringify(dbPath)});
      await migrateDatabase(db);

      const now = "2026-12-27T00:00:00.000Z";
      const future = "2030-01-01T00:00:00.000Z";
      const oldHash = hashPassword("OldPass123");
      await db.batch([
        db.prepare("INSERT INTO business (id, name, timezone, currency, week_start) VALUES (1, ?, ?, ?, ?)").bind("Kestrel Pavilion", "Australia/Sydney", "AUD", "monday"),
        db.prepare("INSERT INTO locations (id, name, address, state) VALUES (1, ?, ?, ?)").bind("Kestrel Pavilion", "1 Harbour Esplanade", "NSW"),
        db.prepare("INSERT INTO locations (id, name, address, state) VALUES (2, ?, ?, ?)").bind("North Quay", "8 North Quay", "NSW"),
        db.prepare("INSERT INTO areas (id, name, colour) VALUES (1, ?, ?)").bind("Manager/Supervisor", "#40406d"),
        db.prepare("INSERT INTO areas (id, name, colour) VALUES (2, ?, ?)").bind("Guest Experience", "#1f77bc"),
        db.prepare("INSERT INTO areas (id, name, colour) VALUES (3, ?, ?)").bind("Reception and 7D Cinema", "#108f6e"),
        db.prepare("INSERT INTO areas (id, name, colour) VALUES (4, ?, ?)").bind("Retail", "#ba4993"),
        db.prepare("INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at) VALUES (1, ?, ?, 'employee', 1, ?, ?)").bind("a@digipark.com.au", oldHash, now, now),
        db.prepare("INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at) VALUES (2, ?, ?, 'employee', 1, ?, ?)").bind("b@digipark.com.au", oldHash, now, now),
        db.prepare("INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at) VALUES (3, ?, ?, 'manager', 1, ?, ?)").bind("c@digipark.com.au", oldHash, now, now),
        db.prepare("INSERT INTO employee_profiles (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date, primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days) VALUES (1, 'A', 'User', 'A', '', 'casual', '2026-12-27', 1, 3, 0, 0, 0)"),
        db.prepare("INSERT INTO employee_profiles (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date, primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days) VALUES (2, 'B', 'User', 'B', '', 'casual', '2026-12-27', 1, 3, 0, 0, 0)"),
        db.prepare("INSERT INTO employee_profiles (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date, primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days) VALUES (3, 'C', 'Manager', 'C', '', 'full-time', '2026-12-27', 1, 1, 0, 20, 10)"),
        db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, 1, ?, NULL, ?)").bind("hash-a1", future, now),
        db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, 1, ?, NULL, ?)").bind("hash-a2", future, now),
        db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, 2, ?, NULL, ?)").bind("hash-b1", future, now),
        db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, 3, ?, NULL, ?)").bind("hash-c1", future, now),
      ]);

      const activeSessionCount = async (userId) => {
        const row = await db.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ? AND revoked_at IS NULL").bind(userId).first();
        return Number(row.count);
      };
      const readUser = async (id) => db.prepare("SELECT id, email, password_hash, role, active FROM users WHERE id = ?").bind(id).first();
      const assertSafeError = (err, status, pattern) => {
        assert.ok(err && typeof err === "object", "helper must throw an error object");
        assert.equal(Number(err.status), status, "unexpected error status: " + err.message);
        assert.match(String(err.message), pattern);
        assert.doesNotMatch(
          String(err.message),
          /scrypt\\$|password_hash|token_hash|harbourline_session|OldPass123|NewPass123|Demo1234|demo1234/,
          "error message must not leak hashes, tokens or passwords",
        );
        return true;
      };
      const reject = async (promise, status, pattern) => {
        await assert.rejects(promise, (err) => assertSafeError(err, status, pattern));
      };

      assert.equal(security.PROFILE_EMAIL_DOMAIN, "digipark.com.au");
      assert.equal(security.normalizeProfileEmail("  New.User-1@DigiPark.COM.AU "), "new.user-1@digipark.com.au");
      assert.equal(security.normalizeProfileEmail("a@digipark.com.au"), "a@digipark.com.au");

      const invalidEmails = [
        undefined,
        null,
        "",
        "   ",
        123,
        "not-an-email",
        "user@gmail.com",
        "user@digipark.com",
        "user@digipark.com.au.evil",
        "user@sub.digipark.com.au",
        "user@evil-digipark.com.au",
        ".user@digipark.com.au",
        "user.@digipark.com.au",
        "user..name@digipark.com.au",
        "user name@digipark.com.au",
        "user@@digipark.com.au",
        "a".repeat(65) + "@digipark.com.au",
      ];
      for (const value of invalidEmails) {
        assert.throws(
          () => security.normalizeProfileEmail(value),
          (err) => assertSafeError(err, 400, /valid @digipark\\.com\\.au/i),
          "invalid email must be rejected 400: " + JSON.stringify(value),
        );
      }

      const initialHash = (await readUser(1)).password_hash;
      assert.match(initialHash, SCRYPT);

      await reject(security.changeProfilePassword(db, 1, "wrong-current", "NewPass123"), 400, /incorrect/i);
      await reject(security.changeProfilePassword(db, 1, "OldPass123", "short"), 400, /at least 8/i);
      await reject(security.changeProfilePassword(db, 1, "OldPass123", ""), 400, /newPassword is required/i);
      await reject(security.changeProfilePassword(db, 1, "", "NewPass123"), 400, /currentPassword is required/i);
      await reject(security.changeProfilePassword(db, 999, "OldPass123", "NewPass123"), 404, /profile/i);
      assert.equal((await readUser(1)).password_hash, initialHash, "rejected password changes must not modify the hash");
      assert.equal(await activeSessionCount(1), 2, "rejected password changes must not revoke sessions");
      assert.equal(await activeSessionCount(2), 1);
      assert.equal(await activeSessionCount(3), 1);

      await security.changeProfilePassword(db, 1, "OldPass123", "NewPass123");
      const afterPassword = await readUser(1);
      assert.notEqual(afterPassword.password_hash, initialHash);
      assert.match(afterPassword.password_hash, SCRYPT);
      assert.equal(verifyPassword("NewPass123", afterPassword.password_hash), true);
      assert.equal(verifyPassword("OldPass123", afterPassword.password_hash), false);
      assert.equal(verifyPassword("demo1234", afterPassword.password_hash), false);
      assert.ok(!String(afterPassword.password_hash).includes("NewPass123"));
      assert.equal(await activeSessionCount(1), 0, "password change must revoke every active session for the user");
      assert.equal(await activeSessionCount(2), 1, "password change must not revoke other users' sessions");
      assert.equal(await activeSessionCount(3), 1);
      assert.equal((await readUser(2)).password_hash, initialHash);
      assert.equal((await readUser(3)).password_hash, initialHash);

      // Fresh active sessions for the email-change checks.
      await db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, 1, ?, NULL, ?)").bind("hash-a3", future, now).run();
      await db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, 1, ?, NULL, ?)").bind("hash-a4", future, now).run();
      assert.equal(await activeSessionCount(1), 2);

      for (const value of invalidEmails) {
        await reject(security.changeProfileEmail(db, 1, "NewPass123", value), 400, /valid @digipark\\.com\\.au/i);
      }
      assert.equal((await readUser(1)).email, "a@digipark.com.au");
      assert.equal(await activeSessionCount(1), 2);

      await reject(security.changeProfileEmail(db, 1, "wrong-current", "new.a@digipark.com.au"), 400, /incorrect/i);
      await reject(security.changeProfileEmail(db, 1, "NewPass123", "a@digipark.com.au"), 400, /different/i);
      await reject(security.changeProfileEmail(db, 1, "NewPass123", "  A@DigiPark.COM.AU  "), 400, /different/i);
      await reject(security.changeProfileEmail(db, 1, "NewPass123", "  B@DigiPark.com.au  "), 409, /already|in use/i);
      assert.equal((await readUser(1)).email, "a@digipark.com.au");
      assert.equal((await readUser(1)).password_hash, afterPassword.password_hash);
      assert.equal(await activeSessionCount(1), 2, "rejected email changes must not revoke sessions");

      const changed = await security.changeProfileEmail(db, 1, "NewPass123", "  New.A@DigiPark.com.au  ");
      assert.equal(changed.email, "new.a@digipark.com.au");
      assert.doesNotMatch(JSON.stringify(changed), /Demo1234|scrypt\\$|password_hash|token/i);
      const afterEmail = await readUser(1);
      assert.equal(afterEmail.email, "new.a@digipark.com.au", "email must be stored trimmed and lowercase");
      assert.equal(afterEmail.password_hash, afterPassword.password_hash, "email change must not alter the password hash");
      assert.equal(await activeSessionCount(1), 0, "email change must revoke every active session for the user");
      assert.equal(await activeSessionCount(2), 1);
      assert.equal(await activeSessionCount(3), 1);
      const oldLookup = await db.prepare("SELECT id FROM users WHERE lower(email) = lower(?)").bind("a@digipark.com.au").first();
      assert.equal(oldLookup, null, "old email must no longer resolve to an account");
      const newLookup = await db.prepare("SELECT id, password_hash FROM users WHERE lower(email) = lower(?)").bind("new.a@digipark.com.au").first();
      assert.equal(Number(newLookup.id), 1);
      assert.equal(verifyPassword("NewPass123", newLookup.password_hash), true);
      assert.equal(verifyPassword("OldPass123", newLookup.password_hash), false);

      // Managers can change only their own email through the same helper.
      const managerChanged = await security.changeProfileEmail(db, 3, "OldPass123", "Manager2@digipark.com.au");
      assert.equal(managerChanged.email, "manager2@digipark.com.au");
      assert.equal((await readUser(3)).email, "manager2@digipark.com.au");
      assert.equal(await activeSessionCount(3), 0);
      assert.equal(await activeSessionCount(2), 1, "manager email change must not affect other users");

      // Atomicity: a failure in the session-revocation/update batch rolls back the credential change.
      const dHash = hashPassword("OldPass123");
      await db.batch([
        db.prepare("INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at) VALUES (4, ?, ?, 'employee', 1, ?, ?)").bind("d@digipark.com.au", dHash, now, now),
        db.prepare("INSERT INTO employee_profiles (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date, primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days) VALUES (4, 'D', 'User', 'D', '', 'casual', '2026-12-27', 1, 3, 0, 0, 0)"),
        db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, 4, ?, NULL, ?)").bind("hash-d1", future, now),
        db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, 4, ?, NULL, ?)").bind("hash-d2", future, now),
      ]);
      await db.prepare("CREATE TRIGGER fail_session_revoke BEFORE UPDATE ON sessions WHEN NEW.revoked_at IS NOT NULL BEGIN SELECT RAISE(ABORT, 'simulated revoke failure'); END").run();
      await assert.rejects(
        security.changeProfilePassword(db, 4, "OldPass123", "RollbackNew123"),
        /simulated revoke failure|abort|constraint/i,
      );
      await db.prepare("DROP TRIGGER fail_session_revoke").run();
      const dAfterFailedPassword = await readUser(4);
      assert.equal(dAfterFailedPassword.password_hash, dHash, "failed batch must roll back password hash update");
      assert.equal(verifyPassword("OldPass123", dAfterFailedPassword.password_hash), true);
      assert.equal(verifyPassword("RollbackNew123", dAfterFailedPassword.password_hash), false);
      assert.equal(await activeSessionCount(4), 2, "failed batch must roll back session revocation");

      await db.prepare("CREATE TRIGGER fail_user_email BEFORE UPDATE OF email ON users WHEN NEW.email = 'd2@digipark.com.au' BEGIN SELECT RAISE(ABORT, 'simulated email failure'); END").run();
      await assert.rejects(
        security.changeProfileEmail(db, 4, "OldPass123", "d2@digipark.com.au"),
        /simulated email failure|abort|constraint/i,
      );
      await db.prepare("DROP TRIGGER fail_user_email").run();
      const dAfterFailedEmail = await readUser(4);
      assert.equal(dAfterFailedEmail.email, "d@digipark.com.au", "failed batch must roll back email update");
      assert.equal(dAfterFailedEmail.password_hash, dHash);
      assert.equal(await activeSessionCount(4), 2, "failed batch must roll back session revocation");
    `;
    runTsxCheck(code, { label: "AC-47 profile security helper contract", env: { DATABASE_PATH: dbPath } });
  } finally {
    cleanupDir(dir);
  }
});
