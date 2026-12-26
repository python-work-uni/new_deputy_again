import { test, expect } from "@playwright/test";
import { employeeClient, managerClient } from "./support/phase2";
import { newClient } from "./support/http";
import { expectJsonError, expectRedirectToLogin } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, openAccountMenu, signIn } from "./support/ui";

// AC-3 / AC-33 / AC-35: Phase 2 routes and APIs require authentication, the
// Account menu exposes Leave/Availability to both roles, and new pages load
// without horizontal overflow at desktop and 390px viewports.

test("AC-3: Phase 2 pages redirect unauthenticated visitors and APIs return 401 JSON", async () => {
  const anon = newClient();
  for (const route of ["/schedule", "/calendar", "/availability", "/leave", "/notifications"]) {
    expectRedirectToLogin(await anon.get(route));
  }
  const endpoints: Array<[string, string, unknown?]> = [
    ["GET", "/api/schedule?weekStart=2027-01-04"],
    ["GET", "/api/calendar?weekStart=2027-01-04"],
    ["POST", "/api/shifts", {}],
    ["PATCH", "/api/shifts/1", {}],
    ["DELETE", "/api/shifts/1"],
    ["POST", "/api/shifts/1/publish", {}],
    ["POST", "/api/shifts/1/unpublish", {}],
    ["POST", "/api/shifts/1/duplicate", {}],
    ["POST", "/api/shifts/publish-all", { weekStart: "2027-01-04" }],
    ["GET", "/api/open-shifts?weekStart=2027-01-04"],
    ["POST", "/api/open-shifts/1/requests", {}],
    ["GET", "/api/open-shifts/1/requests"],
    ["POST", "/api/open-shifts/1/assign", { employeeId: 1 }],
    ["GET", "/api/availability"],
    ["PUT", "/api/availability/weekly", { weekly: [] }],
    ["POST", "/api/availability/date-blocks", { date: "2027-01-04" }],
    ["DELETE", "/api/availability/date-blocks/1"],
    ["GET", "/api/leave"],
    ["POST", "/api/leave", { type: "annual", startDate: "2027-01-04", endDate: "2027-01-04", reason: "x" }],
    ["POST", "/api/leave/1/approve", {}],
    ["POST", "/api/leave/1/decline", {}],
    ["POST", "/api/leave/1/cancel", {}],
    ["GET", "/api/shift-offers"],
    ["POST", "/api/shift-offers", { shiftId: 1, targetType: "location" }],
    ["POST", "/api/shift-offers/1/accept", {}],
    ["POST", "/api/shift-offers/1/withdraw", {}],
    ["POST", "/api/shift-offers/1/approve", {}],
    ["POST", "/api/shift-offers/1/decline", {}],
    ["GET", "/api/shift-swaps"],
    ["POST", "/api/shift-swaps", { requesterShiftId: 1, targetShiftId: 2 }],
    ["POST", "/api/shift-swaps/1/accept", {}],
    ["POST", "/api/shift-swaps/1/decline", {}],
    ["POST", "/api/shift-swaps/1/withdraw", {}],
    ["POST", "/api/shift-swaps/1/approve", {}],
    ["GET", "/api/notifications"],
    ["GET", "/api/notifications/unread-count"],
    ["POST", "/api/notifications/1/read", {}],
    ["POST", "/api/notifications/read-all", {}],
  ];
  for (const [method, path, data] of endpoints) {
    expectJsonError(await anon.request(method, path, { data }), 401);
  }
  // The seeded manager/employee sessions still authenticate against the same endpoints.
  expect((await managerClient()).cookie("harbourline_session")).toBeTruthy();
  expect((await employeeClient("owen@kestrel.test")).cookie("harbourline_session")).toBeTruthy();
});

test("AC-3 / AC-35: Account menu exposes Leave and Availability for both roles; Phase 2 pages load without overflow", async ({
  page,
}) => {
  for (const email of ["maya@kestrel.test", "owen@kestrel.test"]) {
    await page.context().clearCookies();
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, email, SEED_PASSWORD);

    await openAccountMenu(page);
    const leaveLink = page.getByRole("link", { name: /^leave$/i });
    const availabilityLink = page.getByRole("link", { name: /^availability$/i });
    await expect(leaveLink).toBeVisible();
    await expect(availabilityLink).toBeVisible();
    await leaveLink.click();
    await expect(page).toHaveURL(/\/leave(?:\?.*)?$/);
    await expect(page.locator("h1").first()).toContainText(/leave/i);

    await page.goto("/home");
    await openAccountMenu(page);
    await page.getByRole("link", { name: /^availability$/i }).click();
    await expect(page).toHaveURL(/\/availability(?:\?.*)?$/);
    await expect(page.locator("h1").first()).toContainText(/availability/i);

    await page.goto("/notifications");
    await expect(page.locator("h1").first()).toContainText(/notifications/i);
    await expectNoHorizontalOverflow(page, `desktop notifications (${email})`);

    await page.setViewportSize({ width: 390, height: 844 });
    for (const [route, heading] of [
      ["/leave", /leave/i],
      ["/availability", /availability/i],
      ["/notifications", /notifications/i],
    ] as const) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
      await expect(page.locator("h1").first(), `${route} heading for ${email}`).toContainText(
        heading,
      );
      if (email === "maya@kestrel.test") {
        if (route === "/leave") {
          await expect(page.locator('[data-testid="deputy-leave-review"]')).toBeVisible();
        } else if (route === "/availability") {
          await expect(page.locator('[data-testid="deputy-manager-availability"]')).toBeVisible();
        } else {
          await expect(page.locator('[data-testid="deputy-notifications"]')).toBeVisible();
        }
      }
      await expectNoHorizontalOverflow(page, `mobile ${route} (${email})`);
    }
  }
});
