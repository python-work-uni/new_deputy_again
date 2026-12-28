/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Browser, type Locator, type Page } from "@playwright/test";
import { loginClient, newClient, type HttpClient } from "./support/http";
import {
  expectJsonContent,
  expectJsonError,
  expectNoInternalLeak,
} from "./support/assertions";
import {
  SEED_MANAGER_EMAIL,
  SEED_PASSWORD,
  STAFF_DEFAULT_PASSWORD,
} from "./support/env";
import { execSql, queryAll, queryOne } from "./support/db";
import { expectNoHorizontalOverflow, signIn, signOutViaUi } from "./support/ui";

// Phase 11 AC-47 / AC-48: confirmed self-service sign-in email and password
// changes with current-password verification, fixed @digipark.com.au domain,
// explicit in-app confirmation dialogs, atomic all-session revocation/cookie
// clearing and redirect to /login; Staff default password Demo1234 (seed stays
// lowercase demo1234) and blank/single-word last-name create/edit/display/search
// on desktop 1280x800 and mobile 390x844.

const SORA = "sora@kestrel.test";
const DESKTOP = { width: 1280, height: 800 };
const MOBILE = { width: 390, height: 844 };

function uniqueSuffix(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function captureAccount(email: string) {
  const user = queryOne("SELECT * FROM users WHERE lower(email) = lower(?)", email);
  if (!user) throw new Error(`Missing account ${email}`);
  const profile = queryOne("SELECT * FROM employee_profiles WHERE user_id = ?", Number(user.id));
  return { user, profile };
}

function restoreAccount(snapshot: { user: Record<string, any>; profile?: Record<string, any> }) {
  const id = Number(snapshot.user.id);
  execSql("DELETE FROM sessions WHERE user_id = ?", id);
  execSql(
    "UPDATE users SET email = ?, password_hash = ?, role = ?, active = ? WHERE id = ?",
    snapshot.user.email,
    snapshot.user.password_hash,
    snapshot.user.role,
    snapshot.user.active,
    id,
  );
  if (snapshot.profile) {
    execSql(
      `UPDATE employee_profiles
          SET first_name = ?, last_name = ?, preferred_name = ?, phone = ?, employment_type = ?,
              start_date = ?, primary_location_id = ?, area_id = ?, hourly_rate_cents = ?,
              annual_leave_days = ?, sick_leave_days = ?
        WHERE user_id = ?`,
      snapshot.profile.first_name,
      snapshot.profile.last_name,
      snapshot.profile.preferred_name,
      snapshot.profile.phone,
      snapshot.profile.employment_type,
      snapshot.profile.start_date,
      snapshot.profile.primary_location_id,
      snapshot.profile.area_id,
      snapshot.profile.hourly_rate_cents,
      snapshot.profile.annual_leave_days,
      snapshot.profile.sick_leave_days,
      id,
    );
  }
}

function deleteAccountById(id: number) {
  execSql("DELETE FROM sessions WHERE user_id = ?", id);
  execSql("DELETE FROM employee_profiles WHERE user_id = ?", id);
  execSql("DELETE FROM users WHERE id = ?", id);
}

async function staffRefs(manager: HttpClient) {
  const locations = expectJsonContent(await manager.get("/api/locations"), 200).locations as Array<
    Record<string, any>
  >;
  const areas = expectJsonContent(await manager.get("/api/areas"), 200).areas as Array<Record<string, any>>;
  return { locations, areas };
}

function staffPayload(
  refs: { locations: Array<Record<string, any>>; areas: Array<Record<string, any>> },
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  const suffix = uniqueSuffix();
  return {
    firstName: "Phase11",
    lastName: "Temp",
    preferredName: "Phase11",
    email: `phase11.temp.${suffix}@kestrel.test`,
    phone: "0400 111 222",
    employmentType: "casual",
    startDate: "2026-12-27",
    primaryLocationId: Number(refs.locations[0].id),
    areaId: Number(refs.areas[0].id),
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    role: "employee",
    ...overrides,
  };
}

async function expectTouchTarget(locator: Locator, label: string, min = 40): Promise<void> {
  await expect(locator, `${label} must be visible`).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `${label} must render`).not.toBeNull();
  expect(box!.height, `${label} touch target height must be >= ${min}px`).toBeGreaterThanOrEqual(min);
}

async function expectDialogFits(dialog: Locator, label: string, viewportWidth: number): Promise<void> {
  await expect(dialog, `${label} must be visible`).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box, `${label} must have a bounding box`).not.toBeNull();
  expect(box!.x, `${label} must not overflow left`).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width, `${label} must fit within ${viewportWidth}px`).toBeLessThanOrEqual(
    viewportWidth + 1,
  );
  expect(box!.y, `${label} must not overflow top`).toBeGreaterThanOrEqual(-1);
}

function expectClearedSessionCookie(setCookies: string[]): void {
  const cleared = setCookies.find(
    (cookie) =>
      /^harbourline_session=;/.test(cookie) &&
      /max-age=0/i.test(cookie) &&
      /path=\//i.test(cookie) &&
      /httponly/i.test(cookie) &&
      /samesite=lax/i.test(cookie),
  );
  expect(cleared, `expected cleared harbourline_session cookie, got: ${setCookies.join(" | ")}`).toBeTruthy();
}

test("AC-47 API: profile email/password endpoints validate, clear cookies and revoke all sessions atomically", async () => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const refs = await staffRefs(manager);
  const suffix = uniqueSuffix();
  const duplicateEmail = `phase11.duplicate.${suffix}@digipark.com.au`;
  let duplicateId: number | null = null;
  const soraSnapshot = captureAccount(SORA);
  const mayaSnapshot = captureAccount(SEED_MANAGER_EMAIL);
  try {
    const duplicateRes = await manager.post("/api/staff", {
      data: staffPayload(refs, {
        firstName: "Duplicate",
        lastName: "Target",
        email: duplicateEmail,
        preferredName: "Duplicate",
      }),
    });
    expect(duplicateRes.status, duplicateRes.text).toBe(201);
    duplicateId = Number(expectJsonContent(duplicateRes, 201).staff.id);

    const anon = newClient();
    expectJsonError(
      await anon.post("/api/profile/email", {
        data: { currentPassword: SEED_PASSWORD, email: `anon.${suffix}@digipark.com.au` },
      }),
      401,
    );
    expectJsonError(
      await anon.post("/api/profile/password", {
        data: { currentPassword: SEED_PASSWORD, newPassword: "newpass1234" },
      }),
      401,
    );

    const sora = await loginClient(SORA, SEED_PASSWORD);
    const soraOther = await loginClient(SORA, SEED_PASSWORD);
    const owen = await loginClient("owen@kestrel.test", SEED_PASSWORD);
    const soraRow = queryOne("SELECT id, email, password_hash FROM users WHERE email = ?", SORA)!;
    const originalHash = String(soraRow.password_hash);

    // Password validation / unknown fields / wrong current password, no writes.
    expectJsonError(
      await sora.post("/api/profile/password", {
        data: { currentPassword: SEED_PASSWORD, newPassword: "newpass1234", extra: true },
      }),
      400,
    );
    expectJsonError(
      await sora.post("/api/profile/password", {
        data: { currentPassword: "", newPassword: "newpass1234" },
      }),
      400,
    );
    expectJsonError(
      await sora.post("/api/profile/password", {
        data: { currentPassword: SEED_PASSWORD, newPassword: "short" },
      }),
      400,
    );
    expectJsonError(
      await sora.post("/api/profile/password", {
        data: { currentPassword: "wrong-current-password", newPassword: "newpass1234" },
      }),
      400,
    );
    expect(queryOne("SELECT password_hash FROM users WHERE id = ?", Number(soraRow.id))!.password_hash).toBe(
      originalHash,
    );
    expect((await sora.get("/api/profile")).status).toBe(200);
    expect((await soraOther.get("/api/profile")).status).toBe(200);
    expect((await newClient().login(SORA, "newpass1234")).status).toBe(401);

    // Preferred name/phone PATCH stays non-signing-out.
    const prefPatch = await sora.patch("/api/profile", {
      data: { preferredName: "Sora Phase11", phone: "0400 000 111" },
    });
    expect(prefPatch.status, prefPatch.text).toBe(200);
    expect((await sora.get("/api/profile")).status).toBe(200);
    expect((await soraOther.get("/api/profile")).status).toBe(200);

    const passwordChange = await sora.post("/api/profile/password", {
      data: { currentPassword: SEED_PASSWORD, newPassword: "newpass1234" },
    });
    expect(passwordChange.status, passwordChange.text).toBe(200);
    expect(expectJsonContent(passwordChange, 200).ok).toBe(true);
    expectNoInternalLeak(passwordChange.text, [SEED_PASSWORD, "newpass1234"]);
    expect(passwordChange.text).not.toContain("Demo1234");
    expectClearedSessionCookie(passwordChange.setCookies);
    expectJsonError(await sora.get("/api/profile"), 401);
    expectJsonError(await soraOther.get("/api/profile"), 401);
    expect((await owen.get("/api/profile")).status).toBe(200);
    expectJsonError(await newClient().login(SORA, SEED_PASSWORD), 401);
    expect(
      queryAll("SELECT id FROM sessions WHERE user_id = ? AND revoked_at IS NULL", Number(soraRow.id)),
    ).toHaveLength(0);
    expect((await newClient().login(SORA, "newpass1234")).status).toBe(200);

    // Non-auth profile edits still do not revoke sessions.
    const soraNew1 = await loginClient(SORA, "newpass1234");
    const soraNew2 = await loginClient(SORA, "newpass1234");
    const prefAfter = await soraNew1.patch("/api/profile", {
      data: { preferredName: "Sora Still", phone: "0400 000 222" },
    });
    expect(prefAfter.status, prefAfter.text).toBe(200);
    expect((await soraNew1.get("/api/profile")).status).toBe(200);
    expect((await soraNew2.get("/api/profile")).status).toBe(200);

    // Email API validation, domain, uniqueness, unknown fields and wrong current password.
    expectJsonError(
      await soraNew1.post("/api/profile/email", {
        data: { currentPassword: "newpass1234", email: `phase11.${suffix}@digipark.com.au`, userId: 1 },
      }),
      400,
    );
    expectJsonError(
      await soraNew1.post("/api/profile/email", { data: { currentPassword: "newpass1234" } }),
      400,
    );
    expectJsonError(
      await soraNew1.post("/api/profile/email", {
        data: { currentPassword: "wrong-current-password", email: `phase11.${suffix}@digipark.com.au` },
      }),
      400,
    );
    const invalidEmails = [
      "",
      "not-an-email",
      "user@gmail.com",
      "user@digipark.com",
      "user@digipark.com.au.evil",
      "user@sub.digipark.com.au",
      "user@evil-digipark.com.au",
      ".bad@digipark.com.au",
      "bad..name@digipark.com.au",
      "bad name@digipark.com.au",
      "user@@digipark.com.au",
    ];
    for (const email of invalidEmails) {
      expectJsonError(
        await soraNew1.post("/api/profile/email", {
          data: { currentPassword: "newpass1234", email },
        }),
        400,
      );
    }
    expectJsonError(
      await soraNew1.post("/api/profile/email", {
        data: { currentPassword: "newpass1234", email: "  SORA@Kestrel.test  " },
      }),
      400,
    );
    expectJsonError(
      await soraNew1.post("/api/profile/email", {
        data: { currentPassword: "newpass1234", email: duplicateEmail.toUpperCase() },
      }),
      409,
    );
    expect(queryOne("SELECT email FROM users WHERE id = ?", Number(soraRow.id))!.email).toBe(SORA);
    expect((await soraNew1.get("/api/profile")).status).toBe(200);
    expect((await soraNew2.get("/api/profile")).status).toBe(200);

    const newLocal = `sora.phase11.${suffix}`.toLowerCase();
    const newEmail = `${newLocal}@digipark.com.au`;
    const emailChange = await soraNew1.post("/api/profile/email", {
      data: {
        currentPassword: "newpass1234",
        email: `  ${newLocal.toUpperCase()}@DigiPark.com.AU  `,
      },
    });
    expect(emailChange.status, emailChange.text).toBe(200);
    expect(expectJsonContent(emailChange, 200).ok).toBe(true);
    expectNoInternalLeak(emailChange.text, ["newpass1234", SEED_PASSWORD]);
    expect(emailChange.text).not.toContain("Demo1234");
    expectClearedSessionCookie(emailChange.setCookies);
    expectJsonError(await soraNew1.get("/api/profile"), 401);
    expectJsonError(await soraNew2.get("/api/profile"), 401);
    expect((await owen.get("/api/profile")).status).toBe(200);
    expectJsonError(await newClient().login(SORA, "newpass1234"), 401);
    expect(
      queryAll("SELECT id FROM sessions WHERE user_id = ? AND revoked_at IS NULL", Number(soraRow.id)),
    ).toHaveLength(0);
    expect(queryOne("SELECT email FROM users WHERE id = ?", Number(soraRow.id))!.email).toBe(newEmail);
    expect((await newClient().login(newEmail, "newpass1234")).status).toBe(200);

    // Manager accounts can change only their own sign-in email too.
    const maya = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
    const mayaLocal = `maya.phase11.${suffix}`.toLowerCase();
    const mayaEmail = `${mayaLocal}@digipark.com.au`;
    const mayaChange = await maya.post("/api/profile/email", {
      data: { currentPassword: SEED_PASSWORD, email: mayaEmail },
    });
    expect(mayaChange.status, mayaChange.text).toBe(200);
    expectJsonError(await maya.get("/api/profile"), 401);
    expect((await newClient().login(mayaEmail, SEED_PASSWORD)).status).toBe(200);
    expectJsonError(await newClient().login(SEED_MANAGER_EMAIL, SEED_PASSWORD), 401);
  } finally {
    restoreAccount(soraSnapshot);
    restoreAccount(mayaSnapshot);
    if (duplicateId !== null) deleteAccountById(duplicateId);
  }
});

async function runProfileSecurityUi(
  page: Page,
  browser: Browser,
  viewport: { width: number; height: number },
  label: string,
): Promise<void> {
  const suffix = uniqueSuffix();
  const snapshot = captureAccount(SORA);
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const refs = await staffRefs(manager);
  let duplicateId: number | null = null;
  let otherContext: Awaited<ReturnType<Browser["newContext"]>> | null = null;
  try {
    const duplicateRes = await manager.post("/api/staff", {
      data: staffPayload(refs, {
        firstName: "Duplicate",
        lastName: "UiTarget",
        preferredName: "Duplicate",
        email: `phase11.uidup.${suffix}@digipark.com.au`,
      }),
    });
    expect(duplicateRes.status, duplicateRes.text).toBe(201);
    const duplicateStaff = expectJsonContent(duplicateRes, 201).staff;
    duplicateId = Number(duplicateStaff.id);
    const duplicateLocal = String(duplicateStaff.email).split("@")[0];

    await page.setViewportSize(viewport);
    await signIn(page, SORA, SEED_PASSWORD);
    await page.goto("/profile");
    const root = page.locator('[data-testid="deputy-profile"]');
    await expect(root).toBeVisible();
    await expectNoHorizontalOverflow(page, `${label} /profile initial`);

    await expect(root.getByRole("heading", { name: /^Change sign-in email$/i })).toBeVisible();
    const emailForm = root.locator('[data-testid="profile-email-form"]');
    await expect(emailForm).toBeVisible();
    const emailInput = root.getByLabel(/^New sign-in email$/i);
    await expect(emailInput).toBeVisible();
    await expect(emailInput).toHaveValue("sora");
    const domainSuffix = root.locator('[data-testid="profile-email-domain"]');
    await expect(domainSuffix).toBeVisible();
    await expect(domainSuffix).toHaveText("@digipark.com.au");
    const emailCurrentPassword = emailForm.getByLabel(/^Confirm current password$/i);
    await expect(emailCurrentPassword).toBeVisible();
    const emailSubmit = emailForm.getByRole("button", { name: /^Change sign-in email$/i });
    await expect(emailSubmit).toBeVisible();

    const passwordCurrent = root.getByLabel(/^Current password$/i);
    const newPassword = root.getByLabel(/^New password$/i);
    const changePassword = root.getByRole("button", { name: /^Change password$/i });
    await expect(passwordCurrent).toBeVisible();
    await expect(newPassword).toBeVisible();
    await expect(changePassword).toBeVisible();

    if (viewport.width <= 390) {
      for (const [locator, name] of [
        [emailInput, "New sign-in email input"],
        [emailCurrentPassword, "Confirm current password input"],
        [emailSubmit, "Change sign-in email button"],
        [passwordCurrent, "Current password input"],
        [newPassword, "New password input"],
        [changePassword, "Change password button"],
      ] as const) {
        await expectTouchTarget(locator, `${label} ${name}`);
      }
    }

    // Password change: Cancel sends no mutation.
    let passwordRequests = 0;
    const countPassword = (request: { method(): string; url(): string }) => {
      if (request.method() === "POST" && new URL(request.url()).pathname === "/api/profile/password") {
        passwordRequests += 1;
      }
    };
    page.on("request", countPassword);
    await passwordCurrent.fill(SEED_PASSWORD);
    await newPassword.fill("newpass1234");
    await changePassword.click();
    const passwordDialog = page.getByRole("dialog", { name: /^Change password$/i });
    await expect(passwordDialog).toBeVisible();
    await expect(passwordDialog).toContainText(/all (?:active )?sessions|all sessions|all devices|every session|sign out|signed out/i);
    await expect(passwordDialog.getByRole("button", { name: /^Cancel$/i })).toBeVisible();
    await expect(passwordDialog.getByRole("button", { name: /^Confirm$/i })).toBeVisible();
    if (viewport.width <= 390) {
      await expectDialogFits(passwordDialog, `${label} password dialog`, viewport.width);
      await expectTouchTarget(
        passwordDialog.getByRole("button", { name: /^Cancel$/i }),
        `${label} password dialog Cancel`,
      );
      await expectTouchTarget(
        passwordDialog.getByRole("button", { name: /^Confirm$/i }),
        `${label} password dialog Confirm`,
      );
    }
    await passwordDialog.getByRole("button", { name: /^Cancel$/i }).click();
    await expect(passwordDialog).toBeHidden();
    await page.waitForTimeout(200);
    expect(passwordRequests, "Cancel must not send a password mutation").toBe(0);
    expect((await newClient().login(SORA, "newpass1234")).status).toBe(401);
    page.off("request", countPassword);

    // Wrong current password: confirmation sends, alert shown, no change.
    await passwordCurrent.fill("wrong-current-password");
    await newPassword.fill("newpass1234");
    await changePassword.click();
    await expect(passwordDialog).toBeVisible();
    await Promise.all([
      page.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === "/api/profile/password" &&
          res.request().method() === "POST" &&
          res.status() === 400,
      ),
      passwordDialog.getByRole("button", { name: /^Confirm$/i }).click(),
    ]);
    await expect(page.getByRole("alert").filter({ hasText: /incorrect|current password/i }).first()).toBeVisible();
    expect((await newClient().login(SORA, "newpass1234")).status).toBe(401);

    // Valid password change: confirm -> redirect /login, cookie cleared, all sessions revoked.
    await passwordCurrent.fill(SEED_PASSWORD);
    await newPassword.fill("newpass1234");
    await changePassword.click();
    await expect(passwordDialog).toBeVisible();
    await Promise.all([
      page.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === "/api/profile/password" &&
          res.request().method() === "POST" &&
          res.status() === 200,
      ),
      passwordDialog.getByRole("button", { name: /^Confirm$/i }).click(),
    ]);
    await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
    const cookiesAfterPassword = await page.context().cookies();
    expect(
      cookiesAfterPassword.some(
        (cookie) => cookie.name === "harbourline_session" && cookie.value !== "",
      ),
    ).toBe(false);
    expect((await newClient().login(SORA, SEED_PASSWORD)).status).toBe(401);
    expect((await newClient().login(SORA, "newpass1234")).status).toBe(200);

    // Second browser context + second API session for email change invalidation proof.
    await signIn(page, SORA, "newpass1234");
    otherContext = await browser.newContext({ viewport });
    const otherPage = await otherContext.newPage();
    await signIn(otherPage, SORA, "newpass1234");
    const otherApiSession = await loginClient(SORA, "newpass1234");

    await page.goto("/profile");
    await expect(root).toBeVisible();
    await expectNoHorizontalOverflow(page, `${label} /profile after password change`);

    let emailRequests = 0;
    const countEmail = (request: { method(): string; url(): string }) => {
      if (request.method() === "POST" && new URL(request.url()).pathname === "/api/profile/email") {
        emailRequests += 1;
      }
    };
    page.on("request", countEmail);
    const emailDialog = page.getByRole("dialog", { name: /^Change sign-in email$/i });

    // Invalid/external local part is reported with role=alert and sends no request.
    await emailInput.fill("someone@example.com");
    await emailCurrentPassword.fill("newpass1234");
    await emailSubmit.click();
    await expect(page.getByRole("alert").filter({ hasText: /valid|@digipark\.com\.au/i }).first()).toBeVisible();
    await expect(emailDialog).toHaveCount(0);
    expect(emailRequests, "invalid local part must not send an email mutation").toBe(0);

    // Cancel sends no mutation.
    const cancelLocal = `cancel.${suffix}`.toLowerCase();
    await emailInput.fill(cancelLocal);
    await emailCurrentPassword.fill("newpass1234");
    await emailSubmit.click();
    await expect(emailDialog).toBeVisible();
    await expect(emailDialog).toContainText(/all (?:active )?sessions|all sessions|all devices|every session|sign out|signed out/i);
    await expect(emailDialog.getByRole("button", { name: /^Cancel$/i })).toBeVisible();
    await expect(emailDialog.getByRole("button", { name: /^Confirm$/i })).toBeVisible();
    if (viewport.width <= 390) {
      await expectDialogFits(emailDialog, `${label} email dialog`, viewport.width);
      await expectTouchTarget(
        emailDialog.getByRole("button", { name: /^Cancel$/i }),
        `${label} email dialog Cancel`,
      );
      await expectTouchTarget(
        emailDialog.getByRole("button", { name: /^Confirm$/i }),
        `${label} email dialog Confirm`,
      );
    }
    const requestsBeforeCancel = emailRequests;
    await emailDialog.getByRole("button", { name: /^Cancel$/i }).click();
    await expect(emailDialog).toBeHidden();
    await page.waitForTimeout(200);
    expect(emailRequests, "Cancel must not send an email mutation").toBe(requestsBeforeCancel);
    expect(queryOne("SELECT email FROM users WHERE id = ?", Number(snapshot.user.id))!.email).toBe(SORA);
    expect((await otherApiSession.get("/api/profile")).status).toBe(200);

    // Duplicate email returns a visible role=alert and leaves the account/session intact.
    await emailInput.fill(duplicateLocal);
    await emailCurrentPassword.fill("newpass1234");
    await emailSubmit.click();
    await expect(emailDialog).toBeVisible();
    await Promise.all([
      page.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === "/api/profile/email" &&
          res.request().method() === "POST" &&
          res.status() === 409,
      ),
      emailDialog.getByRole("button", { name: /^Confirm$/i }).click(),
    ]);
    await expect(page.getByRole("alert").filter({ hasText: /already|in use|exists/i }).first()).toBeVisible();
    expect(queryOne("SELECT email FROM users WHERE id = ?", Number(snapshot.user.id))!.email).toBe(SORA);
    expect((await otherApiSession.get("/api/profile")).status).toBe(200);
    page.off("request", countEmail);

    // Valid email change: confirm -> redirect /login, cookie cleared, all sessions invalidated.
    const newLocal = `sora.phase11.${suffix}`.toLowerCase();
    const newEmail = `${newLocal}@digipark.com.au`;
    await emailInput.fill(newLocal.toUpperCase());
    await emailCurrentPassword.fill("newpass1234");
    await emailSubmit.click();
    await expect(emailDialog).toBeVisible();
    await Promise.all([
      page.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === "/api/profile/email" &&
          res.request().method() === "POST" &&
          res.status() === 200,
      ),
      emailDialog.getByRole("button", { name: /^Confirm$/i }).click(),
    ]);
    await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
    const cookiesAfterEmail = await page.context().cookies();
    expect(
      cookiesAfterEmail.some(
        (cookie) => cookie.name === "harbourline_session" && cookie.value !== "",
      ),
    ).toBe(false);
    expectJsonError(await newClient().login(SORA, "newpass1234"), 401);
    expect((await newClient().login(newEmail, "newpass1234")).status).toBe(200);
    expect(queryOne("SELECT email FROM users WHERE id = ?", Number(snapshot.user.id))!.email).toBe(newEmail);
    expectJsonError(await otherApiSession.get("/api/profile"), 401);
    await otherPage.goto("/profile");
    await expect(otherPage).toHaveURL(/\/login(?:\?.*)?$/);
    await expect(otherPage.locator('[data-testid="deputy-profile"]')).toHaveCount(0);
    await expectNoHorizontalOverflow(page, `${label} /login after credential change`);
  } finally {
    if (otherContext) await otherContext.close().catch(() => undefined);
    restoreAccount(snapshot);
    if (duplicateId !== null) deleteAccountById(duplicateId);
  }
}

test("AC-47 UI desktop 1280x800: confirmed password/email change, cancel, alerts and all-session sign-out", async ({
  page,
  browser,
}) => {
  await runProfileSecurityUi(page, browser, DESKTOP, "desktop");
});

test("AC-47 UI mobile 390x844: confirmed password/email change, dialogs, touch targets and no overflow", async ({
  page,
  browser,
}) => {
  await runProfileSecurityUi(page, browser, MOBILE, "mobile");
});

test("AC-48 API: blank/omitted last names, Demo1234 new-staff default vs seed demo1234 and retained validation/RBAC", async () => {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const employee = await loginClient("owen@kestrel.test", SEED_PASSWORD);
  const refs = await staffRefs(manager);
  const suffix = uniqueSuffix();
  const createdIds: number[] = [];
  try {
    expect((await newClient().login("owen@kestrel.test", SEED_PASSWORD)).status).toBe(200);
    expect((await newClient().login("owen@kestrel.test", STAFF_DEFAULT_PASSWORD)).status).toBe(401);

    const elleEmail = `phase11.elle.${suffix}@kestrel.test`;
    const elleRes = await manager.post("/api/staff", {
      data: staffPayload(refs, { firstName: "Elle", lastName: "", preferredName: "Elle", email: elleEmail }),
    });
    expect(elleRes.status, elleRes.text).toBe(201);
    const elle = expectJsonContent(elleRes, 201).staff;
    createdIds.push(Number(elle.id));
    expect(elle.firstName).toBe("Elle");
    expect(elle.lastName).toBe("");
    expect(elleRes.text).not.toMatch(/Demo1234|demo1234|scrypt\$|password_hash|passwordHash/i);
    expect((await newClient().login(elleEmail, STAFF_DEFAULT_PASSWORD)).status).toBe(200);
    expect((await newClient().login(elleEmail, SEED_PASSWORD)).status).toBe(401);

    const digiEmail = `phase11.digipark.${suffix}@kestrel.test`;
    const digiPayload = staffPayload(refs, {
      firstName: "DigiPark",
      preferredName: "DigiPark",
      email: digiEmail,
    });
    delete digiPayload.lastName;
    const digiRes = await manager.post("/api/staff", { data: digiPayload });
    expect(digiRes.status, digiRes.text).toBe(201);
    const digi = expectJsonContent(digiRes, 201).staff;
    createdIds.push(Number(digi.id));
    expect(digi.firstName).toBe("DigiPark");
    expect(digi.lastName).toBe("");

    const ryanEmail = `phase11.ryan.${suffix}@kestrel.test`;
    const ryanRes = await manager.post("/api/staff", {
      data: staffPayload(refs, { firstName: "RYAN", lastName: "   ", preferredName: "RYAN", email: ryanEmail }),
    });
    expect(ryanRes.status, ryanRes.text).toBe(201);
    const ryan = expectJsonContent(ryanRes, 201).staff;
    createdIds.push(Number(ryan.id));
    expect(ryan.firstName).toBe("RYAN");
    expect(ryan.lastName).toBe("");

    // Non-empty firstName and existing validation/RBAC remain enforced.
    expectJsonError(
      await manager.post("/api/staff", {
        data: staffPayload(refs, { firstName: "", lastName: "", email: `phase11.noname.${suffix}@kestrel.test` }),
      }),
      400,
    );
    expectJsonError(
      await manager.post("/api/staff", {
        data: staffPayload(refs, { firstName: "Neg", lastName: "", hourlyRateCents: -1 }),
      }),
      400,
    );
    expectJsonError(
      await manager.post("/api/staff", {
        data: staffPayload(refs, { firstName: "Dup", lastName: "", email: elleEmail.toUpperCase() }),
      }),
      409,
    );
    expectJsonError(
      await employee.post("/api/staff", { data: staffPayload(refs, { firstName: "Rb", lastName: "" }) }),
      403,
    );
    expectJsonError(
      await employee.patch(`/api/staff/${Number(elle.id)}`, { data: { lastName: "Hacked" } }),
      403,
    );

    // PATCH without lastName leaves it unchanged; PATCH with blank lastName sets "".
    const keepRes = await manager.patch(`/api/staff/${Number(digi.id)}`, { data: { preferredName: "Digi" } });
    const kept = expectJsonContent(keepRes, 200).staff;
    expect(kept.lastName).toBe("");
    expect(kept.firstName).toBe("DigiPark");
    const clearRes = await manager.patch(`/api/staff/${Number(elle.id)}`, {
      data: { lastName: "TemporarySurname" },
    });
    expect(expectJsonContent(clearRes, 200).staff.lastName).toBe("TemporarySurname");
    const clearedRes = await manager.patch(`/api/staff/${Number(elle.id)}`, { data: { lastName: "" } });
    const cleared = expectJsonContent(clearedRes, 200).staff;
    expect(cleared.lastName).toBe("");
    expect(cleared.firstName).toBe("Elle");
  } finally {
    for (const id of createdIds) deleteAccountById(id);
  }
});

async function runBlankLastNameUi(
  page: Page,
  viewport: { width: number; height: number },
  label: string,
): Promise<void> {
  const manager = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
  const refs = await staffRefs(manager);
  const suffix = uniqueSuffix();
  const createdIds: number[] = [];
  const elleEmail = `phase11.ui.elle.${suffix}@kestrel.test`;
  const digiEmail = `phase11.ui.digipark.${suffix}@kestrel.test`;
  const ryanEmail = `phase11.ui.ryan.${suffix}@kestrel.test`;
  try {
    await page.setViewportSize(viewport);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await page.goto("/staff");
    const root = page.locator('[data-testid="deputy-staff"]');
    await expect(root).toBeVisible();
    await expectNoHorizontalOverflow(page, `${label} /staff initial`);

    // Create a single-word staff through the UI with a blank last name.
    await page.getByRole("button", { name: /^add staff$/i }).click();
    const firstName = page.getByLabel(/^first name$/i);
    const lastName = page.getByLabel(/^last name$/i);
    const save = page.getByRole("button", { name: /^save$/i });
    await expect(firstName).toBeVisible();
    if (viewport.width <= 390) {
      await expectTouchTarget(firstName, `${label} First name input`);
      await expectTouchTarget(lastName, `${label} Last name input`);
    }
    await firstName.fill("Elle");
    await lastName.fill("");
    await page.getByLabel(/^preferred name$/i).fill("Elle");
    await page.getByLabel(/^email$/i).fill(elleEmail);
    await page.getByLabel(/^phone$/i).fill("0400 555 777");
    await page.getByLabel(/employment type/i).selectOption("casual");
    await page.getByLabel(/start date/i).fill("2026-12-27");
    await page.getByLabel(/primary location/i).selectOption({ label: "Kestrel Pavilion" });
    await page.getByLabel(/^area$/i).selectOption({ label: "Reception and 7D Cinema" });
    await page.getByLabel(/hourly rate/i).fill("0");
    await page.getByLabel(/annual leave/i).fill("0");
    await page.getByLabel(/sick leave/i).fill("0");
    const roleField = page.getByLabel(/^role$/i);
    if (await roleField.count()) await roleField.selectOption("employee");
    if (viewport.width <= 390) await expectTouchTarget(save, `${label} Save staff`);
    const [createResponse] = await Promise.all([
      page.waitForResponse(
        (res) => new URL(res.url()).pathname === "/api/staff" && res.request().method() === "POST",
      ),
      save.click(),
    ]);
    expect(createResponse.status(), "blank last-name staff creation must succeed with 201").toBe(201);
    const createText = await createResponse.text();
    expect(createText).not.toMatch(/Demo1234|demo1234|scrypt\$|password_hash|passwordHash/i);
    await expect(page.getByRole("status").filter({ hasText: /saved|added|created/i }).first()).toBeVisible();
    const createdList = expectJsonContent(await manager.get(`/api/staff?q=${encodeURIComponent(elleEmail)}`), 200)
      .staff as Array<Record<string, any>>;
    expect(createdList).toHaveLength(1);
    expect(createdList[0].firstName).toBe("Elle");
    expect(createdList[0].lastName).toBe("");
    const elleId = Number(createdList[0].id);
    createdIds.push(elleId);

    // New staff signs in with exact Demo1234; seed accounts keep lowercase demo1234.
    expect((await newClient().login(elleEmail, STAFF_DEFAULT_PASSWORD)).status).toBe(200);
    expect((await newClient().login(elleEmail, SEED_PASSWORD)).status).toBe(401);

    // Create additional single-word accounts via API (omitted/blank/whitespace last name).
    const digiPayload = staffPayload(refs, { firstName: "DigiPark", preferredName: "DigiPark", email: digiEmail });
    delete digiPayload.lastName;
    const digiRes = await manager.post("/api/staff", { data: digiPayload });
    expect(digiRes.status, digiRes.text).toBe(201);
    const digi = expectJsonContent(digiRes, 201).staff;
    createdIds.push(Number(digi.id));
    expect(digi.lastName).toBe("");
    const ryanRes = await manager.post("/api/staff", {
      data: staffPayload(refs, { firstName: "RYAN", lastName: "   ", preferredName: "RYAN", email: ryanEmail }),
    });
    expect(ryanRes.status, ryanRes.text).toBe(201);
    const ryan = expectJsonContent(ryanRes, 201).staff;
    createdIds.push(Number(ryan.id));
    expect(ryan.lastName).toBe("");

    const staffContainer = (email: string) =>
      viewport.width <= 390
        ? root.locator('[data-testid="staff-card"]').filter({ hasText: email }).first()
        : page.locator("table tbody tr").filter({ hasText: email }).first();
    const staffName = (email: string) => staffContainer(email).locator('[data-testid="staff-name"]').first();

    for (const [email, expectedName] of [
      [elleEmail, "Elle"],
      [digiEmail, "DigiPark"],
      [ryanEmail, "RYAN"],
    ] as const) {
      await expect(staffContainer(email), `${label} staff row/card for ${email}`).toBeVisible();
      const nameEl = staffName(email);
      await expect(nameEl, `${label} staff-name for ${expectedName}`).toBeVisible();
      expect(await nameEl.textContent(), `${label} display name must be trimmed`).toBe(expectedName);
      const cardBox = await staffContainer(email).boundingBox();
      expect(cardBox, `${label} staff row/card must render`).not.toBeNull();
      expect(cardBox!.x, `${label} staff row/card must not overflow left`).toBeGreaterThanOrEqual(-1);
      expect(
        cardBox!.x + cardBox!.width,
        `${label} staff row/card must fit viewport width`,
      ).toBeLessThanOrEqual(viewport.width + 1);
    }

    // Search finds single-word names cleanly.
    const search = page.getByLabel(/^search staff$/i);
    if (viewport.width <= 390) await expectTouchTarget(search, `${label} Search staff`);
    await search.fill("Elle");
    await expect(staffContainer(elleEmail)).toBeVisible();
    const elleName = staffName(elleEmail);
    expect(await elleName.textContent()).toBe("Elle");
    await search.fill("DigiPark");
    await expect(staffContainer(digiEmail)).toBeVisible();
    expect(await staffName(digiEmail).textContent()).toBe("DigiPark");
    await search.fill("RYAN");
    await expect(staffContainer(ryanEmail)).toBeVisible();
    expect(await staffName(ryanEmail).textContent()).toBe("RYAN");
    await search.fill("");

    // Edit the single-word staff without a last name and save cleanly.
    const elleRow = staffContainer(elleEmail);
    const editButton = elleRow.getByRole("button", { name: /^edit$/i });
    if (viewport.width <= 390) await expectTouchTarget(editButton, `${label} Edit staff`);
    await editButton.click();
    await expect(page.getByRole("heading", { name: /^edit staff$/i })).toBeVisible();
    await expect(page.getByLabel(/^last name$/i)).toHaveValue("");
    await page.getByLabel(/^preferred name$/i).fill("Elle Updated");
    const [editResponse] = await Promise.all([
      page.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === `/api/staff/${elleId}` &&
          res.request().method() === "PATCH",
      ),
      page.getByRole("button", { name: /^save$/i }).click(),
    ]);
    expect(editResponse.status(), "blank last-name staff edit must succeed with 200").toBe(200);
    await expect(page.getByRole("status").filter({ hasText: /saved|updated|created/i }).first()).toBeVisible();
    const edited = expectJsonContent(await manager.get(`/api/staff/${elleId}`), 200).staff;
    expect(edited.firstName).toBe("Elle");
    expect(edited.lastName).toBe("");
    expect(edited.preferredName).toBe("Elle Updated");
    expect(await staffName(elleEmail).textContent()).toBe("Elle");

    // Deactivate prompt uses the trimmed single-word name (no stray space before "?").
    const dialogPromise = page.waitForEvent("dialog");
    await elleRow.getByRole("button", { name: /^deactivate$/i }).click();
    const prompt = await dialogPromise;
    expect(prompt.message()).toBe("Deactivate Elle? They will no longer be able to sign in.");
    await prompt.dismiss();
    expect(expectJsonContent(await manager.get(`/api/staff/${elleId}`), 200).staff.active).toBe(true);

    // Single-word account profile display trims cleanly and new staff password works.
    await signOutViaUi(page);
    await signIn(page, elleEmail, STAFF_DEFAULT_PASSWORD);
    await page.goto("/profile");
    const profileRoot = page.locator('[data-testid="deputy-profile"]');
    await expect(profileRoot).toBeVisible();
    const displayName = profileRoot.locator('[data-testid="profile-display-name"]');
    await expect(displayName).toBeVisible();
    expect(await displayName.textContent()).toBe("Elle");
    await expectNoHorizontalOverflow(page, `${label} /profile single-word account`);
  } finally {
    for (const id of createdIds) deleteAccountById(id);
  }
}

test("AC-48 UI desktop 1280x800: blank last-name create/edit/search/display, trimmed profile name and Demo1234 login", async ({
  page,
}) => {
  await runBlankLastNameUi(page, DESKTOP, "desktop");
});

test("AC-48 UI mobile 390x844: blank last-name Deputy cards, touch targets, no overflow and Demo1234 login", async ({
  page,
}) => {
  await runBlankLastNameUi(page, MOBILE, "mobile");
});
