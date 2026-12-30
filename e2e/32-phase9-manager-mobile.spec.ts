/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Locator, type Page } from "@playwright/test";
import {
  addDays,
  cleanupShifts,
  createShift,
  createTemporaryLocation,
  deleteLocationQuietly,
  employeeClient,
  gotoWithQuery,
  loadDirectory,
  managerClient,
  putAvailability,
  resetAvailability,
  sydneyToday,
  weekStartOf,
} from "./support/phase2";
import {
  approveTimesheet,
  cleanupPhase3,
  countActiveClockSessions,
  createManualEntryFor,
  getClock,
  getTimesheetEntry,
  listTimesheets,
  rejectTimesheet,
  setClockSessionStartedMinutesAgo,
  snapshotPhase3,
} from "./support/phase3";
import {
  cleanupPhase5,
  getDashboard,
  insertNotificationFixture,
  listConversations,
  listNews,
  SEEDED_NEWS_TITLE,
  snapshotPhase5,
} from "./support/phase5";
import { expectJsonContent } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import {
  desktopNav,
  expectNoHorizontalOverflow,
  mobileNav,
  openAccountMenu,
  signIn,
} from "./support/ui";

// AC-42 / AC-43 / AC-44 + AC-46: manager mobile Deputy shell, preferences,
// Home + simplified note-free clock card, Schedule, Timesheets, Team and shift
// details at 390x844, with desktop manager regression at 1280x800 and employee
// drawer coverage retained.

const EN_DASH = "\u2013";
const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 800 };

async function expectTouchTarget(locator: Locator, label: string, min = 40): Promise<void> {
  await expect(locator, `${label} must be visible`).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `${label} must render`).not.toBeNull();
  expect(box!.width, `${label} touch target width must be >= ${min}px`).toBeGreaterThanOrEqual(min);
  expect(box!.height, `${label} touch target height must be >= ${min}px`).toBeGreaterThanOrEqual(min);
}

async function expectDeputyManagerTopbar(
  page: Page,
  title: RegExp,
  subtitle?: RegExp,
): Promise<Locator> {
  const topbar = page.locator('[data-testid="deputy-topbar"]');
  await expect(topbar).toBeVisible();
  const h1 = topbar.locator("h1");
  await expect(h1).toBeVisible();
  await expect(h1).toContainText(title);
  if (subtitle) await expect(topbar).toContainText(subtitle);
  await expect(topbar.getByRole("link", { name: /^notifications$/i })).toBeVisible();
  await expectTouchTarget(
    topbar.getByRole("button", { name: /^account menu$/i }),
    "Account menu avatar",
  );
  return topbar;
}

async function expectNoLegacyHeader(page: Page): Promise<void> {
  await expect(page.locator(".hl-app-header"), "legacy header must not render on manager mobile").toHaveCount(0);
  await expect(page.locator(".hl-desktop-nav"), "legacy desktop nav must not render on manager mobile").toHaveCount(0);
}

async function expectNoModeToggleOrPicker(
  card: Locator,
  label: string,
  options: { allowUnscheduledCta?: boolean } = {},
): Promise<void> {
  await expect(card.getByRole("radio"), `${label}: no mode radios`).toHaveCount(0);
  await expect(card.getByLabel(/^today's shift$/i), `${label}: no Today's shift select`).toHaveCount(0);
  await expect(card.locator("#clock-shift"), `${label}: no legacy shift select id`).toHaveCount(0);
  if (!options.allowUnscheduledCta) {
    await expect(card.getByRole("button", { name: /^start unscheduled shift$/i }), `${label}: no unscheduled CTA`).toHaveCount(0);
  }
  await expect(card.getByText(/starting in/i), `${label}: no Starting in text`).toHaveCount(0);
  await expect(card.getByRole("button", { name: /^start shift$/i }), `${label}: no Start shift button`).toHaveCount(0);
  await expect(
    card.getByRole("button", { name: /menu|more|options/i }),
    `${label}: no chevron/ellipsis menu button`,
  ).toHaveCount(0);
  await expect(card.locator("[aria-haspopup]"), `${label}: no popup menu trigger`).toHaveCount(0);
  await expect(card, `${label}: no ellipsis/chevron glyphs`).not.toContainText(/[…⋮›]/);
}

async function expectNoClockNotesUi(card: Locator, label: string): Promise<void> {
  await expect(card.getByLabel(/^clock notes$/i), `${label}: no Clock notes field`).toHaveCount(0);
  await expect(card.getByText(/clock notes/i), `${label}: no Clock notes label`).toHaveCount(0);
  await expect(card.locator("textarea"), `${label}: no notes textarea`).toHaveCount(0);
  await expect(card.getByRole("button", { name: /^save notes$/i }), `${label}: no Save notes button`).toHaveCount(0);
}

async function expectDialogFits(page: Page, dialog: Locator, label: string): Promise<void> {
  await expect(dialog, `${label}: dialog must be visible`).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box, `${label}: dialog must have a bounding box`).not.toBeNull();
  expect(box!.x, `${label}: dialog must not overflow left`).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width, `${label}: dialog must fit within 390px`).toBeLessThanOrEqual(391);
  expect(box!.y, `${label}: dialog must not overflow top`).toBeGreaterThanOrEqual(-1);
  await expectNoHorizontalOverflow(page, label);
}

async function clearDeputyPreferences(page: Page): Promise<void> {
  try {
    await page.evaluate(() => {
      try {
        window.localStorage.removeItem("harbourline.deputy.preferences.v1");
      } catch {
        // storage may be unavailable after navigation failure; tests use fresh contexts per test
      }
    });
  } catch {
    // best-effort reset
  }
}

test.describe("Phase 9 manager mobile Deputy shell, Home and shared tabs", () => {
  test.use({ viewport: MOBILE });

  test("AC-42: manager mobile Deputy shell, topbar, pill nav, drawer links and employee drawer regression", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const snapshot = snapshotPhase5();
    try {
      const managerId = dir.staffId("maya@kestrel.test");
      insertNotificationFixture(managerId, {
        title: "Phase 9 unread badge",
        body: "Manager mobile topbar must show an unread badge.",
      });

      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto("/home");
      const app = page.locator(".hl-app--manager");
      await expect(app).toBeVisible();
      await expectNoLegacyHeader(page);

      const shell = await app.evaluate((el) => {
        const style = getComputedStyle(el);
        return {
          backgroundColor: style.backgroundColor,
          color: style.color,
          fontFamily: style.fontFamily,
        };
      });
      expect(shell.backgroundColor, "manager mobile canvas is Deputy #f4f2f8").toBe(
        "rgb(244, 242, 248)",
      );
      expect(shell.color, "manager mobile ink is Deputy #1c1830").toBe("rgb(28, 24, 48)");
      expect(shell.fontFamily).toContain("Roboto");
      const bodyStyles = await page.evaluate(() => {
        const body = getComputedStyle(document.body);
        return {
          backgroundColor: body.backgroundColor,
          fontFamily: body.fontFamily,
          fontSize: body.fontSize,
          lineHeight: body.lineHeight,
        };
      });
      expect(bodyStyles.backgroundColor, "body ground matches Deputy canvas").toBe(
        "rgb(244, 242, 248)",
      );
      expect(bodyStyles.fontFamily).toContain("Roboto");
      expect(bodyStyles.fontSize).toBe("15px");
      expect(bodyStyles.lineHeight).toBe("22px");

      const topbar = await expectDeputyManagerTopbar(page, /^home$/i, /kestrel pavilion/i);
      const badge = topbar.locator('[data-testid="notification-badge"]');
      await expect(badge, "manager mobile notifications badge must render when unread").toBeVisible();
      await expect(badge).toHaveText(/^[1-9]\d*$/);
      await expect(
        topbar.getByRole("button", { name: /^account menu$/i }),
        "avatar shows manager initials",
      ).toHaveText("ML");

      const nav = mobileNav(page);
      await expect(nav).toBeVisible();
      const navMetrics = await nav.evaluate((el) => {
        const style = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        return {
          position: style.position,
          backgroundColor: style.backgroundColor,
          borderRadius: Number.parseFloat(style.borderRadius),
          height: Math.round(box.height),
          width: box.width,
          left: box.left,
          right: box.right,
          bottom: box.bottom,
        };
      });
      expect(navMetrics.position, "Deputy pill nav is fixed").toBe("fixed");
      expect(navMetrics.backgroundColor, "Deputy pill nav surface is white in light theme").toBe(
        "rgb(255, 255, 255)",
      );
      expect(navMetrics.height, "Deputy pill nav is 60-68px tall").toBeGreaterThanOrEqual(60);
      expect(navMetrics.height).toBeLessThanOrEqual(68);
      expect(navMetrics.borderRadius, "Deputy pill radius >= 28px").toBeGreaterThanOrEqual(28);
      expect(Math.abs(navMetrics.left + navMetrics.width / 2 - 195), "nav is centered").toBeLessThanOrEqual(
        2,
      );
      expect(navMetrics.right, "nav right inset is 16px").toBeLessThanOrEqual(390 - 15);
      expect(navMetrics.left, "nav left inset is 16px").toBeGreaterThanOrEqual(15);
      expect(navMetrics.bottom, "nav sits near the bottom").toBeGreaterThanOrEqual(844 - 32);
      expect(navMetrics.bottom).toBeLessThanOrEqual(844);

      for (const [name, href] of [
        ["Home", "/home"],
        ["Team", "/team"],
        ["Schedule", "/schedule"],
        ["Timesheets", "/timesheets"],
      ] as const) {
        const link = nav.getByRole("link", { name, exact: true });
        await expect(link, `manager mobile nav exposes ${name}`).toBeVisible();
        await expect(link).toHaveAttribute("href", href);
        await expectTouchTarget(link, `Mobile nav ${name}`);
      }
      const activeHome = nav.getByRole("link", { name: "Home", exact: true });
      await expect(activeHome).toHaveAttribute("aria-current", "page");
      const activeColours = await activeHome.evaluate((el) => {
        const nodes = [el, ...Array.from(el.querySelectorAll("*"))];
        return nodes.map((node) => getComputedStyle(node as Element).color);
      });
      expect(
        activeColours.some(
          (colour) => colour === "rgb(56, 28, 176)" || colour === "rgb(96, 72, 192)",
        ),
        "active tab uses Deputy accent",
      ).toBe(true);

      const navPadding = await page.evaluate(() => {
        const candidates: Element[] = [];
        let node: Element | null = document.querySelector("main");
        while (node) {
          candidates.push(node);
          node = node.parentElement;
        }
        candidates.push(document.body);
        return Math.max(
          ...candidates.map((el) => Number.parseFloat(getComputedStyle(el).paddingBottom) || 0),
        );
      });
      expect(navPadding, "content keeps bottom padding for the fixed pill nav").toBeGreaterThanOrEqual(
        64,
      );

      await topbar.getByRole("button", { name: /^account menu$/i }).click();
      const drawer = page.locator('[data-testid="deputy-account-drawer"]');
      await expect(drawer).toBeVisible();
      await expect(drawer.getByRole("link", { name: /^profile$/i })).toBeVisible();
      await expect(drawer).toContainText(/kestrel pavilion/i);
      for (const [name, href] of [
        ["Preferences", "/preferences"],
        ["Payroll", "/payroll"],
        ["Pay Categories", "/pay-categories"],
        ["Staff", "/staff"],
        ["Settings", "/settings"],
        ["Leave", "/leave"],
        ["Availability", "/availability"],
        ["Calendar", "/calendar"],
      ] as const) {
        const link = drawer.getByRole("link", { name: new RegExp(`^${name}$`, "i") });
        await expect(link, `manager drawer exposes ${name}`).toBeVisible();
        await expect(link).toHaveAttribute("href", href);
      }
      await expect(
        drawer.getByRole("button", { name: /^log out$/i }).or(drawer.getByRole("link", { name: /^log out$/i })),
      ).toBeVisible();
      await expect(drawer).toContainText(/options/i);

      for (const [name, href] of [
        ["Preferences", "/preferences"],
        ["Payroll", "/payroll"],
        ["Pay Categories", "/pay-categories"],
        ["Staff", "/staff"],
        ["Settings", "/settings"],
        ["Leave", "/leave"],
        ["Availability", "/availability"],
        ["Calendar", "/calendar"],
      ] as const) {
        await page.goto("/home");
        await expect(page.locator(".hl-app--manager")).toBeVisible();
        await page.locator('[data-testid="deputy-topbar"]').getByRole("button", { name: /^account menu$/i }).click();
        await expect(drawer).toBeVisible();
        await drawer.getByRole("link", { name: new RegExp(`^${name}$`, "i") }).click();
        await expect(page, `drawer ${name} navigates to ${href}`).toHaveURL(new RegExp(`${href}$`));
        await expect(drawer, `drawer closes after navigating to ${name}`).toHaveCount(0);
      }

      await page.goto("/home");
      await page.locator('[data-testid="deputy-topbar"]').getByRole("button", { name: /^account menu$/i }).click();
      await expect(drawer).toBeVisible();
      const logout = drawer
        .getByRole("button", { name: /^log out$/i })
        .or(drawer.getByRole("link", { name: /^log out$/i }));
      await logout.click();
      await expect(page).toHaveURL(/\/login(?:\?.*)?$/);

      // Employee mobile drawer items remain unchanged.
      await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
      await page.goto("/home");
      await expectDeputyManagerTopbar(page, /^home$/i, /kestrel pavilion/i);
      await openAccountMenu(page);
      const employeeDrawer = page.locator('[data-testid="deputy-account-drawer"]');
      await expect(employeeDrawer).toBeVisible();
      for (const name of ["Profile", "Preferences", "Payroll"]) {
        await expect(
          employeeDrawer.getByRole("link", { name: new RegExp(`^${name}$`, "i") }),
          `employee drawer keeps ${name}`,
        ).toBeVisible();
      }
      await expect(
        employeeDrawer.getByRole("button", { name: /^refer and earn/i }),
      ).toBeVisible();
      await expect(
        employeeDrawer.getByRole("button", { name: /^log out$/i }),
      ).toBeVisible();
      await expect(
        employeeDrawer.locator(
          'a[href="/staff"], a[href="/settings"], a[href="/leave"], a[href="/availability"], a[href="/calendar"], a[href="/pay-categories"]',
        ),
        "employee drawer does not expose manager-only options",
      ).toHaveCount(0);
      await expectNoHorizontalOverflow(page, "manager and employee mobile shell");
    } finally {
      await cleanupPhase5(snapshot, { manager });
    }
  });

  test("AC-42: manager mobile Preferences theme, device timezone, dark canvas and festive overlays persist", async ({
    page,
  }) => {
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    try {
      await page.goto("/preferences");
      await expectNoLegacyHeader(page);
      const topbar = await expectDeputyManagerTopbar(page, /^preferences$/i);
      await expect(topbar.getByRole("link", { name: /^back$/i })).toBeVisible();
      await expectNoHorizontalOverflow(page, "manager mobile preferences");

      const preferences = page.locator('[data-testid="deputy-preferences"]');
      await expect(preferences).toBeVisible();
      for (const heading of [/^theme$/i, /^time$/i, /^festive$/i]) {
        await expect(preferences.getByRole("heading", { name: heading })).toBeVisible();
      }

      const override = page.getByRole("switch", { name: /^override theme$/i });
      const dark = page.getByRole("switch", { name: /^dark theme$/i });
      const deviceTimezone = page.getByRole("switch", {
        name: /device.?s time zone/i,
      });
      const snow = page.getByRole("switch", { name: /^snow$/i });
      const lights = page.getByRole("switch", { name: /^lights$/i });
      for (const [label, control] of [
        ["Override theme", override],
        ["Dark theme", dark],
        ["Device timezone", deviceTimezone],
        ["Snow", snow],
        ["Lights", lights],
      ] as const) {
        await expect(control, `${label} switch must render`).toBeVisible();
        await expect(control).toHaveRole("switch");
      }
      await expect(override).toHaveAttribute("aria-checked", "false");
      await expect(dark).toBeDisabled();
      await expect(deviceTimezone).toHaveAttribute("aria-checked", "true");
      await expect(snow).toHaveAttribute("aria-checked", "false");
      await expect(lights).toHaveAttribute("aria-checked", "false");

      await override.click();
      await expect(override).toHaveAttribute("aria-checked", "true");
      await expect(dark).toBeEnabled();
      await dark.click();
      await expect(dark).toHaveAttribute("aria-checked", "true");

      const app = page.locator(".hl-app--manager");
      await expect(app).toHaveAttribute("data-dep-theme", "dark");
      expect(
        await app.evaluate((el) => getComputedStyle(el).backgroundColor),
        "dark manager mobile canvas is #140c2c",
      ).toBe("rgb(20, 12, 44)");
      const storedDark = await page.evaluate(() =>
        JSON.parse(localStorage.getItem("harbourline.deputy.preferences.v1") ?? "{}"),
      );
      expect(storedDark.overrideTheme).toBe(true);
      expect(storedDark.darkTheme).toBe(true);

      await page.reload();
      await expect(page.locator(".hl-app--manager")).toHaveAttribute("data-dep-theme", "dark");
      await expect(page.getByRole("switch", { name: /^override theme$/i })).toHaveAttribute(
        "aria-checked",
        "true",
      );
      await expect(page.getByRole("switch", { name: /^dark theme$/i })).toHaveAttribute(
        "aria-checked",
        "true",
      );

      await page.getByRole("switch", { name: /device.?s time zone/i }).click();
      await expect(page.getByRole("switch", { name: /device.?s time zone/i })).toHaveAttribute(
        "aria-checked",
        "false",
      );
      await page.getByRole("switch", { name: /device.?s time zone/i }).click();
      await expect(page.getByRole("switch", { name: /device.?s time zone/i })).toHaveAttribute(
        "aria-checked",
        "true",
      );

      await page.getByRole("switch", { name: /^snow$/i }).click();
      await page.getByRole("switch", { name: /^lights$/i }).click();
      await expect(page.getByRole("switch", { name: /^snow$/i })).toHaveAttribute(
        "aria-checked",
        "true",
      );
      await expect(page.getByRole("switch", { name: /^lights$/i })).toHaveAttribute(
        "aria-checked",
        "true",
      );
      const storedFestive = await page.evaluate(() =>
        JSON.parse(localStorage.getItem("harbourline.deputy.preferences.v1") ?? "{}"),
      );
      expect(storedFestive.snow).toBe(true);
      expect(storedFestive.lights).toBe(true);

      await page.goto("/home");
      await expect(page.locator(".hl-app--manager")).toHaveAttribute("data-dep-theme", "dark");
      await expect(page.locator('[data-testid="deputy-festive-snow"]')).toBeVisible();
      await expect(page.locator('[data-testid="deputy-festive-lights"]')).toBeVisible();
      await expectNoHorizontalOverflow(page, "manager mobile home dark festive");
    } finally {
      await clearDeputyPreferences(page);
    }
  });

  test("AC-42: manager mobile route titles, back controls and topbar context actions", async ({
    page,
  }) => {
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await expectNoLegacyHeader(page);

    const titleRoutes: Array<[string, RegExp, boolean]> = [
      ["/payroll", /payroll/i, true],
      ["/staff", /staff/i, true],
      ["/settings", /settings/i, true],
      ["/leave", /leave/i, true],
      ["/calendar", /calendar/i, true],
      ["/notifications", /notifications/i, true],
      ["/profile", /edit profile/i, true],
      ["/availability", /availability/i, true],
      ["/upcoming", /upcoming shifts/i, true],
      ["/available", /available shifts/i, true],
      ["/team", /team/i, false],
      ["/timesheets", /timesheets/i, false],
      ["/schedule", /schedule/i, false],
    ];
    for (const [route, title, hasBack] of titleRoutes) {
      await page.goto(route);
      const topbar = await expectDeputyManagerTopbar(
        page,
        title,
        route === "/team" ? /kestrel pavilion/i : undefined,
      );
      if (hasBack) {
        const back = topbar.getByRole("link", { name: /^back$/i });
        await expect(back, `${route} back control must render`).toBeVisible();
        await expectTouchTarget(back, `${route} Back`);
      }
      await expectNoHorizontalOverflow(page, `manager mobile ${route}`);
    }

    await page.goto("/schedule");
    const scheduleTopbar = await expectDeputyManagerTopbar(page, /schedule/i);
    for (const action of [/jump to today/i, /toggle schedule view/i, /open account menu/i]) {
      await expectTouchTarget(
        scheduleTopbar.getByRole("button", { name: action }),
        `Schedule topbar ${action}`,
      );
    }

    await page.goto("/timesheets");
    const timesheetsTopbar = await expectDeputyManagerTopbar(page, /timesheets/i);
    await expectTouchTarget(
      timesheetsTopbar.getByRole("button", { name: /^new timesheet$/i }),
      "Timesheets topbar +",
    );

    await page.goto("/team");
    const teamTopbar = await expectDeputyManagerTopbar(page, /team/i, /kestrel pavilion/i);
    await expectTouchTarget(
      teamTopbar.getByRole("button", { name: /^new news post or message$/i }),
      "Team topbar +",
    );

    await page.goto("/profile");
    const profileTopbar = await expectDeputyManagerTopbar(page, /edit profile/i);
    await expectTouchTarget(
      profileTopbar.getByRole("button", { name: /^save profile$/i }),
      "Profile topbar save",
    );

    await page.goto("/availability");
    const availabilityTopbar = await expectDeputyManagerTopbar(page, /availability/i);
    const addAvailability = availabilityTopbar.getByRole("button", {
      name: /^add availability$/i,
    });
    await expectTouchTarget(addAvailability, "Availability topbar add");

    // AC-42: topbar Add availability must not be inert. Activating it either
    // focuses the labelled Unavailable date control inside the manager
    // Unavailable dates form and brings it into the viewport, or opens a
    // visible add-availability dialog/sheet with a labelled accessible name.
    await addAvailability.click();
    const addAvailabilityDialog = page.getByRole("dialog", {
      name: /^(add|new) availability$/i,
    });
    await expect
      .poll(
        async () => {
          const dateControlReady = await page.evaluate(() => {
            const control = document.getElementById("unavailable-date");
            if (!control) return false;
            const label = document.querySelector(
              'label[for="unavailable-date"]',
            )?.textContent;
            if (!label || !/^\s*Unavailable date\s*$/i.test(label)) return false;
            const rect = control.getBoundingClientRect();
            const inViewport =
              rect.width > 0 &&
              rect.height > 0 &&
              rect.top >= 0 &&
              rect.bottom <= window.innerHeight;
            return document.activeElement === control && inViewport;
          });
          const dialogVisible = await addAvailabilityDialog
            .isVisible()
            .catch(() => false);
          return dateControlReady || dialogVisible;
        },
        {
          message:
            "Add availability must focus the in-viewport Unavailable date field or open a labelled add-availability dialog/sheet",
          timeout: 5_000,
        },
      )
      .toBe(true);
    await expectNoHorizontalOverflow(page, "manager mobile /availability after add action");
  });

  test("AC-43: manager mobile Home Deputy dashboard cards and simplified scheduled clock card", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const snapshot = snapshotPhase3();
    const createdShiftIds: Array<number | string> = [];
    try {
      const today = sydneyToday();
      const later = await createShift(manager, dir, "maya@kestrel.test", {
        date: today,
        startTime: "16:00",
        endTime: "19:00",
        breakMinutes: 0,
        locationId: dir.locationId("Digipark Sydney"),
        areaId: dir.areaId("Guest Experience"),
        notes: "Phase 9 manager later shift",
        status: "published",
      });
      createdShiftIds.push(later.id);
      const earlier = await createShift(manager, dir, "maya@kestrel.test", {
        date: today,
        startTime: "11:00",
        endTime: "15:00",
        breakMinutes: 0,
        locationId: dir.locationId("Digipark Sydney"),
        areaId: dir.areaId("Manager/Supervisor"),
        notes: "Phase 9 manager earliest shift",
        status: "published",
      });
      createdShiftIds.push(earlier.id);

      const dashboardData = await getDashboard(manager);
      const expected = dashboardData.manager as Record<string, any>;
      const clockBefore = await getClock(manager);
      expect(clockBefore.activeSession, "manager starts with no active clock session").toBeNull();

      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto("/home");
      await expectNoLegacyHeader(page);
      await expectDeputyManagerTopbar(page, /^home$/i, /kestrel pavilion/i);
      await expectNoHorizontalOverflow(page, "manager mobile home scheduled");

      const dashboard = page.locator('[data-testid="manager-dashboard"]');
      await expect(dashboard).toBeVisible();
      await expect(page.locator('[data-testid="employee-dashboard"]')).toHaveCount(0);
      await expect(dashboard.locator('[data-testid="dashboard-onshift-count"]')).toHaveText(
        String(expected.onShiftToday),
      );
      await expect(dashboard.locator('[data-testid="dashboard-scheduled-count"]')).toHaveText(
        String(expected.scheduledToday),
      );
      await expect(dashboard.locator('[data-testid="dashboard-open-shifts-count"]')).toHaveText(
        String(expected.openShifts),
      );
      const weekHours = dashboard.locator('[data-testid="dashboard-week-hours"]');
      await expect(weekHours).toHaveAttribute("data-minutes", String(expected.week.scheduledMinutes));
      const labour = dashboard.locator('[data-testid="dashboard-labour-cost"]');
      await expect(labour).toHaveAttribute("data-cents", String(expected.week.labourCostCents));
      await expect(dashboard.locator('[data-testid="dashboard-published-shifts"]')).toHaveText(
        String(expected.week.publishedShiftCount),
      );
      for (const [key, field] of [
        ["dashboard-pending-leave", "leave"],
        ["dashboard-pending-offers", "offers"],
        ["dashboard-pending-swaps", "swaps"],
        ["dashboard-pending-timesheets", "timesheets"],
        ["dashboard-pending-total", "total"],
      ] as const) {
        await expect(dashboard.locator(`[data-testid="${key}"]`)).toHaveText(
          String(expected.pendingApprovals[field]),
        );
      }

      const quickLinks = page.locator('[data-testid="dashboard-quick-links"]');
      await expect(quickLinks).toBeVisible();
      for (const [name, href] of [
        ["Schedule", "/schedule"],
        ["Timesheets", "/timesheets"],
        ["Payroll", "/payroll"],
        ["Leave", "/leave"],
        ["Team", "/team"],
      ] as const) {
        const link = quickLinks.getByRole("link", { name: new RegExp(`^${name}$`, "i") });
        await expect(link, `dashboard quick link ${name}`).toBeVisible();
        await expect(link).toHaveAttribute("href", href);
      }

      const upcoming = page.locator('[data-testid="upcoming-shifts"]');
      await expect(upcoming).toBeVisible();
      const shiftShortcuts = upcoming.getByRole("navigation", { name: /^shift shortcuts$/i });
      await expect(shiftShortcuts).toBeVisible();
      for (const [name, href] of [
        [/^all upcoming shifts$/i, "/upcoming"],
        [/^available shifts$/i, "/available"],
        [/^timesheets$/i, "/timesheets"],
      ] as const) {
        const link = shiftShortcuts.getByRole("link", { name });
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute("href", href);
      }

      const shortcuts = page.getByRole("navigation", { name: /^manager shortcuts$/i });
      await expect(shortcuts, "manager Home link cards must render an accessible Manager shortcuts nav").toBeVisible();
      for (const [href, name] of [
        ["/payroll", /^pay(roll)?$/i],
        ["/leave", /^(leave|time off)$/i],
        ["/availability", /^availability$/i],
        ["/staff", /^staff$/i],
        ["/settings", /^settings$/i],
        ["/timesheets", /^(timesheets|my tasks|tasks)$/i],
      ] as const) {
        const link = shortcuts.locator(`a[href="${href}"]`);
        await expect(link, `manager shortcut ${href}`).toBeVisible();
        await expect(link).toHaveAccessibleName(name);
        await expectTouchTarget(link, `Manager shortcut ${href}`);
      }

      const card = page.locator('[data-testid="clock-card"]');
      await expect(card).toBeVisible();
      await expect(card.locator('[data-testid="clock-now"]')).toBeVisible();
      const expectedLine = `Manager/Supervisor, 11:00 am ${EN_DASH} 3:00 pm`;
      const scheduledLine = card.locator('[data-testid="clock-scheduled-shift"]');
      await expect(scheduledLine).toBeVisible();
      await expect(scheduledLine).toHaveText(expectedLine);
      await expect(card.locator('[data-testid="clock-scheduled-shift"]')).toHaveCount(1);
      await expect(card.getByText("Guest Experience", { exact: true })).toHaveCount(0);
      await expectNoModeToggleOrPicker(card, "manager mobile scheduled");
      await expectNoClockNotesUi(card, "manager mobile scheduled");
      await expect(card.getByRole("heading", { name: /clock in \/ out/i })).toBeAttached();

      // Offline clock-in shows a visible alert and creates no session or queued write.
      await page.context().setOffline(true);
      await card.getByRole("button", { name: /^clock in$/i }).click();
      const offlineError = card.locator('[data-testid="clock-error"]');
      await expect(offlineError).toBeVisible();
      await expect(offlineError).toHaveAttribute("role", "alert");
      await expect(offlineError).toContainText(/online|offline|network/i);
      expect((await getClock(manager)).activeSession).toBeNull();
      await page.context().setOffline(false);
      await page.reload();
      await expect(card.locator('[data-testid="clock-scheduled-shift"]')).toHaveText(expectedLine);
      await expectNoHorizontalOverflow(page, "manager mobile home after offline clock-in failure");

      const clockIn = card.getByRole("button", { name: /^clock in$/i });
      await expectTouchTarget(clockIn, "Manager Clock in");
      const [clockInRequest] = await Promise.all([
        page.waitForRequest(
          (request) => request.url().includes("/api/clock-in") && request.method() === "POST",
        ),
        clockIn.click(),
      ]);
      const clockInBody = clockInRequest.postDataJSON() as Record<string, unknown>;
      expect(
        Number(clockInBody.shiftId),
        "manager Clock in targets the earliest published shift",
      ).toBe(Number(earlier.id));
      expect(
        Object.prototype.hasOwnProperty.call(clockInBody, "notes"),
        "manager mobile Clock in omits notes",
      ).toBe(false);

      const active = card.locator('[data-testid="active-clock"]');
      await expect(active).toBeVisible();
      await expect(active).toHaveAttribute("data-on-break", "false");
      await expect(active.locator('[data-testid="clock-elapsed"]')).toHaveText(/^\d+h \d{2}m$/);
      await expect(active.locator('[data-testid="clock-break-state"]')).toHaveText(/^working$/i);
      await expect(active.locator('[data-testid="clock-break-total"]')).toContainText(/^Break: \d+ min$/);
      await expect(active.getByRole("button", { name: /^clock out$/i })).toBeVisible();
      await expect(active.getByRole("button", { name: /^start break$/i })).toBeVisible();
      await expect(card.getByRole("button", { name: /^clock in$/i })).toHaveCount(0);
      await expectNoModeToggleOrPicker(card, "manager mobile active");
      await expectNoClockNotesUi(card, "manager mobile active");

      const liveClock = await getClock(manager);
      expect(liveClock.activeSession, "scheduled clock-in creates active session").toBeTruthy();
      expect(Number(liveClock.activeSession.shiftId)).toBe(Number(earlier.id));
      expect(liveClock.activeSession.notes).toBe("");
      const sessionId = Number(liveClock.activeSession.id);

      const startBreak = active.getByRole("button", { name: /^start break$/i });
      await expectTouchTarget(startBreak, "Manager Start break");
      await startBreak.click();
      await expect(active).toHaveAttribute("data-on-break", "true");
      await expect(active.locator('[data-testid="clock-break-state"]')).toHaveText(/^on break$/i);
      const endBreak = active.getByRole("button", { name: /^end break$/i });
      await expectTouchTarget(endBreak, "Manager End break");
      await endBreak.click();
      await expect(active).toHaveAttribute("data-on-break", "false");
      await expect(active.locator('[data-testid="clock-break-state"]')).toHaveText(/^working$/i);

      setClockSessionStartedMinutesAgo(sessionId, 60);
      await page.reload();
      const activeReload = page.locator('[data-testid="active-clock"]');
      await expect(activeReload).toBeVisible();
      await expect(activeReload.locator('[data-testid="clock-elapsed"]')).toHaveText(/^1h 0[0-1]m$/);
      await expect(activeReload.locator('[data-testid="clock-break-state"]')).toHaveText(/^working$/i);
      await expectNoModeToggleOrPicker(page.locator('[data-testid="clock-card"]'), "manager active reload");
      await expectNoClockNotesUi(page.locator('[data-testid="clock-card"]'), "manager active reload");

      const clockOut = activeReload.getByRole("button", { name: /^clock out$/i });
      await expectTouchTarget(clockOut, "Manager Clock out");
      const [clockOutRequest] = await Promise.all([
        page.waitForRequest(
          (request) => request.url().includes("/api/clock-out") && request.method() === "POST",
        ),
        clockOut.click(),
      ]);
      const clockOutBody = clockOutRequest.postDataJSON() as Record<string, unknown> | null;
      expect(
        clockOutBody && Object.prototype.hasOwnProperty.call(clockOutBody, "notes"),
        "manager mobile Clock out omits notes",
      ).toBeFalsy();
      await expect(page.locator('[data-testid="active-clock"]')).toHaveCount(0);
      await expectNoModeToggleOrPicker(page.locator('[data-testid="clock-card"]'), "manager after clock-out");
      await expectNoClockNotesUi(page.locator('[data-testid="clock-card"]'), "manager after clock-out");
      await expectNoHorizontalOverflow(page, "manager mobile home after clock-out");

      const list = await listTimesheets(manager);
      const entry = (list.entries as Array<any>).find(
        (item) => Number(item.id) > snapshot.entryId && Number(item.shiftId) === Number(earlier.id),
      );
      expect(entry, "manager clock-out creates a pending linked entry").toBeTruthy();
      expect(entry.status).toBe("pending");
      expect(entry.source).toBe("clock");
      expect(entry.notes).toBe("");
      expect(countActiveClockSessions(dir.staffId("maya@kestrel.test"))).toBe(0);
    } finally {
      await cleanupPhase3(snapshot, { shiftIds: createdShiftIds, manager });
    }
  });

  test("AC-43: manager mobile Home no scheduled shifts reveals unscheduled form and clocks in note-free", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const snapshot = snapshotPhase3();
    try {
      const before = await getClock(manager);
      expect(before.activeSession, "manager starts with no active session").toBeNull();
      expect(
        before.scheduledShifts,
        "manager must start with no published assigned shift today for the no-shift scenario",
      ).toEqual([]);

      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto("/home");
      await expectNoLegacyHeader(page);
      await expectDeputyManagerTopbar(page, /^home$/i, /kestrel pavilion/i);
      await expectNoHorizontalOverflow(page, "manager mobile no-shift home");

      const card = page.locator('[data-testid="clock-card"]');
      await expect(card).toBeVisible();
      await expect(card.locator('[data-testid="clock-now"]')).toBeVisible();
      await expectNoModeToggleOrPicker(card, "manager mobile no-shift", {
        allowUnscheduledCta: true,
      });
      await expectNoClockNotesUi(card, "manager mobile no-shift");

      const noShifts = card.getByText(/^No scheduled shifts$/);
      await expect(noShifts).toBeVisible();
      const cta = card.getByRole("button", { name: /^start unscheduled shift$/i });
      await expect(cta).toBeVisible();
      await expect(cta).toBeEnabled();
      await expectTouchTarget(cta, "Manager Start unscheduled shift");
      const noShiftBox = await noShifts.boundingBox();
      const ctaBox = await cta.boundingBox();
      expect(noShiftBox).not.toBeNull();
      expect(ctaBox).not.toBeNull();
      expect(
        noShiftBox!.y + noShiftBox!.height,
        "No scheduled shifts sits above Start unscheduled shift",
      ).toBeLessThanOrEqual(ctaBox!.y + 1);

      const locationSelect = card.getByLabel(/^clock location$/i);
      const areaSelect = card.getByLabel(/^clock area$/i);
      const clockIn = card.getByRole("button", { name: /^clock in$/i });
      await expect(locationSelect).toBeHidden();
      await expect(areaSelect).toBeHidden();
      await expect(clockIn).toBeHidden();

      await cta.click();
      await expect(locationSelect).toBeVisible();
      await expect(areaSelect).toBeVisible();
      await expect(clockIn).toBeVisible();
      await expectNoModeToggleOrPicker(card, "manager mobile unscheduled revealed");
      await expectNoClockNotesUi(card, "manager mobile unscheduled revealed");
      await expectNoHorizontalOverflow(page, "manager mobile unscheduled revealed");

      if (await clockIn.isEnabled()) {
        await clockIn.click();
        await expect(card.locator('[data-testid="active-clock"]')).toHaveCount(0);
        await expect(card.getByRole("alert").or(card.locator('[data-testid="clock-error"]')).first()).toBeVisible();
        expect((await getClock(manager)).activeSession).toBeNull();
      } else {
        await expect(clockIn).toBeDisabled();
      }

      await locationSelect.selectOption({ label: "Digipark Sydney" });
      await areaSelect.selectOption({ label: "Manager/Supervisor" });
      await expectTouchTarget(clockIn, "Manager unscheduled Clock in");
      const [clockInRequest] = await Promise.all([
        page.waitForRequest(
          (request) => request.url().includes("/api/clock-in") && request.method() === "POST",
        ),
        clockIn.click(),
      ]);
      const clockInBody = clockInRequest.postDataJSON() as Record<string, unknown>;
      expect(Number(clockInBody.locationId)).toBe(dir.locationId("Digipark Sydney"));
      expect(Number(clockInBody.areaId)).toBe(dir.areaId("Manager/Supervisor"));
      expect(clockInBody, "unscheduled clock-in omits shiftId").not.toHaveProperty("shiftId");
      expect(clockInBody, "unscheduled clock-in omits notes").not.toHaveProperty("notes");

      const active = card.locator('[data-testid="active-clock"]');
      await expect(active).toBeVisible();
      await expect(active).toHaveAttribute("data-on-break", "false");
      await expect(active.locator('[data-testid="clock-elapsed"]')).toHaveText(/^\d+h \d{2}m$/);
      await expect(active.locator('[data-testid="clock-break-state"]')).toHaveText(/^working$/i);
      await expect(active.locator('[data-testid="clock-break-total"]')).toContainText(/^Break: \d+ min$/);
      await expect(active.getByRole("button", { name: /^clock out$/i })).toBeVisible();
      await expect(active.getByRole("button", { name: /^start break$/i })).toBeVisible();
      await expectNoModeToggleOrPicker(card, "manager mobile unscheduled active");
      await expectNoClockNotesUi(card, "manager mobile unscheduled active");

      const activeClock = await getClock(manager);
      expect(activeClock.activeSession, "unscheduled clock-in creates active session").toBeTruthy();
      expect(activeClock.activeSession.shiftId).toBeNull();
      expect(activeClock.activeSession.notes).toBe("");
      expect(Number(activeClock.activeSession.locationId)).toBe(dir.locationId("Digipark Sydney"));
      expect(Number(activeClock.activeSession.areaId)).toBe(dir.areaId("Manager/Supervisor"));

      const sessionId = Number(activeClock.activeSession.id);
      setClockSessionStartedMinutesAgo(sessionId, 25);
      await page.reload();
      const activeReload = page.locator('[data-testid="active-clock"]');
      await expect(activeReload).toBeVisible();
      await expect(activeReload.locator('[data-testid="clock-elapsed"]')).toHaveText(/^\d+h \d{2}m$/);
      await expectNoModeToggleOrPicker(page.locator('[data-testid="clock-card"]'), "manager unscheduled active reload");
      await expectNoClockNotesUi(page.locator('[data-testid="clock-card"]'), "manager unscheduled active reload");

      const clockOut = activeReload.getByRole("button", { name: /^clock out$/i });
      await expectTouchTarget(clockOut, "Manager unscheduled Clock out");
      const [clockOutRequest] = await Promise.all([
        page.waitForRequest(
          (request) => request.url().includes("/api/clock-out") && request.method() === "POST",
        ),
        clockOut.click(),
      ]);
      const clockOutBody = clockOutRequest.postDataJSON() as Record<string, unknown> | null;
      expect(
        clockOutBody && Object.prototype.hasOwnProperty.call(clockOutBody, "notes"),
        "manager unscheduled Clock out omits notes",
      ).toBeFalsy();
      await expect(page.locator('[data-testid="active-clock"]')).toHaveCount(0);
      await expect(card.getByText(/^No scheduled shifts$/)).toBeVisible();
      await expect(card.getByRole("button", { name: /^start unscheduled shift$/i })).toBeVisible();
      await expectNoClockNotesUi(card, "manager mobile after unscheduled clock-out");
      await expectNoHorizontalOverflow(page, "manager mobile after unscheduled clock-out");

      const list = await listTimesheets(manager);
      const entry = (list.entries as Array<any>).find(
        (item) => Number(item.id) > snapshot.entryId && item.source === "clock",
      );
      expect(entry, "unscheduled clock-out creates a pending entry").toBeTruthy();
      expect(entry.status).toBe("pending");
      expect(entry.shiftId).toBeNull();
      expect(entry.notes).toBe("");
      expect(entry.scheduledStartAt).toBeNull();
      expect(entry.varianceMinutes).toBeNull();
      expect(countActiveClockSessions(dir.staffId("maya@kestrel.test"))).toBe(0);
    } finally {
      await cleanupPhase3(snapshot, { manager });
    }
  });

  test("AC-44: manager mobile Deputy Schedule day/week views, month picker, filters, warnings and open-shift review", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const owen = await employeeClient("owen@kestrel.test");
    const tessa = await employeeClient("tessa@kestrel.test");
    const weekStart = weekStartOf("2027-10-04");
    const day1 = weekStart;
    const day2 = addDays(weekStart, 1);
    const day3 = addDays(weekStart, 2);
    const day4 = addDays(weekStart, 3);
    const locationKp = dir.locationId("Digipark Sydney");
    const createdShiftIds: Array<number | string> = [];
    let tempLocationId: number | null = null;
    try {
      const tempLocation = await createTemporaryLocation(manager, "Phase9 Temp Location");
      tempLocationId = Number(tempLocation.id);
      await putAvailability(owen, {
        thursday: { available: true, startTime: "09:00", endTime: "10:00" },
      });
      const owenDay1 = await createShift(manager, dir, "owen@kestrel.test", {
        date: day1,
        startTime: "09:00",
        endTime: "17:00",
        breakMinutes: 30,
        locationId: locationKp,
        areaId: dir.areaId("Manager/Supervisor"),
        notes: "Phase 9 schedule owen day1",
        status: "published",
      });
      createdShiftIds.push(owenDay1.id);
      const tessaDay1 = await createShift(manager, dir, "tessa@kestrel.test", {
        date: day1,
        startTime: "10:00",
        endTime: "14:00",
        breakMinutes: 0,
        locationId: locationKp,
        areaId: dir.areaId("Guest Experience"),
        notes: "Phase 9 schedule tessa day1",
        status: "published",
      });
      createdShiftIds.push(tessaDay1.id);
      const warningShift = await createShift(manager, dir, "owen@kestrel.test", {
        date: day4,
        startTime: "11:00",
        endTime: "15:00",
        breakMinutes: 0,
        locationId: locationKp,
        areaId: dir.areaId("Manager/Supervisor"),
        notes: "Phase 9 schedule availability warning",
        status: "published",
      });
      createdShiftIds.push(warningShift.id);
      const warningBody = expectJsonContent(
        await manager.get(`/api/shifts/${warningShift.id}`),
        200,
      );
      expect(
        (warningBody.warnings as Array<any>).some((warning) => warning.code === "availability"),
        "fixture shift must carry an availability warning",
      ).toBe(true);

      const openRequestShift = await createShift(manager, dir, null, {
        date: day2,
        startTime: "10:00",
        endTime: "13:00",
        breakMinutes: 0,
        locationId: locationKp,
        areaId: dir.areaId("Guest Experience"),
        notes: "Phase 9 schedule open request",
        status: "published",
      });
      createdShiftIds.push(openRequestShift.id);
      const openDirectShift = await createShift(manager, dir, null, {
        date: day3,
        startTime: "09:00",
        endTime: "12:00",
        breakMinutes: 0,
        locationId: locationKp,
        areaId: dir.areaId("Reception and 7D Cinema"),
        notes: "Phase 9 schedule open direct",
        status: "published",
      });
      createdShiftIds.push(openDirectShift.id);
      const reqRes = await tessa.post(`/api/open-shifts/${openRequestShift.id}/requests`, {
        data: {},
      });
      expect(reqRes.status, reqRes.text).toBe(201);

      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
      await expectNoLegacyHeader(page);
      const topbar = await expectDeputyManagerTopbar(page, /schedule/i);
      for (const action of [/jump to today/i, /toggle schedule view/i, /open account menu/i]) {
        await expectTouchTarget(topbar.getByRole("button", { name: action }), `Schedule ${action}`);
      }
      await expectNoHorizontalOverflow(page, "manager mobile schedule day view");

      const schedule = page.locator('[data-testid="mobile-schedule"]');
      await expect(schedule).toBeVisible();
      await expect(schedule).toHaveClass(/hl-dep-schedule/);
      const dateLabel = schedule.locator(".hl-dep-datebar-label");
      await expect(dateLabel).toBeVisible();
      await expect(dateLabel).toContainText(/4 Oct/i);
      await expect(schedule.getByRole("button", { name: /^previous day$/i })).toBeVisible();
      await expect(schedule.getByRole("button", { name: /^next day$/i })).toBeVisible();

      const floorBand = schedule.locator('section[aria-label="Manager/Supervisor"]');
      await expect(floorBand).toBeVisible();
      await expect(floorBand.locator(".hl-dep-area-band")).toContainText(/manager\/supervisor/i);
      const owenRow = schedule.locator(`[data-testid="mobile-shift"][data-shift-id="${owenDay1.id}"]`);
      await expect(owenRow).toBeVisible();
      await expect(owenRow).toContainText(/Owen Patel/i);
      await expect(owenRow).toContainText(/9:00 am - 5:00 pm/i);
      await expect(owenRow).toHaveAttribute("data-status", "published");
      await expectTouchTarget(owenRow, "Schedule shift row");
      const guestBand = schedule.locator('section[aria-label="Guest Experience"]');
      await expect(guestBand).toBeVisible();
      const tessaRow = schedule.locator(`[data-testid="mobile-shift"][data-shift-id="${tessaDay1.id}"]`);
      await expect(tessaRow).toContainText(/Tessa Brooks/i);

      // Month calendar date picker.
      await dateLabel.click();
      const calendar = page.locator('[data-testid="deputy-month-calendar"]');
      await expect(calendar).toBeVisible();
      const day4Button = calendar.locator(`[data-date="${day4}"]`);
      await expect(day4Button).toBeVisible();
      await day4Button.click();
      await expect(calendar).toBeHidden();
      await expect(dateLabel).toContainText(/7 Oct/i);
      const warningRow = schedule.locator(
        `[data-testid="mobile-shift"][data-shift-id="${warningShift.id}"]`,
      );
      await expect(warningRow).toBeVisible();
      await expect(warningRow).toHaveAttribute("data-warning", "true");
      await expect(warningRow.locator('[data-testid="shift-warning"]')).toContainText(/warning|unavailable|availability/i);

      await dateLabel.click();
      await expect(calendar).toBeVisible();
      await calendar.locator(`[data-date="${day1}"]`).click();
      await expect(calendar).toBeHidden();
      await expect(owenRow).toBeVisible();

      // Week-grid view toggled from the topbar.
      await topbar.getByRole("button", { name: /^toggle schedule view$/i }).click();
      const weekGrid = page.locator('[data-testid="deputy-week-grid"]');
      await expect(weekGrid).toBeVisible();
      await expect(weekGrid.locator('[data-testid="mobile-week-strip"]')).toBeVisible();
      await expect(
        weekGrid.locator(`[data-testid="deputy-week-block"][data-shift-id="${owenDay1.id}"]`),
      ).toBeVisible();
      await topbar.getByRole("button", { name: /^toggle schedule view$/i }).click();
      await expect(schedule).toBeVisible();
      await expect(owenRow).toBeVisible();

      // Location filter and employee search remain usable in Deputy mobile UI.
      const toolbar = page.locator('[data-testid="schedule-toolbar"]');
      const search = toolbar.getByLabel(/^search employees$/i);
      await expectTouchTarget(search, "Schedule search");
      await search.fill("Owen");
      await expect(owenRow).toBeVisible();
      await expect(tessaRow).toBeHidden();
      await search.fill("");
      await expect(tessaRow).toBeVisible();
      const locationSelect = toolbar.getByLabel(/^location$/i);
      await expectTouchTarget(locationSelect, "Schedule location filter");
      await locationSelect.selectOption({ label: tempLocation.name });
      await expect(owenRow).toBeHidden();
      await locationSelect.selectOption({ label: "Digipark Sydney" });
      await expect(owenRow).toBeVisible();

      // Add shift conflict validation in the Deputy mobile dialog.
      const addShift = page.getByRole("button", { name: /^add shift$/i });
      await expectTouchTarget(addShift, "Schedule Add shift");
      await expectTouchTarget(
        page.getByRole("button", { name: /^publish all drafts$/i }),
        "Schedule Publish all drafts",
      );
      await addShift.click();
      const addDialog = page.getByRole("dialog", { name: /^add shift$/i });
      await expectDialogFits(page, addDialog, "mobile schedule Add shift dialog");
      await addDialog.getByLabel(/^employee$/i).selectOption({ label: "Owen Patel" });
      await addDialog.getByLabel(/^location$/i).selectOption({ label: "Digipark Sydney" });
      await addDialog.getByLabel(/^area$/i).selectOption({ label: "Manager/Supervisor" });
      await addDialog.getByLabel(/^date$/i).fill(day1);
      await addDialog.getByLabel(/^start time$/i).fill("12:00");
      await addDialog.getByLabel(/^end time$/i).fill("15:00");
      await addDialog.getByLabel(/unpaid break/i).fill("0");
      await addDialog.getByLabel(/^status$/i).selectOption({ label: "Draft" });
      await addDialog.getByRole("button", { name: /^save shift$/i }).click();
      await expect(addDialog).toBeVisible();
      const conflictAlert = addDialog.getByRole("alert");
      await expect(conflictAlert).toBeVisible();
      await expect(conflictAlert).toContainText(/overlap|conflict/i);
      await addDialog.getByRole("button", { name: /^cancel$/i }).click();
      await expect(addDialog).toBeHidden();
      await expectNoHorizontalOverflow(page, "manager mobile schedule after conflict validation");

      // Manager open-shifts list: employee request approve + direct assignment.
      const openSection = page.locator('[data-testid="open-shifts"]');
      await expect(openSection).toBeVisible();
      const requestCard = openSection.locator(
        `[data-testid="open-shift"][data-shift-id="${openRequestShift.id}"]`,
      );
      await expect(requestCard).toBeVisible();
      const requestRow = requestCard.locator('[data-testid="open-shift-request"]').first();
      await expect(requestRow).toContainText(/Tessa/i);
      await expectTouchTarget(
        requestRow.getByRole("button", { name: /^approve$/i }),
        "Open shift Approve",
      );
      await requestRow.getByRole("button", { name: /^approve$/i }).click();
      await expect
        .poll(async () => {
          const shift = expectJsonContent(
            await manager.get(`/api/shifts/${openRequestShift.id}`),
            200,
          ).shift;
          return Number(shift.employeeId);
        })
        .toBe(dir.staffId("tessa@kestrel.test"));

      const directCard = openSection.locator(
        `[data-testid="open-shift"][data-shift-id="${openDirectShift.id}"]`,
      );
      await expect(directCard).toBeVisible();
      await directCard
        .getByLabel(/^assign employee$/i)
        .selectOption({ label: "Tessa Brooks" });
      await expectTouchTarget(
        directCard.getByRole("button", { name: /^assign$/i }),
        "Open shift Assign",
      );
      await directCard.getByRole("button", { name: /^assign$/i }).click();
      await expect
        .poll(async () => {
          const shift = expectJsonContent(
            await manager.get(`/api/shifts/${openDirectShift.id}`),
            200,
          ).shift;
          return Number(shift.employeeId);
        })
        .toBe(dir.staffId("tessa@kestrel.test"));
      await expectNoHorizontalOverflow(page, "manager mobile schedule after open-shift actions");
    } finally {
      await resetAvailability(owen);
      await cleanupShifts(manager, createdShiftIds);
      await deleteLocationQuietly(manager, tempLocationId);
    }
  });

  test("AC-44: manager mobile Deputy Schedule add/edit/duplicate/draft publish/publish-all/delete actions", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const weekStart = weekStartOf("2027-10-18");
    const day1 = weekStart;
    const day2 = addDays(weekStart, 1);
    const day3 = addDays(weekStart, 2);
    const locationKp = dir.locationId("Digipark Sydney");
    const createdShiftIds: Array<number | string> = [];
    try {
      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
      const topbar = await expectDeputyManagerTopbar(page, /schedule/i);
      const schedule = page.locator('[data-testid="mobile-schedule"]');
      await expect(schedule).toBeVisible();

      // Create a draft shift via the Deputy mobile UI.
      await page.getByRole("button", { name: /^add shift$/i }).click();
      const addDialog = page.getByRole("dialog", { name: /^add shift$/i });
      await expectDialogFits(page, addDialog, "mobile schedule Add shift dialog");
      await addDialog.getByLabel(/^employee$/i).selectOption({ label: "Owen Patel" });
      await addDialog.getByLabel(/^location$/i).selectOption({ label: "Digipark Sydney" });
      await addDialog.getByLabel(/^area$/i).selectOption({ label: "Manager/Supervisor" });
      await addDialog.getByLabel(/^date$/i).fill(day1);
      await addDialog.getByLabel(/^start time$/i).fill("09:00");
      await addDialog.getByLabel(/^end time$/i).fill("13:00");
      await addDialog.getByLabel(/unpaid break/i).fill("0");
      await addDialog.getByLabel(/^notes$/i).fill("Phase 9 mobile draft created");
      await addDialog.getByLabel(/^status$/i).selectOption({ label: "Draft" });
      await addDialog.getByRole("button", { name: /^save shift$/i }).click();
      await expect(addDialog).toBeHidden();

      const scheduleBody = expectJsonContent(
        await manager.get(`/api/schedule?weekStart=${weekStart}&locationId=${locationKp}`),
        200,
      );
      const created = (scheduleBody.shifts as Array<any>).find(
        (shift) => shift.notes === "Phase 9 mobile draft created",
      );
      expect(created, "Add shift must create the draft").toBeTruthy();
      createdShiftIds.push(created.id);
      const row = schedule.locator(`[data-testid="mobile-shift"][data-shift-id="${created.id}"]`);
      await expect(row).toBeVisible();
      await expect(row).toHaveAttribute("data-status", "draft");

      // Manager shift row opens shift details; Edit opens the edit dialog and saves.
      await row.click();
      await expect(page).toHaveURL(new RegExp(`/shifts/${created.id}$`));
      await expectDeputyManagerTopbar(page, /shift details/i);
      await page.getByRole("button", { name: /^edit shift$/i }).click();
      let editDialog = page.getByRole("dialog", { name: /^edit shift$/i });
      await expectDialogFits(page, editDialog, "mobile schedule Edit shift dialog");
      await editDialog.getByLabel(/^end time$/i).fill("14:00");
      await editDialog.getByLabel(/^notes$/i).fill("Phase 9 mobile draft edited");
      await editDialog.getByRole("button", { name: /^save shift$/i }).click();
      await expect(editDialog).toBeHidden();
      const edited = expectJsonContent(await manager.get(`/api/shifts/${created.id}`), 200).shift;
      expect(edited.endTime).toBe("14:00");
      expect(edited.notes).toBe("Phase 9 mobile draft edited");
      expect(edited.status).toBe("draft");

      // Publish the draft from the edit dialog.
      await page.getByRole("button", { name: /^edit shift$/i }).click();
      editDialog = page.getByRole("dialog", { name: /^edit shift$/i });
      await editDialog.getByRole("button", { name: /^publish$/i }).click();
      await expect(editDialog).toBeHidden();
      await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
      await expect(row).toHaveAttribute("data-status", "published");

      // Unpublish then publish all drafts.
      await row.click();
      await expect(page).toHaveURL(new RegExp(`/shifts/${created.id}$`));
      await page.getByRole("button", { name: /^edit shift$/i }).click();
      editDialog = page.getByRole("dialog", { name: /^edit shift$/i });
      await editDialog.getByRole("button", { name: /^unpublish$/i }).click();
      await expect(editDialog).toBeHidden();
      const secondDraft = await createShift(manager, dir, "tessa@kestrel.test", {
        date: day3,
        startTime: "10:00",
        endTime: "14:00",
        breakMinutes: 0,
        locationId: locationKp,
        areaId: dir.areaId("Guest Experience"),
        notes: "Phase 9 publish-all sibling",
        status: "draft",
      });
      createdShiftIds.push(secondDraft.id);
      const openSource = await createShift(manager, dir, null, {
        date: day2,
        startTime: "09:00",
        endTime: "12:00",
        breakMinutes: 0,
        locationId: locationKp,
        areaId: dir.areaId("Reception and 7D Cinema"),
        notes: "Phase 9 duplicate source open",
        status: "published",
      });
      createdShiftIds.push(openSource.id);

      await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
      await expect(page.locator('[data-testid="mobile-schedule"]')).toBeVisible();
      await page.getByRole("button", { name: /^publish all drafts$/i }).click();
      await expect
        .poll(async () => {
          const first = expectJsonContent(await manager.get(`/api/shifts/${created.id}`), 200).shift;
          const second = expectJsonContent(
            await manager.get(`/api/shifts/${secondDraft.id}`),
            200,
          ).shift;
          return `${first.status}/${second.status}`;
        })
        .toBe("published/published");
      await expect(row).toHaveAttribute("data-status", "published");
      await expect(
        schedule.locator(`[data-testid="mobile-shift"][data-shift-id="${secondDraft.id}"]`),
      ).toHaveAttribute("data-status", "published");

      // Duplicate an open shift from its manager edit dialog; duplicate is a draft.
      const openRow = schedule.locator(
        `[data-testid="mobile-shift"][data-shift-id="${openSource.id}"]`,
      );
      await expect(openRow).toBeVisible();
      await openRow.click();
      await expect(page).toHaveURL(new RegExp(`/shifts/${openSource.id}$`));
      await page.getByRole("button", { name: /^edit shift$/i }).click();
      editDialog = page.getByRole("dialog", { name: /^edit shift$/i });
      await expectTouchTarget(
        editDialog.getByRole("button", { name: /^duplicate$/i }),
        "Edit shift Duplicate",
      );
      await editDialog.getByRole("button", { name: /^duplicate$/i }).click();
      await expect(editDialog).toBeHidden();
      let duplicateId = 0;
      await expect
        .poll(async () => {
          const body = expectJsonContent(
            await manager.get(`/api/schedule?weekStart=${weekStart}&locationId=${locationKp}`),
            200,
          );
          const duplicate = (body.shifts as Array<any>).find(
            (shift) =>
              Number(shift.id) !== Number(openSource.id) &&
              Number(shift.employeeId ?? 0) === 0 &&
              shift.date === day2 &&
              shift.startTime === "09:00" &&
              shift.endTime === "12:00" &&
              shift.status === "draft",
          );
          if (duplicate) duplicateId = Number(duplicate.id);
          return Boolean(duplicate);
        })
        .toBe(true);
      createdShiftIds.push(duplicateId);

      // Delete the duplicate via the manager edit dialog and confirm persisted deletion.
      await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
      const duplicateRow = page.locator(`[data-testid="mobile-shift"][data-shift-id="${duplicateId}"]`);
      await duplicateRow.click();
      await expect(page).toHaveURL(new RegExp(`/shifts/${duplicateId}$`));
      await page.getByRole("button", { name: /^edit shift$/i }).click();
      editDialog = page.getByRole("dialog", { name: /^edit shift$/i });
      await expectTouchTarget(
        editDialog.getByRole("button", { name: /^delete$/i }),
        "Edit shift Delete",
      );
      await editDialog.getByRole("button", { name: /^delete$/i }).click();
      await expect(editDialog).toBeHidden();
      await expect
        .poll(async () => {
          const response = await manager.get(`/api/shifts/${duplicateId}`);
          return response.status;
        })
        .toBe(404);
      await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
      await expect(page.locator(`[data-testid="mobile-shift"][data-shift-id="${duplicateId}"]`)).toHaveCount(0);
      await expectNoHorizontalOverflow(page, "manager mobile schedule after CRUD");
      await expect(topbar).toBeVisible();
    } finally {
      await cleanupShifts(manager, createdShiftIds);
    }
  });

  test("AC-44: manager mobile Timesheets Deputy review workspace, dialogs, actions and topbar add manual entry", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const weekStart = weekStartOf("2028-10-02");
    const snapshot = snapshotPhase3();
    let tempLocationId: number | null = null;
    try {
      const tempLocation = await createTemporaryLocation(manager, "Phase9 Timesheet Temp Location");
      tempLocationId = Number(tempLocation.id);
      dir.locations.push(tempLocation);
      const p1 = await createManualEntryFor(
        manager,
        dir,
        "owen@kestrel.test",
        weekStart,
        "09:00",
        "17:00",
        { breakMinutes: 30, notes: "Phase 9 pending owen edit+approve" },
      );
      const p2 = await createManualEntryFor(
        manager,
        dir,
        "tessa@kestrel.test",
        addDays(weekStart, 1),
        "10:00",
        "14:00",
        {
          breakMinutes: 0,
          notes: "Phase 9 pending tessa bulk",
          locationName: tempLocation.name,
        },
      );
      const approved = await createManualEntryFor(
        manager,
        dir,
        "owen@kestrel.test",
        addDays(weekStart, 2),
        "09:00",
        "12:00",
        { breakMinutes: 0, notes: "Phase 9 approved owen" },
      );
      await approveTimesheet(manager, approved.id);
      const rejected = await createManualEntryFor(
        manager,
        dir,
        "tessa@kestrel.test",
        addDays(weekStart, 3),
        "09:00",
        "11:00",
        { breakMinutes: 0, notes: "Phase 9 rejected tessa" },
      );
      await rejectTimesheet(manager, rejected.id, "Missing break");
      const p4 = await createManualEntryFor(
        manager,
        dir,
        "owen@kestrel.test",
        addDays(weekStart, 4),
        "09:00",
        "11:00",
        { breakMinutes: 0, notes: "Phase 9 pending owen reject" },
      );

      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto("/timesheets");
      await expectNoLegacyHeader(page);
      const topbar = await expectDeputyManagerTopbar(page, /timesheets/i);
      const topbarNew = topbar.getByRole("button", { name: /^new timesheet$/i });
      await expectTouchTarget(topbarNew, "Timesheets topbar +");
      await expectNoHorizontalOverflow(page, "manager mobile timesheets");

      const container = page.locator('[data-testid="manager-timesheets"]');
      await expect(container).toBeVisible();
      const filters = page.locator('[data-testid="timesheet-filters"]');
      await expect(filters).toBeVisible();
      await filters.getByLabel(/^week of$/i).fill(weekStart);
      const row = (id: number | string) =>
        container.locator(`[data-testid="manager-timesheet-entry"][data-entry-id="${id}"]`);
      await expect(row(p1.id)).toBeVisible();
      await expect(row(p2.id)).toBeVisible();
      await expect(row(approved.id)).toBeVisible();
      await expect(row(rejected.id)).toBeVisible();
      await expect(row(p4.id)).toBeVisible();
      await expect(row(p1.id)).toHaveAttribute("data-status", "pending");
      await expect(row(p1.id).locator('[data-testid="entry-status"]')).toContainText(/^pending$/i);
      await expect(row(approved.id).locator('[data-testid="entry-status"]')).toContainText(/^approved$/i);
      await expect(row(rejected.id).locator('[data-testid="entry-status"]')).toContainText(/^rejected$/i);
      await expect(row(rejected.id).locator('[data-testid="entry-rejection-reason"]')).toContainText(
        /missing break/i,
      );
      const cardStyles = await row(p1.id).evaluate((el) => {
        const style = getComputedStyle(el);
        return { borderRadius: Number.parseFloat(style.borderRadius), backgroundColor: style.backgroundColor };
      });
      expect(cardStyles.borderRadius, "Deputy mobile timesheet cards have 16px radius").toBeGreaterThanOrEqual(
        16,
      );
      expect(cardStyles.backgroundColor).toBe("rgb(255, 255, 255)");

      // Filters remain accessible/usable.
      for (const label of [/^week of$/i, /^employee$/i, /^status$/i, /^location$/i]) {
        await expectTouchTarget(filters.getByLabel(label), `Timesheet filter ${label}`);
      }
      await filters.getByLabel(/^employee$/i).selectOption({ label: "Owen Patel" });
      await expect(row(p1.id)).toBeVisible();
      await expect(row(p2.id)).toHaveCount(0);
      await filters.getByLabel(/^employee$/i).selectOption({ label: "All employees" });
      await expect(row(p2.id)).toBeVisible();
      await filters.getByLabel(/^status$/i).selectOption({ label: "Approved" });
      await expect(row(approved.id)).toBeVisible();
      await expect(row(p1.id)).toHaveCount(0);
      await filters.getByLabel(/^status$/i).selectOption({ label: "All statuses" });
      await filters.getByLabel(/^location$/i).selectOption({ label: tempLocation.name });
      await expect(row(p2.id)).toBeVisible();
      await expect(row(p1.id)).toHaveCount(0);
      await filters.getByRole("button", { name: /^clear filters$/i }).click();
      await filters.getByLabel(/^week of$/i).fill(weekStart);
      await expect(row(p1.id)).toBeVisible();

      // Edit dialog fits 390px and recalculates payable.
      await expectTouchTarget(
        row(p1.id).getByRole("button", { name: /^edit$/i }),
        "Timesheet row Edit",
      );
      await row(p1.id).getByRole("button", { name: /^edit$/i }).click();
      const editDialog = page.getByRole("dialog", { name: /^edit timesheet entry$/i });
      await expectDialogFits(page, editDialog, "mobile manager timesheet edit dialog");
      await expectTouchTarget(
        editDialog.getByRole("button", { name: /^save entry$/i }),
        "Save entry",
      );
      await editDialog.getByLabel(/^end time$/i).fill("18:00");
      await editDialog.getByLabel(/unpaid break/i).fill("45");
      await editDialog.getByLabel(/^notes$/i).fill("Phase 9 timesheet edited");
      await editDialog.getByRole("button", { name: /^save entry$/i }).click();
      await expect(editDialog).toBeHidden();
      await expect(row(p1.id).locator('[data-testid="entry-payable"]')).toHaveAttribute(
        "data-payable-minutes",
        "495",
      );
      const editedP1 = await getTimesheetEntry(manager, p1.id);
      expect(Number(editedP1.payableMinutes)).toBe(495);
      expect(editedP1.notes).toBe("Phase 9 timesheet edited");

      // Approve one pending entry, then reopen it.
      await expectTouchTarget(
        row(p1.id).getByRole("button", { name: /^approve$/i }),
        "Timesheet row Approve",
      );
      await row(p1.id).getByRole("button", { name: /^approve$/i }).click();
      await expect(row(p1.id)).toHaveAttribute("data-status", "approved");
      expect((await getTimesheetEntry(manager, p1.id)).status).toBe("approved");
      await row(p1.id).getByRole("button", { name: /^reopen$/i }).click();
      await expect(row(p1.id)).toHaveAttribute("data-status", "pending");
      expect((await getTimesheetEntry(manager, p1.id)).status).toBe("pending");

      // Reject with a required reason.
      await expectTouchTarget(
        row(p4.id).getByRole("button", { name: /^reject$/i }),
        "Timesheet row Reject",
      );
      await row(p4.id).getByRole("button", { name: /^reject$/i }).click();
      const rejectDialog = page.getByRole("dialog", { name: /^reject timesheet entry$/i });
      await expectDialogFits(page, rejectDialog, "mobile manager reject dialog");
      await rejectDialog.getByRole("button", { name: /^confirm rejection$/i }).click();
      await expect(rejectDialog).toBeVisible();
      await expect(rejectDialog.getByRole("alert")).toBeVisible();
      expect((await getTimesheetEntry(manager, p4.id)).status).toBe("pending");
      await rejectDialog.getByLabel(/rejection reason/i).fill("Incorrect break");
      await rejectDialog.getByRole("button", { name: /^confirm rejection$/i }).click();
      await expect(rejectDialog).toBeHidden();
      await expect(row(p4.id)).toHaveAttribute("data-status", "rejected");
      const rejectedP4 = await getTimesheetEntry(manager, p4.id);
      expect(rejectedP4.status).toBe("rejected");
      expect(rejectedP4.rejectionReason).toBe("Incorrect break");

      // Topbar + opens the Add manual entry dialog; save a manual entry.
      await topbarNew.click();
      const manualDialog = page.getByRole("dialog", { name: /^add manual entry$/i });
      await expectDialogFits(page, manualDialog, "mobile manager add manual dialog from topbar");
      await manualDialog.getByLabel(/^employee$/i).selectOption({ label: "Tessa Brooks" });
      await manualDialog.getByLabel(/^location$/i).selectOption({ label: "Digipark Sydney" });
      await manualDialog.getByLabel(/^area$/i).selectOption({ label: "Guest Experience" });
      const manualDate = addDays(weekStart, 5);
      await manualDialog.getByLabel(/^date$/i).fill(manualDate);
      await manualDialog.getByLabel(/^start time$/i).fill("09:00");
      await manualDialog.getByLabel(/^end time$/i).fill("13:00");
      await manualDialog.getByLabel(/unpaid break/i).fill("30");
      await manualDialog.getByLabel(/^notes$/i).fill("Phase 9 topbar manual entry");
      await expectTouchTarget(
        manualDialog.getByRole("button", { name: /^save entry$/i }),
        "Save entry",
      );
      await manualDialog.getByRole("button", { name: /^save entry$/i }).click();
      await expect(manualDialog).toBeHidden();
      await expectNoHorizontalOverflow(page, "manager mobile manual entry dialog closed");

      const weekEntries = await listTimesheets(manager, { weekStart });
      const manualCreated = (weekEntries.entries as Array<any>).find(
        (entry) => entry.notes === "Phase 9 topbar manual entry",
      );
      expect(manualCreated, "topbar + manual entry must be created").toBeTruthy();
      expect(manualCreated.status).toBe("pending");
      expect(manualCreated.source).toBe("manual");
      await filters.getByLabel(/^week of$/i).fill(weekStart);
      await expect(row(manualCreated.id)).toBeVisible();

      // Bulk approve selected pending entries (p2 + manual entry).
      const bulkButton = container.getByRole("button", { name: /^approve selected$/i });
      await expect(bulkButton).toBeDisabled();
      await container.getByRole("checkbox", { name: `Select entry ${p2.id}` }).check();
      await container.getByRole("checkbox", { name: `Select entry ${manualCreated.id}` }).check();
      await expect(bulkButton).toBeEnabled();
      await bulkButton.click();
      await expect(row(p2.id)).toHaveAttribute("data-status", "approved");
      await expect(row(manualCreated.id)).toHaveAttribute("data-status", "approved");
      expect((await getTimesheetEntry(manager, p2.id)).status).toBe("approved");
      expect((await getTimesheetEntry(manager, manualCreated.id)).status).toBe("approved");

      // Existing visible Add manual entry trigger remains usable and Escape closes the dialog.
      const addManual = page.getByRole("button", { name: /^add manual entry$/i });
      await expectTouchTarget(addManual, "Add manual entry");
      await addManual.click();
      await expect(manualDialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(manualDialog).toBeHidden();
      await expect(addManual).toBeFocused();
      await expectNoHorizontalOverflow(page, "manager mobile timesheets after review actions");
    } finally {
      await cleanupPhase3(snapshot, { manager });
      await deleteLocationQuietly(manager, tempLocationId);
    }
  });

  test("AC-44: manager mobile Team Deputy news authoring, messaging controls, thread overlay and new DM", async ({
    page,
  }) => {
    const manager = await managerClient();
    const snapshot = snapshotPhase5();
    try {
      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto("/team");
      await expectNoLegacyHeader(page);
      const topbar = await expectDeputyManagerTopbar(page, /team/i, /kestrel pavilion/i);
      const topbarPlus = topbar.getByRole("button", { name: /^new news post or message$/i });
      await expectTouchTarget(topbarPlus, "Team topbar +");
      await expectNoHorizontalOverflow(page, "manager mobile team");

      await expect(page.locator('[data-testid="team-page"]')).toBeVisible();
      const feed = page.locator('[data-testid="news-feed"]');
      await expect(feed).toBeVisible();
      const seeded = feed.locator('[data-testid="news-post"]').filter({ hasText: SEEDED_NEWS_TITLE });
      await expect(seeded).toBeVisible();
      await expect(seeded.locator('[data-testid="news-author"]')).toContainText(/maya/i);
      await expect(seeded.locator('[data-testid="news-timestamp"]')).toHaveAttribute(
        "datetime",
        /.+/,
      );

      // Topbar + opens the New announcement dialog; manager create/edit/delete persists.
      await topbarPlus.click();
      let dialog = page.getByRole("dialog", { name: /^new announcement$/i });
      await expectDialogFits(page, dialog, "mobile manager new announcement dialog");
      await expectTouchTarget(
        dialog.getByRole("button", { name: /^save announcement$/i }),
        "Save announcement",
      );
      await dialog.getByLabel(/^title$/i).fill("Phase 9 mobile manager news");
      await dialog.getByLabel(/^body$/i).fill("Manager mobile authoring in Deputy style.");
      await dialog.getByRole("button", { name: /^save announcement$/i }).click();
      await expect(dialog).toBeHidden();
      const createdCard = feed
        .locator('[data-testid="news-post"]')
        .filter({ hasText: "Phase 9 mobile manager news" });
      await expect(createdCard).toBeVisible();
      await expect(createdCard.locator('[data-testid="news-author"]')).toContainText(/maya/i);
      await expect(createdCard.locator('[data-testid="news-timestamp"]')).toHaveAttribute(
        "datetime",
        /.+/,
      );
      expect(
        (await listNews(manager)).some((post) => post.title === "Phase 9 mobile manager news"),
      ).toBe(true);

      await createdCard.getByRole("button", { name: /^edit$/i }).click();
      dialog = page.getByRole("dialog", { name: /^edit announcement$/i });
      await expectDialogFits(page, dialog, "mobile manager edit announcement dialog");
      await expect(dialog.getByLabel(/^title$/i)).toHaveValue("Phase 9 mobile manager news");
      await dialog.getByLabel(/^title$/i).fill("Phase 9 mobile manager news edited");
      await dialog.getByRole("button", { name: /^save announcement$/i }).click();
      await expect(dialog).toBeHidden();
      const editedCard = feed
        .locator('[data-testid="news-post"]')
        .filter({ hasText: "Phase 9 mobile manager news edited" });
      await expect(editedCard).toBeVisible();
      await editedCard.getByRole("button", { name: /^delete$/i }).click();
      await expect(editedCard).toHaveCount(0);
      expect(
        (await listNews(manager)).some((post) => post.title.includes("Phase 9 mobile manager news")),
      ).toBe(false);

      const messaging = page.locator('[data-testid="messaging"]');
      await expect(messaging).toBeVisible();
      for (const filter of ["all", "unread", "direct", "channels"]) {
        await expectTouchTarget(
          messaging.locator(`[data-testid="filter-chip"][data-filter="${filter}"]`),
          `Team filter chip ${filter}`,
        );
      }
      const unreadChip = messaging.locator('[data-testid="filter-chip"][data-filter="unread"]');
      await unreadChip.click();
      await expect(unreadChip).toHaveAttribute("aria-pressed", "true");
      await messaging.locator('[data-testid="filter-chip"][data-filter="all"]').click();
      await expect(
        messaging.locator('[data-testid="filter-chip"][data-filter="all"]'),
      ).toHaveAttribute("aria-pressed", "true");

      const conversationList = messaging.locator('[data-testid="conversation-list"]');
      await expect(conversationList).toBeVisible();
      const firstConversation = conversationList
        .locator('[data-testid="conversation-item"]')
        .first();
      await expect(firstConversation).toBeVisible();
      await expect(firstConversation.locator('[data-testid="conversation-name"]')).not.toBeEmpty();
      await expect(firstConversation.locator('[data-testid="conversation-preview"]')).not.toBeEmpty();
      await firstConversation.click();
      const thread = page.locator('[data-testid="thread"]');
      await expect(thread).toBeVisible();
      const back = thread.getByRole("button", { name: /^back to messages$/i });
      await expectTouchTarget(back, "Team thread Back to messages");
      await back.click();
      await expect(thread).toHaveCount(0);
      await expect(conversationList).toBeVisible();
      await expectNoHorizontalOverflow(page, "manager mobile team thread closed");

      await conversationList.locator('[data-testid="conversation-item"]').first().click();
      const openThread = page.locator('[data-testid="thread"]');
      await expect(openThread).toBeVisible();
      const messageInput = openThread.locator('[data-testid="message-input"]');
      const sendButton = openThread.locator('[data-testid="message-send"]');
      await expectTouchTarget(sendButton, "Team send message");
      await messageInput.fill("Phase 9 manager mobile hello");
      await sendButton.click();
      await expect(openThread.locator('[data-testid="message-body"]').last()).toHaveText(
        "Phase 9 manager mobile hello",
      );
      const conversations = await listConversations(manager);
      expect(
        conversations.some(
          (conversation: Record<string, any>) =>
            conversation.lastMessage?.body === "Phase 9 manager mobile hello",
        ),
      ).toBe(true);

      const newDm = page.getByRole("button", { name: /^new direct message$/i });
      await expectTouchTarget(newDm, "New direct message");
      await newDm.click();
      const dmDialog = page.getByRole("dialog", { name: /^new direct message$/i });
      await expectDialogFits(page, dmDialog, "mobile manager new direct message dialog");
      await dmDialog.getByLabel(/^teammate$/i).selectOption({ label: "Tessa Brooks" });
      await dmDialog.getByRole("button", { name: /^start conversation$/i }).click();
      await expect(dmDialog).toBeHidden();
      await expect(page.locator('[data-testid="thread"]')).toBeVisible();
      await expect(page.locator('[data-testid="thread-title"]')).toContainText(/tessa/i);
      await expectNoHorizontalOverflow(page, "manager mobile team after messaging actions");
    } finally {
      await cleanupPhase5(snapshot, { manager });
    }
  });

  test("AC-44: manager mobile shift details Deputy rows, back to Schedule and manager-only Edit action", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const createdShiftIds: Array<number | string> = [];
    try {
      const published = await createShift(manager, dir, "owen@kestrel.test", {
        date: "2028-09-04",
        startTime: "09:00",
        endTime: "17:00",
        breakMinutes: 30,
        locationId: dir.locationId("Digipark Sydney"),
        areaId: dir.areaId("Guest Experience"),
        notes: "Phase 9 shift details note",
        status: "published",
      });
      createdShiftIds.push(published.id);
      const draft = await createShift(manager, dir, "tessa@kestrel.test", {
        date: "2028-09-05",
        startTime: "10:00",
        endTime: "14:00",
        breakMinutes: 0,
        locationId: dir.locationId("Digipark Sydney"),
        areaId: dir.areaId("Guest Experience"),
        notes: "Phase 9 manager draft detail",
        status: "draft",
      });
      createdShiftIds.push(draft.id);

      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto(`/shifts/${published.id}`);
      await expectNoLegacyHeader(page);
      const topbar = await expectDeputyManagerTopbar(page, /shift details/i);
      const back = topbar.getByRole("link", { name: /^back$/i });
      await expectTouchTarget(back, "Shift details Back");
      await expect(back).toHaveAttribute("href", "/schedule");
      await expectNoHorizontalOverflow(page, "manager mobile shift details");

      const pageRoot = page.locator(".dep-shift-page");
      await expect(pageRoot).toBeVisible();
      await expect(pageRoot).toContainText(/Owen Patel/);
      await expect(pageRoot).toContainText(/Monday, 4 September 2028/i);
      await expect(pageRoot).toContainText(`9:00 am ${EN_DASH} 5:00 pm`);
      await expect(pageRoot).toContainText(/7h 30m/i);
      await expect(pageRoot).toContainText(/Digipark Sydney/);
      await expect(pageRoot).toContainText(/Guest Experience/);
      await expect(pageRoot).toContainText(/Meal Break \(unpaid\)/i);
      await expect(pageRoot).toContainText(/30 min/);
      await expect(pageRoot).toContainText("Phase 9 shift details note");
      await expect(page.getByRole("button", { name: /^request shift$/i })).toHaveCount(0);
      await expect(page.getByRole("button", { name: /^can'?t work$/i })).toHaveCount(0);

      const editAction = page.getByRole("button", { name: /^edit shift$/i });
      await expectTouchTarget(editAction, "Manager Edit shift");
      await editAction.click();
      const editDialog = page.getByRole("dialog", { name: /^edit shift$/i });
      await expectDialogFits(page, editDialog, "mobile manager shift edit dialog");
      await expect(editDialog.getByLabel(/^end time$/i)).toHaveValue("17:00");
      await expect(editDialog.getByLabel(/^notes$/i)).toHaveValue("Phase 9 shift details note");
      await editDialog.getByLabel(/^end time$/i).fill("18:00");
      await editDialog.getByLabel(/^notes$/i).fill("Phase 9 shift details edited");
      await editDialog.getByRole("button", { name: /^save shift$/i }).click();
      await expect(editDialog).toBeHidden();
      const updated = expectJsonContent(await manager.get(`/api/shifts/${published.id}`), 200).shift;
      expect(updated.endTime).toBe("18:00");
      expect(updated.notes).toBe("Phase 9 shift details edited");
      await page.goto(`/shifts/${published.id}`);
      await expect(page.locator(".dep-shift-page")).toContainText(
        `9:00 am ${EN_DASH} 6:00 pm`,
      );
      await expect(page.locator(".dep-shift-page")).toContainText("Phase 9 shift details edited");

      await back.click();
      await expect(page).toHaveURL(/\/schedule(?:\?.*)?$/);
      await expect(page.locator('[data-testid="mobile-schedule"]')).toBeVisible();

      // Draft shifts remain manager-visible with manager Edit action.
      await page.goto(`/shifts/${draft.id}`);
      await expectDeputyManagerTopbar(page, /shift details/i);
      const draftRoot = page.locator(".dep-shift-page");
      await expect(draftRoot).toBeVisible();
      await expect(draftRoot).toContainText(/Tessa Brooks/);
      await expect(draftRoot).toContainText(`10:00 am ${EN_DASH} 2:00 pm`);
      await expect(draftRoot).toContainText("Phase 9 manager draft detail");
      await expect(page.getByRole("button", { name: /^edit shift$/i })).toBeVisible();
      await expect(page.getByRole("button", { name: /^request shift$/i })).toHaveCount(0);
      await expect(page.getByRole("button", { name: /^can'?t work$/i })).toHaveCount(0);
      await expectNoHorizontalOverflow(page, "manager mobile draft shift details");
    } finally {
      await cleanupShifts(manager, createdShiftIds);
    }
  });
});

test.describe("Phase 9 desktop manager regression", () => {
  test.use({ viewport: DESKTOP });

  test("AC-46: desktop manager shell, legacy clock card and Schedule/Timesheets/Team/shift details stay unchanged", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const createdShiftIds: Array<number | string> = [];
    try {
      const shift = await createShift(manager, dir, "owen@kestrel.test", {
        date: "2028-09-06",
        startTime: "09:00",
        endTime: "17:00",
        breakMinutes: 30,
        locationId: dir.locationId("Digipark Sydney"),
        areaId: dir.areaId("Manager/Supervisor"),
        notes: "Phase 9 desktop regression",
        status: "published",
      });
      createdShiftIds.push(shift.id);

      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto("/home");
      await expect(page.locator(".hl-app--manager")).toBeVisible();
      const header = page.locator(".hl-app-header");
      await expect(header).toBeVisible();
      const headerBox = await header.boundingBox();
      expect(headerBox, "desktop manager header must render").not.toBeNull();
      expect(Math.round(headerBox!.height), "desktop manager top bar stays 64px").toBe(64);
      await expect(desktopNav(page)).toBeVisible();
      await expect(page.locator('[data-testid="deputy-topbar"]')).toHaveCount(0);
      await expect(page.locator('[data-testid="deputy-account-drawer"]')).toHaveCount(0);
      await expect(mobileNav(page)).toBeHidden();
      await expect(page.locator('[data-testid="manager-dashboard"]')).toBeVisible();
      const card = page.locator('[data-testid="clock-card"]');
      await expect(card).toBeVisible();
      for (const name of [/^scheduled shift$/i, /^unscheduled shift$/i]) {
        await expect(card.getByRole("radio", { name })).toBeVisible();
      }
      await expect(card.getByLabel(/^today's shift$/i)).toBeVisible();
      await expect(card.getByLabel(/^clock notes$/i)).toBeVisible();
      await expect(card.getByRole("button", { name: /^clock in$/i })).toBeVisible();
      await expectNoHorizontalOverflow(page, "desktop manager home");

      await page.goto("/schedule");
      await expect(page.locator(".hl-app-header")).toBeVisible();
      await expect(page.locator('[data-testid="deputy-topbar"]')).toHaveCount(0);
      await expect(page.locator('[data-testid="schedule-toolbar"]')).toBeVisible();
      await expect(page.locator('[data-testid="week-grid"]')).toBeVisible();
      await expect(page.locator('[data-testid="day-column"]')).toHaveCount(7);
      await expect(page.locator('[data-testid="mobile-schedule"]')).toBeHidden();
      await expect(page.getByRole("button", { name: /^add shift$/i })).toBeVisible();
      await expectNoHorizontalOverflow(page, "desktop manager schedule");

      await page.goto("/timesheets");
      await expect(page.locator(".hl-app-header")).toBeVisible();
      await expect(page.locator('[data-testid="deputy-topbar"]')).toHaveCount(0);
      await expect(page.locator('[data-testid="manager-timesheets"]')).toBeVisible();
      await expect(page.locator('[data-testid="timesheet-filters"]')).toBeVisible();
      await expectNoHorizontalOverflow(page, "desktop manager timesheets");

      await page.goto("/team");
      await expect(page.locator(".hl-app-header")).toBeVisible();
      await expect(page.locator('[data-testid="deputy-topbar"]')).toHaveCount(0);
      await expect(page.locator('[data-testid="team-page"]')).toBeVisible();
      await expect(page.locator('[data-testid="news-feed"]')).toBeVisible();
      await expect(page.locator('[data-testid="messaging"]')).toBeVisible();
      await expect(page.locator('[data-testid="news-new-button"]')).toBeVisible();
      await expectNoHorizontalOverflow(page, "desktop manager team");

      await page.goto(`/shifts/${shift.id}`);
      await expect(page.locator(".hl-app-header")).toBeVisible();
      await expect(page.locator('[data-testid="deputy-topbar"]')).toHaveCount(0);
      await expect(page.locator(".dep-shift-page")).toBeVisible();
      await expect(page.locator(".hl-page-head.dep-desktop-only h1")).toContainText(/shift details/i);
      await expect(page.locator(".dep-shift-page")).toContainText("Phase 9 desktop regression");
      await expect(page.getByRole("button", { name: /^request shift$/i })).toHaveCount(0);
      await expect(page.getByRole("button", { name: /^can'?t work$/i })).toHaveCount(0);
      await expectNoHorizontalOverflow(page, "desktop manager shift details");
    } finally {
      await cleanupShifts(manager, createdShiftIds);
    }
  });
});
