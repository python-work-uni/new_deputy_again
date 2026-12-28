import { test, expect } from "@playwright/test";
import { SEED_PASSWORD } from "./support/env";
import {
  cleanupShifts,
  createShift,
  loadDirectory,
  managerClient,
} from "./support/phase2";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";

// Phase 6: Deputy employee mobile UI/UX findings implemented from
// docs/deputy-ui-ux-spec.md — design tokens/themes, account drawer,
// preferences/festive mode, home cards, schedule day/week views + shift
// details, availability/leave sheets, team hub and new timesheet sheet.

test.describe("Deputy employee mobile UI/UX", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("AC-36: employee mobile design system, home card stack, account drawer, preferences dark theme and festive mode", async ({
    page,
  }) => {
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await expect(page.locator(".hl-app--employee")).toBeVisible();

    const topbar = page.locator('[data-testid="deputy-topbar"]');
    await expect(topbar).toBeVisible();
    await expect(topbar.locator("h1")).toContainText(/home/i);
    await expect(topbar).toContainText(/kestrel pavilion/i);
    await expect(topbar.getByRole("link", { name: /^notifications$/i })).toBeVisible();

    const shellColours = await page.evaluate(() => {
      const app = document.querySelector(".hl-app--employee") as HTMLElement | null;
      const nav = document.querySelector(".hl-mobile-nav") as HTMLElement | null;
      return {
        ground: app ? getComputedStyle(app).backgroundColor : "",
        navHeight: nav ? Math.round(nav.getBoundingClientRect().height) : 0,
        navRadius: nav ? Number.parseFloat(getComputedStyle(nav).borderRadius) : 0,
      };
    });
    expect(shellColours.ground).toBe("rgb(244, 242, 248)");
    expect(shellColours.navHeight).toBeGreaterThanOrEqual(60);
    expect(shellColours.navHeight).toBeLessThanOrEqual(68);
    expect(shellColours.navRadius).toBeGreaterThanOrEqual(28);

    const nav = page.getByRole("navigation", { name: "Mobile navigation" });
    for (const [name, href] of [
      ["Home", "/home"],
      ["Team", "/team"],
      ["Schedule", "/schedule"],
      ["Timesheets", "/timesheets"],
    ] as const) {
      const link = nav.getByRole("link", { name, exact: true });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", href);
    }

    const clockCard = page.locator('[data-testid="clock-card"]');
    await expect(clockCard).toBeVisible();
    await expect(clockCard.getByText(/^No scheduled shifts$/)).toBeVisible();
    await expect(clockCard.getByRole("radio")).toHaveCount(0);
    await expect(clockCard.getByLabel(/^today's shift$/i)).toHaveCount(0);
    await expect(clockCard.getByLabel(/^clock location$/i)).toBeHidden();
    await expect(clockCard.getByLabel(/^clock area$/i)).toBeHidden();
    await expect(clockCard.getByRole("button", { name: /^clock in$/i })).toBeHidden();
    const unscheduledCta = clockCard.getByRole("button", { name: /^start unscheduled shift$/i });
    await expect(unscheduledCta).toBeVisible();
    await unscheduledCta.click();
    await expect(clockCard.getByRole("radio")).toHaveCount(0);
    await expect(clockCard.getByLabel(/^clock location$/i)).toBeVisible();
    await expect(clockCard.getByLabel(/^clock area$/i)).toBeVisible();
    await expect(clockCard.getByRole("button", { name: /^clock in$/i })).toBeVisible();
    await expect(clockCard.getByLabel(/^clock notes$/i)).toHaveCount(0);

    await expect(page.locator('[data-testid="upcoming-shifts"]')).toBeVisible();
    await expect(page.getByRole("link", { name: /^all upcoming shifts$/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /^available shifts$/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /^timesheets$/i }).first()).toBeVisible();
    for (const heading of [/^pay$/i, /^time off$/i, /^tasks$/i]) {
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    }

    await page.getByRole("button", { name: /account menu/i }).click();
    const drawer = page.locator('[data-testid="deputy-account-drawer"]');
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("link", { name: /^profile$/i })).toBeVisible();
    await expect(drawer.getByRole("link", { name: /^payroll$/i })).toBeVisible();
    await expect(drawer.getByRole("link", { name: /^preferences$/i })).toBeVisible();
    await expect(drawer.getByRole("button", { name: /^log out$/i })).toBeVisible();
    await expect(drawer).toContainText(/businesses/i);
    await expect(drawer).toContainText(/kestrel pavilion/i);
    await drawer.getByRole("link", { name: /preferences/i }).click();
    await expect(page).toHaveURL(/\/preferences$/);

    await expect(page.getByRole("heading", { name: "Preferences" }).first()).toBeVisible();
    const override = page.getByRole("switch", { name: /^override theme$/i });
    const dark = page.getByRole("switch", { name: /^dark theme$/i });
    await expect(override).toHaveAttribute("aria-checked", "false");
    await expect(dark).toBeDisabled();
    await override.click();
    await expect(dark).toBeEnabled();
    await dark.click();
    await expect(page.locator(".hl-app--employee")).toHaveAttribute("data-dep-theme", "dark");
    const darkGround = await page.locator(".hl-app--employee").evaluate((el) => {
      return getComputedStyle(el).backgroundColor;
    });
    expect(darkGround).toBe("rgb(20, 12, 44)");

    await page.reload();
    await expect(page.locator(".hl-app--employee")).toHaveAttribute("data-dep-theme", "dark");
    await expect(page.getByRole("switch", { name: /^override theme$/i })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(page.getByRole("switch", { name: /^dark theme$/i })).toHaveAttribute(
      "aria-checked",
      "true",
    );

    await page.getByRole("switch", { name: /^snow$/i }).click();
    await page.getByRole("switch", { name: /^lights$/i }).click();
    await page.goto("/home");
    await expect(page.locator('[data-testid="deputy-festive-snow"]')).toBeVisible();
    await expect(page.locator('[data-testid="deputy-festive-lights"]')).toBeVisible();
    await expectNoHorizontalOverflow(page, "employee mobile home dark festive");
  });

  test("AC-37: employee mobile schedule day list, month calendar, week grid and shift details for own/open shifts", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const created: Array<number | string> = [];
    try {
      const own = await createShift(manager, dir, "owen@kestrel.test", {
        date: "2028-08-07",
        startTime: "11:00",
        endTime: "19:00",
        breakMinutes: 30,
        notes: "Guest experience until 6pm then reception",
        status: "published",
      });
      created.push(own.id);
      const open = await createShift(manager, dir, null, {
        date: "2028-08-08",
        startTime: "10:30",
        endTime: "18:00",
        breakMinutes: 0,
        status: "published",
        locationId: dir.locationId("Kestrel Pavilion"),
        areaId: dir.areaId("Manager/Supervisor"),
      });
      created.push(open.id);

      await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
      await page.goto("/schedule?weekStart=2028-08-07");
      await expect(page.locator('[data-testid="deputy-topbar"] h1')).toContainText(/kestrel pavilion/i);
      await expect(page.locator('[data-testid="schedule-toolbar"]')).toBeHidden();

      const schedule = page.locator('[data-testid="mobile-schedule"]');
      await expect(schedule).toBeVisible();
      await expect(page.locator(".hl-dep-datebar-label")).toContainText(/7 Aug/i);
      const ownRow = schedule.locator(`[data-testid="mobile-shift"][data-shift-id="${own.id}"]`);
      await expect(ownRow).toBeVisible();
      await expect(ownRow).toContainText(/owen/i);
      await expect(ownRow).toContainText(/11:00 am - 7:00 pm/i);
      await expect(ownRow).toContainText(/manager\/supervisor/i);

      await page.locator(".hl-dep-datebar-label").click();
      await expect(page.locator('[data-testid="deputy-month-calendar"]')).toBeVisible();
      await page.locator('[data-testid="deputy-month-calendar"] [data-date="2028-08-08"]').click();
      await expect(page.locator(".hl-dep-datebar-label")).toContainText(/8 Aug/i);
      const openRow = schedule.locator(`[data-testid="mobile-shift"][data-shift-id="${open.id}"]`);
      await expect(openRow).toContainText(/open shift/i);

      await page.locator(".hl-dep-datebar-label").click();
      await page
        .locator('[data-testid="deputy-month-calendar"] [data-date="2028-08-07"]')
        .click();
      const ownRowAgain = schedule.locator(
        `[data-testid="mobile-shift"][data-shift-id="${own.id}"]`,
      );
      await expect(ownRowAgain).toBeVisible();
      await ownRowAgain.click();
      await expect(page).toHaveURL(new RegExp(`/shifts/${own.id}$`));
      await expect(page.locator(".dep-shift-page")).toContainText(/august 2028/i);
      await expect(page.locator(".dep-shift-page")).toContainText(/11:00 am – 7:00 pm/i);
      await expect(page.locator(".dep-shift-page")).toContainText(/manager\/supervisor/i);
      await expect(page.locator(".dep-shift-page")).toContainText(/guest experience until 6pm/i);
      await expect(page.getByRole("button", { name: /^can'?t work$/i })).toBeVisible();

      await page.goto("/schedule?weekStart=2028-08-07");
      await expect(page.locator('[data-testid="mobile-schedule"]')).toBeVisible();
      await page.getByRole("button", { name: /^toggle schedule view$/i }).click();
      const weekGrid = page.locator('[data-testid="deputy-week-grid"]');
      await expect(weekGrid).toBeVisible();
      await expect(weekGrid.locator('[data-testid="mobile-week-strip"]')).toBeVisible();
      const block = weekGrid.locator(`[data-testid="deputy-week-block"][data-shift-id="${own.id}"]`);
      await expect(block).toBeVisible();
      await expect(block).toContainText(/11:00a/);
      await expect(block).toContainText(/7:00pm/);
      const openBlock = weekGrid.locator(
        `[data-testid="deputy-week-block"][data-shift-id="${open.id}"]`,
      );
      await expect(openBlock).toContainText(/open/i);
      await page.getByRole("button", { name: /^toggle schedule view$/i }).click();
      await expect(schedule).toBeVisible();

      await page.goto(`/shifts/${open.id}`);
      await expect(page.locator(".dep-shift-page")).toContainText(/open shift/i);
      await page.getByRole("button", { name: /^request shift$/i }).click();
      await expect(page.getByRole("button", { name: /^withdraw request$/i })).toBeVisible();
      await page.getByRole("button", { name: /^withdraw request$/i }).click();
      await expect(page.getByRole("button", { name: /^request shift$/i })).toBeVisible();
      await expect(page.getByRole("button", { name: /^can'?t work$/i })).toHaveCount(0);

      await page.goto("/schedule?weekStart=2028-08-07");
      await expectNoHorizontalOverflow(page, "employee mobile schedule");
    } finally {
      await cleanupShifts(manager, created);
    }
  });

  test("AC-38: employee mobile availability list/add sheet and leave empty state/FAB request sheet", async ({
    page,
  }) => {
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await page.goto("/availability");
    const availability = page.locator('[data-testid="deputy-availability"]');
    await expect(availability).toBeVisible();
    await expect(availability.getByRole("heading", { name: /^one off$/i })).toBeVisible();
    await expect(availability.getByRole("heading", { name: /^recurring$/i })).toBeVisible();
    for (const day of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]) {
      await expect(
        availability.locator(`[data-testid="availability-recurring-row"][data-weekday="${day.toLowerCase()}"]`),
      ).toBeVisible();
    }
    await expect(availability.getByText(/● Available/).first()).toBeVisible();

    await page.getByRole("button", { name: /^add availability$/i }).click();
    const sheet = page.getByRole("dialog", { name: /^add availability$/i });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("button", { name: /^unavailable$/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await sheet.getByRole("button", { name: /^available$/i }).click();
    await expect(sheet.getByRole("button", { name: /^available$/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const allDay = sheet.getByRole("switch", { name: /^all day$/i });
    await expect(allDay).toHaveAttribute("aria-checked", "true");
    await allDay.click();
    await expect(sheet.getByLabel(/^start time$/i)).toBeVisible();
    await expect(sheet.getByLabel(/^end time$/i)).toBeVisible();
    await sheet.getByRole("button", { name: /repeat/i }).click();
    const repeatMenu = sheet.getByRole("listbox", { name: /repeat options/i });
    await expect(repeatMenu).toBeVisible();
    for (const option of ["Doesn't repeat", "Every Week", "Every 2 Weeks", "Every 4 Weeks"]) {
      await expect(repeatMenu.getByRole("option", { name: new RegExp(option, "i") })).toBeVisible();
    }
    await repeatMenu.getByRole("option", { name: /every week/i }).click();
    await expect(sheet.getByText(/repeat on days/i)).toBeVisible();
    await expect(sheet.getByRole("button", { name: /save availability/i })).toBeVisible();
    await sheet.getByRole("button", { name: /^back$/i }).click();
    await expect(sheet).toBeHidden();
    await expectNoHorizontalOverflow(page, "employee mobile availability");

    await page.goto("/leave");
    const leave = page.locator('[data-testid="deputy-leave"]');
    await expect(leave).toBeVisible();
    await expect(leave).toContainText("You haven't requested any leave.");
    await expect(leave).toContainText("Tap '+' to do so.");
    await page.getByRole("button", { name: /^new leave request$/i }).click();
    const leaveSheet = page.getByRole("dialog", { name: /^leave request$/i });
    await expect(leaveSheet).toBeVisible();
    await expect(leaveSheet.getByLabel(/^leave type$/i)).toBeVisible();
    await expect(leaveSheet.getByLabel(/^start date$/i)).toBeVisible();
    await expect(leaveSheet.getByLabel(/^end date$/i)).toBeVisible();
    await expect(leaveSheet.getByLabel(/^reason$/i)).toBeVisible();
    await leaveSheet.getByRole("button", { name: /^back$/i }).click();
    await expect(leaveSheet).toBeHidden();
    await expectNoHorizontalOverflow(page, "employee mobile leave");
  });

  test("AC-39: employee mobile team hub carousel/filters/thread overlay and new timesheet sheet", async ({
    page,
  }) => {
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await page.goto("/team");
    await expect(page.locator('[data-testid="team-page"]')).toBeVisible();
    const feed = page.locator('[data-testid="news-feed"]');
    await expect(feed).toBeVisible();
    await expect(feed.locator('[data-testid="news-post"]').first()).toBeVisible();
    const seeAll = page.getByRole("button", { name: /^see all$/i });
    await expect(seeAll).toBeVisible();
    await seeAll.click();
    await expect(feed).toHaveAttribute("data-expanded", "true");
    await page.getByRole("button", { name: /^back$/i }).click();
    await expect(feed).toHaveAttribute("data-expanded", "false");

    const messaging = page.locator('[data-testid="messaging"]');
    await expect(messaging).toBeVisible();
    for (const filter of ["all", "unread", "direct", "channels"]) {
      await expect(
        page.locator(`[data-testid="filter-chip"][data-filter="${filter}"]`),
      ).toBeVisible();
    }
    const firstConversation = page
      .locator('[data-testid="conversation-list"] [data-testid="conversation-item"]')
      .first();
    await expect(firstConversation).toBeVisible();
    await firstConversation.click();
    const thread = page.locator('[data-testid="thread"]');
    await expect(thread).toBeVisible();
    await expect(page.locator('[data-testid="message-input"]')).toBeVisible();
    await expect(page.locator('[data-testid="message-send"]')).toBeVisible();
    await page.getByRole("button", { name: /^back to messages$/i }).click();
    await expect(thread).toHaveCount(0);
    await expect(page.locator('[data-testid="conversation-list"]')).toBeVisible();
    await expectNoHorizontalOverflow(page, "employee mobile team hub");

    await page.goto("/timesheets");
    await expect(page.locator('[data-testid="employee-timesheets"]')).toBeVisible();
    await page.getByRole("button", { name: /^new timesheet$/i }).click();
    const timesheetSheet = page.getByRole("dialog", { name: /^new timesheet$/i });
    await expect(timesheetSheet).toBeVisible();
    await expect(timesheetSheet.getByLabel(/^location$/i)).toBeVisible();
    await expect(timesheetSheet.getByLabel(/^area$/i)).toBeVisible();
    await expect(timesheetSheet.getByLabel(/^date$/i)).toBeVisible();
    await expect(timesheetSheet.getByLabel(/^start$/i)).toBeVisible();
    await expect(timesheetSheet.getByLabel(/^finish$/i)).toBeVisible();
    await expect(timesheetSheet.getByLabel(/breaks taken/i)).toBeVisible();
    await expect(timesheetSheet.getByLabel(/^comments$/i)).toBeVisible();
    await expect(timesheetSheet.getByText(/7 hrs 30 mins/i)).toBeVisible();
    await timesheetSheet.getByRole("button", { name: /^back$/i }).click();
    await expect(timesheetSheet).toBeHidden();
    await expectNoHorizontalOverflow(page, "employee mobile timesheets");
  });
});
