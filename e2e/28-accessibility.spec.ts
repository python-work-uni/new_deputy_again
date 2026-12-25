import { test, expect, type Locator, type Page } from "@playwright/test";
import { loadDirectory, managerClient } from "./support/phase2";
import { cleanupPhase5, snapshotPhase5 } from "./support/phase5";
import { SEED_PASSWORD } from "./support/env";
import {
  expectNoHorizontalOverflow,
  signIn,
  signOutViaUi,
} from "./support/ui";

// AC-35: accessibility and interaction quality across main flows including
// news/messaging: labels and accessible names, keyboard reachability with
// visible :focus-visible outlines, dialog focus trap/Escape/backdrop/restore,
// reduced motion, non-colour status cues and mobile touch targets >= 40px.

async function expectAccessibleControls(page: Page, label: string): Promise<void> {
  const issues = await page.evaluate(() => {
    const root = document.querySelector("main") ?? document.body;
    const out: string[] = [];
    const visible = (el: Element): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      if (el.getClientRects().length === 0) return false;
      const style = getComputedStyle(el);
      return style.visibility !== "hidden" && style.display !== "none";
    };
    for (const el of Array.from(root.querySelectorAll("input, select, textarea"))) {
      if (el instanceof HTMLInputElement && el.type === "hidden") continue;
      if (!visible(el)) continue;
      const id = el.id;
      let labelled = false;
      if (id) {
        labelled = Boolean(document.querySelector(`label[for="${CSS.escape(id)}"]`));
      }
      if (!labelled && el.closest("label")) labelled = true;
      if (
        !labelled &&
        ((el.getAttribute("aria-label") ?? "").trim().length > 0 ||
          (el.getAttribute("aria-labelledby") ?? "").trim().length > 0)
      ) {
        labelled = true;
      }
      if (!labelled) {
        out.push(
          `unlabeled ${el.tagName.toLowerCase()} id=${el.id || "(none)"} name=${el.getAttribute("name") ?? ""} type=${el.getAttribute("type") ?? ""}`,
        );
      }
    }
    for (const el of Array.from(root.querySelectorAll("button, a[href]"))) {
      if (!visible(el)) continue;
      const text = (el.textContent ?? "").trim();
      const aria = (el.getAttribute("aria-label") ?? "").trim();
      const labelledby = el.getAttribute("aria-labelledby");
      const byId = labelledby
        ? labelledby
            .split(/\s+/)
            .some((id) => (document.getElementById(id)?.textContent ?? "").trim().length > 0)
        : false;
      if (!text && !aria && !byId && !el.querySelector("img[alt], svg title")) {
        out.push(`unnamed ${el.tagName.toLowerCase()} class=${el.className}`);
      }
    }
    return out;
  });
  expect(issues, `${label}: visible controls must have labels/accessible names`).toEqual([]);
}

async function expectKeyboardFocusVisible(page: Page, target: Locator, label: string): Promise<void> {
  await page.evaluate(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
  });
  let reached = false;
  for (let i = 0; i < 160; i += 1) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((el) => el === document.activeElement)) {
      reached = true;
      break;
    }
  }
  expect(reached, `${label}: target must be keyboard reachable via Tab`).toBe(true);
  const style = await target.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      outlineStyle: s.outlineStyle,
      outlineWidth: Number.parseFloat(s.outlineWidth),
      boxShadow: s.boxShadow,
    };
  });
  const hasOutline = style.outlineStyle !== "none" && style.outlineWidth >= 2;
  const hasShadow = style.boxShadow !== "none" && style.boxShadow.length > 0;
  expect(hasOutline || hasShadow, `${label}: focused control must show visible focus outline`).toBe(
    true,
  );
}

async function expectFocusInside(page: Page, container: Locator): Promise<boolean> {
  return container.evaluate(
    (el) => el === document.activeElement || el.contains(document.activeElement),
  );
}

async function expectDialogFocusContract(
  page: Page,
  trigger: Locator,
  dialogName: RegExp,
  label: string,
): Promise<void> {
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: dialogName });
  await expect(dialog).toBeVisible();
  await expect.poll(() => expectFocusInside(page, dialog), { timeout: 5000 }).toBe(true);
  for (const key of ["Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab"]) {
    await page.keyboard.press(key);
    expect(await expectFocusInside(page, dialog), `${label}: focus escaped dialog after ${key}`).toBe(
      true,
    );
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger, `${label}: Escape must restore focus to trigger`).toBeFocused();

  // Backdrop click closes and restores focus.
  await trigger.click();
  const reopened = page.getByRole("dialog", { name: dialogName });
  await expect(reopened).toBeVisible();
  const box = await reopened.boundingBox();
  expect(box, `${label}: dialog must have a bounding box`).not.toBeNull();
  expect(box!.x, `${label}: dialog must not cover left edge`).toBeGreaterThan(5);
  expect(box!.y, `${label}: dialog must not cover top edge`).toBeGreaterThan(5);
  await page.mouse.click(4, 4);
  await expect(reopened).toBeHidden();
  await expect(trigger, `${label}: backdrop close must restore focus to trigger`).toBeFocused();
}

test("AC-35 accessibility: labels, accessible names, keyboard focus-visible, reduced motion and no overflow across login, schedule, clock, timesheets, payroll and team flows", async ({
  page,
}) => {
  const snapshot = snapshotPhase5();
  try {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login");
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
    const signInButton = page.getByRole("button", { name: /^(sign in|log in)$/i });
    await expect(signInButton).toBeVisible();
    await expectAccessibleControls(page, "login");
    await expectKeyboardFocusVisible(page, page.getByLabel(/email/i), "login email input");
    await expectKeyboardFocusVisible(page, signInButton, "login sign-in button");

    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);

    // Manager Home dashboard + clock card + labels + focus-visible.
    await page.goto("/home");
    await expect(page.locator('[data-testid="manager-dashboard"]')).toBeVisible();
    await expect(page.locator('[data-testid="clock-card"]')).toBeVisible();
    await expectAccessibleControls(page, "manager /home");
    await expectKeyboardFocusVisible(
      page,
      page.locator('[data-testid="dashboard-quick-links"] a').first(),
      "manager dashboard quick link",
    );
    await expectNoHorizontalOverflow(page, "desktop /home manager");

    // Manager Schedule.
    await page.goto("/schedule");
    await expect(page.locator('[data-testid="schedule-toolbar"]')).toBeVisible();
    await expectAccessibleControls(page, "manager /schedule");
    await expectKeyboardFocusVisible(
      page,
      page.getByRole("button", { name: /^add shift$/i }),
      "schedule Add shift",
    );
    await expectNoHorizontalOverflow(page, "desktop /schedule manager");

    // Manager Timesheets.
    await page.goto("/timesheets");
    await expect(page.locator('[data-testid="manager-timesheets"]')).toBeVisible();
    await expectAccessibleControls(page, "manager /timesheets");
    await expectNoHorizontalOverflow(page, "desktop /timesheets manager");

    // Manager Payroll.
    await page.goto("/payroll");
    await expect(page.locator('[data-testid="payroll-settings"]')).toBeVisible();
    await expect(page.locator('[data-testid="payroll-manager"]')).toBeVisible();
    await expectAccessibleControls(page, "manager /payroll");
    await expectNoHorizontalOverflow(page, "desktop /payroll manager");

    // Team news + messaging controls, unread badge text cue and filter chips aria-pressed.
    await page.goto("/team");
    await expect(page.locator('[data-testid="team-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="news-feed"]')).toBeVisible();
    await expect(page.locator('[data-testid="messaging"]')).toBeVisible();
    await expect(page.locator('[data-testid="news-new-button"]')).toHaveAccessibleName(
      /new announcement/i,
    );
    await expect(page.locator('[data-testid="filter-chip"][data-filter="all"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const unreadBadge = page.locator('[data-testid="conversation-unread"]').first();
    await expect(unreadBadge).toBeVisible();
    await expect(unreadBadge).toHaveText(/^\d+$/);
    await expect(page.locator('[data-testid="conversation-name"]').first()).not.toBeEmpty();
    await expect(page.locator('[data-testid="conversation-preview"]').first()).not.toBeEmpty();
    await page
      .locator('[data-testid="conversation-list"] [data-testid="conversation-item"]')
      .first()
      .click();
    await expect(page.locator('[data-testid="thread"]')).toBeVisible();
    await expect(page.locator('[data-testid="message-send"]')).toBeVisible();
    await expect(page.locator('[data-testid="message-input"]')).toHaveAccessibleName(/message/i);
    await expectAccessibleControls(page, "manager /team");
    await expectKeyboardFocusVisible(
      page,
      page.locator('[data-testid="filter-chip"][data-filter="all"]'),
      "team filter chip",
    );
    await expectKeyboardFocusVisible(
      page,
      page.locator('[data-testid="news-new-button"]'),
      "team new announcement",
    );

    // Reduced motion: interactive transitions/animations collapse.
    await page.emulateMedia({ reducedMotion: "reduce" });
    const motion = await page.evaluate(() => {
      const els = [
        document.querySelector('[data-testid="filter-chip"]'),
        document.querySelector('[data-testid="news-new-button"]'),
        document.querySelector(".hl-nav-link"),
      ].filter((el): el is HTMLElement => Boolean(el));
      const toMs = (value: string): number[] =>
        value.split(",").map((part) => {
          const trimmed = part.trim();
          const num = Number.parseFloat(trimmed);
          if (!Number.isFinite(num)) return 0;
          return trimmed.endsWith("ms") ? num : num * 1000;
        });
      let maxMs = 0;
      for (const el of els) {
        const style = getComputedStyle(el);
        for (const value of [...toMs(style.transitionDuration), ...toMs(style.animationDuration)]) {
          if (value > maxMs) maxMs = value;
        }
      }
      return maxMs;
    });
    expect(motion, "prefers-reduced-motion must reduce transitions/animations to <= 0.02ms").toBeLessThanOrEqual(
      0.02,
    );
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expectNoHorizontalOverflow(page, "desktop /team manager");

    // Employee flows: dashboard, clock card, timesheets, team.
    await signOutViaUi(page);
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await page.goto("/home");
    await expect(page.locator('[data-testid="employee-dashboard"]')).toBeVisible();
    await expect(page.locator('[data-testid="clock-card"]')).toBeVisible();
    await expect(page.locator('[data-testid="clock-now"]')).toBeVisible();
    await expect(page.locator('[data-testid="clock-card"]').getByText(/^No scheduled shifts$/)).toBeVisible();
    // AC-40: see the unscheduled form first so Clock in exists and is labelled.
    await page
      .locator('[data-testid="clock-card"]')
      .getByRole("button", { name: /^start unscheduled shift$/i })
      .click();
    await expect(page.locator('[data-testid="clock-card"]').getByLabel(/^clock location$/i)).toBeVisible();
    await expectAccessibleControls(page, "employee /home");
    await expectKeyboardFocusVisible(
      page,
      page.locator('[data-testid="clock-card"]').getByRole("button", { name: /^clock in$/i }),
      "employee Clock in",
    );
    await expectNoHorizontalOverflow(page, "desktop /home employee");

    await page.goto("/timesheets");
    await expect(page.locator('[data-testid="employee-timesheets"]')).toBeVisible();
    await expectAccessibleControls(page, "employee /timesheets");
    await expectNoHorizontalOverflow(page, "desktop /timesheets employee");

    await page.goto("/team");
    await expect(page.locator('[data-testid="team-page"]')).toBeVisible();
    await expectAccessibleControls(page, "employee /team");
    await expectNoHorizontalOverflow(page, "desktop /team employee");
  } finally {
    await cleanupPhase5(snapshot, { manager: await managerClient() });
  }
});

test("AC-35 messaging/news dialogs: focus trap, Escape/backdrop close + focus restore, and mobile 390px touch targets/overflow", async ({
  page,
}) => {
  const manager = await managerClient();
  const snapshot = snapshotPhase5();
  try {
    const dir = await loadDirectory(manager);
    expect(dir.staffId("owen@kestrel.test")).toBeGreaterThan(0);

    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/team");
    await expect(page.locator('[data-testid="team-page"]')).toBeVisible();

    await expectDialogFocusContract(
      page,
      page.locator('[data-testid="news-new-button"]'),
      /^new announcement$/i,
      "New announcement",
    );
    await expectDialogFocusContract(
      page,
      page.getByRole("button", { name: /^new channel$/i }),
      /^new channel$/i,
      "New channel",
    );
    await expectDialogFocusContract(
      page,
      page.getByRole("button", { name: /^new direct message$/i }),
      /^new direct message$/i,
      "New direct message",
    );

    // Mobile manager touch targets >= 40px and no overflow.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(page.locator('[data-testid="team-page"]')).toBeVisible();
    for (const locator of [
      page.locator('[data-testid="news-new-button"]'),
      page.locator('[data-testid="filter-chip"][data-filter="all"]'),
      page.locator('[data-testid="filter-chip"][data-filter="unread"]'),
      page.locator('[data-testid="filter-chip"][data-filter="direct"]'),
      page.locator('[data-testid="filter-chip"][data-filter="channels"]'),
      page.getByRole("button", { name: /^new direct message$/i }),
      page.getByRole("button", { name: /^new channel$/i }),
    ]) {
      await expect(locator).toBeVisible();
      const box = await locator.boundingBox();
      expect(box, "mobile primary control must render").not.toBeNull();
      expect(box!.height, "mobile primary control touch target >= 40px").toBeGreaterThanOrEqual(40);
    }
    await page.locator('[data-testid="news-new-button"]').click();
    const dialog = page.getByRole("dialog", { name: /^new announcement$/i });
    await expect(dialog).toBeVisible();
    for (const btn of [
      dialog.getByRole("button", { name: /^save announcement$/i }),
      dialog.getByRole("button", { name: /^cancel$/i }),
    ]) {
      const box = await btn.boundingBox();
      expect(box, "mobile dialog button must render").not.toBeNull();
      expect(box!.height, "mobile dialog button touch target >= 40px").toBeGreaterThanOrEqual(40);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    // Open a thread to measure Send button and text cues on mobile.
    await page
      .locator('[data-testid="conversation-list"] [data-testid="conversation-item"]')
      .first()
      .click();
    await expect(page.locator('[data-testid="thread"]')).toBeVisible();
    const send = page.locator('[data-testid="message-send"]');
    const sendBox = await send.boundingBox();
    expect(sendBox).not.toBeNull();
    expect(sendBox!.height, "mobile Send touch target >= 40px").toBeGreaterThanOrEqual(40);
    await expect(page.locator('[data-testid="message-author"]').first()).not.toBeEmpty();
    await expect(page.locator('[data-testid="message-timestamp"]').first()).toHaveAttribute(
      "datetime",
      /.+/,
    );
    await expect(page.locator('[data-testid="message-avatar"]').first()).not.toBeEmpty();
    await expectNoHorizontalOverflow(page, "mobile /team manager accessibility");

    // Mobile employee clock/dashboard touch target & no overflow.
    await page.context().clearCookies();
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await page.goto("/home");
    await expect(page.locator('[data-testid="employee-dashboard"]')).toBeVisible();
    const employeeCard = page.locator('[data-testid="clock-card"]');
    await expect(employeeCard.getByText(/^No scheduled shifts$/)).toBeVisible();
    const revealButton = employeeCard.getByRole("button", { name: /^start unscheduled shift$/i });
    const revealBox = await revealButton.boundingBox();
    expect(revealBox).not.toBeNull();
    expect(revealBox!.height, "mobile Start unscheduled shift touch target >= 40px").toBeGreaterThanOrEqual(40);
    await revealButton.click();
    const clockButton = employeeCard.getByRole("button", { name: /^clock in$/i });
    await expect(clockButton).toBeVisible();
    const clockBox = await clockButton.boundingBox();
    expect(clockBox).not.toBeNull();
    expect(clockBox!.height, "mobile Clock in touch target >= 40px").toBeGreaterThanOrEqual(40);
    await expectNoHorizontalOverflow(page, "mobile /home employee accessibility");
    await page.goto("/team");
    await expect(page.locator('[data-testid="team-page"]')).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile /team employee accessibility");
  } finally {
    await cleanupPhase5(snapshot, { manager });
  }
});
