import { test, expect, type Page } from "@playwright/test";
import { SEED_MANAGER_EMAIL, SEED_PASSWORD } from "./support/env";
import {
  expectNoHorizontalOverflow,
  expectRouteLoads,
  mobileNav,
  openAccountMenu,
  signIn,
  signOutViaUi,
} from "./support/ui";

// AC-7: mobile visual system and responsive app shell at 390px (lilac ground,
// Roboto, 16px cards, floating pill bottom nav, role task access, touch
// targets, no horizontal overflow at 390/1280, no desktop-only dead ends).

test.use({ viewport: { width: 390, height: 844 } });

const MOBILE_TOKEN_EXPECTATIONS: Record<string, string> = {
  "--hl-mobile-ground": "#f3f2f7",
  "--hl-mobile-surface": "#ffffff",
  "--hl-mobile-ink": "#1e163b",
  "--hl-mobile-accent": "#3e1cb9",
  "--hl-mobile-accent-soft": "#ece3ff",
  "--hl-mobile-action": "#d8eddc",
  "--hl-mobile-action-ink": "#0c8527",
  "--hl-mobile-approved": "#31a46d",
  "--hl-mobile-approved-bg": "#f4faf6",
  "--hl-mobile-pending": "#d6aa41",
  "--hl-mobile-pending-bg": "#fffaea",
  "--hl-mobile-radius": "16px",
};

async function expectMobileTokens(page: Page): Promise<void> {
  const keys = Object.keys(MOBILE_TOKEN_EXPECTATIONS);
  const actual = await page.evaluate((names) => {
    const style = getComputedStyle(document.documentElement);
    const out: Record<string, string> = {};
    for (const name of names) out[name] = style.getPropertyValue(name).trim().toLowerCase();
    return out;
  }, keys);
  for (const [name, expected] of Object.entries(MOBILE_TOKEN_EXPECTATIONS)) {
    expect(actual[name], `mobile design token ${name} must be ${expected}`).toBe(expected);
  }
}

async function groundColour(page: Page): Promise<string> {
  return page.evaluate(() => {
    for (const el of [document.body, document.documentElement]) {
      const colour = getComputedStyle(el).backgroundColor;
      if (colour && colour !== "rgba(0, 0, 0, 0)" && colour !== "transparent") return colour;
    }
    return "";
  });
}

async function hasWhite16pxCard(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      const element = el as HTMLElement;
      if (element.getClientRects().length === 0) continue;
      const style = getComputedStyle(element);
      if (style.backgroundColor === "rgb(255, 255, 255)" && style.borderRadius === "16px") {
        const rect = element.getBoundingClientRect();
        if (rect.width > 40 && rect.height > 30) return true;
      }
    }
    return false;
  });
}

async function visiblePureBlackText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      const element = el as HTMLElement;
      const hasOwnText = Array.from(element.childNodes).some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim().length > 0,
      );
      if (!hasOwnText || element.getClientRects().length === 0) continue;
      const style = getComputedStyle(element);
      if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0) continue;
      if (style.color === "rgb(0, 0, 0)") bad.push(`${element.tagName.toLowerCase()}:${(element.textContent ?? "").trim().slice(0, 30)}`);
    }
    return bad;
  });
}

test("AC-7: mobile login page uses Roboto, lilac ground, 16px white card, touch-sized controls and no overflow", async ({ page }) => {
  await page.goto("/login");
  await expectMobileTokens(page);
  const styles = await page.evaluate(() => {
    const body = getComputedStyle(document.body);
    return { fontFamily: body.fontFamily, fontSize: body.fontSize, lineHeight: body.lineHeight, color: body.color };
  });
  expect(styles.fontFamily, "mobile body must use self-hosted Roboto").toContain("Roboto");
  expect(styles.fontSize).toBe("15px");
  expect(styles.lineHeight).toBe("22px");
  expect(styles.color).toBe("rgb(30, 22, 59)");
  expect(await groundColour(page)).toBe("rgb(243, 242, 247)");
  expect(await hasWhite16pxCard(page), "mobile login must render a white 16px card").toBe(true);
  expect(await visiblePureBlackText(page)).toEqual([]);

  const emailInput = page.getByLabel(/email/i);
  const passwordInput = page.getByLabel(/password/i);
  const submit = page.getByRole("button", { name: /^(sign in|log in)$/i });
  for (const [label, locator] of [
    ["email input", emailInput],
    ["password input", passwordInput],
    ["sign in button", submit],
  ] as const) {
    const box = await locator.boundingBox();
    expect(box, `${label} must be visible`).not.toBeNull();
    expect(box!.height, `${label} must be touch-sized (>=40px tall)`).toBeGreaterThanOrEqual(40);
  }
  await expectNoHorizontalOverflow(page, "mobile /login");
});

test("AC-7: mobile shell at 390px has floating pill bottom nav, role links, active violet, cards and touch targets", async ({ page }) => {
  await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
  await page.goto("/home");

  const bodyStyles = await page.evaluate(() => {
    const body = getComputedStyle(document.body);
    return { fontFamily: body.fontFamily, fontSize: body.fontSize, lineHeight: body.lineHeight, color: body.color };
  });
  expect(bodyStyles.fontFamily).toContain("Roboto");
  expect(bodyStyles.fontSize).toBe("15px");
  expect(bodyStyles.lineHeight).toBe("22px");
  expect(bodyStyles.color).toBe("rgb(30, 22, 59)");
  expect(await groundColour(page)).toBe("rgb(243, 242, 247)");
  expect(await hasWhite16pxCard(page), "mobile shell must render white 16px cards").toBe(true);

  const h1 = page.locator("h1").first();
  await expect(h1).toBeVisible();
  const h1Styles = await h1.evaluate((el) => {
    const style = getComputedStyle(el);
    return { fontSize: style.fontSize, lineHeight: style.lineHeight, fontWeight: style.fontWeight };
  });
  expect(h1Styles.fontSize).toBe("22px");
  expect(h1Styles.lineHeight).toBe("28px");
  expect(h1Styles.fontWeight).toBe("700");

  const nav = mobileNav(page);
  await expect(nav).toBeVisible();
  const navBox = await nav.boundingBox();
  expect(navBox, "mobile nav must have a bounding box").not.toBeNull();
  expect(navBox!.width, "floating pill nav spans ~87% of 390px").toBeGreaterThanOrEqual(390 * 0.82);
  expect(navBox!.width).toBeLessThanOrEqual(390 * 0.92);
  expect(Math.round(navBox!.height), "floating pill nav is 52px tall").toBeGreaterThanOrEqual(50);
  expect(Math.round(navBox!.height)).toBeLessThanOrEqual(54);
  expect(Math.abs(navBox!.x + navBox!.width / 2 - 195), "nav is horizontally centered").toBeLessThanOrEqual(12);
  expect(navBox!.y + navBox!.height, "nav sits near viewport bottom").toBeGreaterThanOrEqual(844 - 40);
  expect(navBox!.y + navBox!.height).toBeLessThanOrEqual(844);

  const navStyles = await nav.evaluate((el) => {
    const style = getComputedStyle(el);
    return { position: style.position, backgroundColor: style.backgroundColor, borderRadius: style.borderRadius };
  });
  expect(navStyles.position).toBe("fixed");
  expect(navStyles.backgroundColor).toBe("rgb(255, 255, 255)");
  expect(Number.parseFloat(navStyles.borderRadius)).toBeGreaterThanOrEqual(24);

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
  expect(navPadding, "content needs bottom padding for the fixed pill nav").toBeGreaterThanOrEqual(52);

  for (const [name, href] of [
    ["Home", "/home"],
    ["Team", "/team"],
    ["Schedule", "/schedule"],
    ["Timesheets", "/timesheets"],
  ] as const) {
    const link = nav.getByRole("link", { name, exact: true });
    await expect(link, `mobile nav must expose ${name}`).toBeVisible();
    await expect(link).toHaveAttribute("href", href);
    const box = await link.boundingBox();
    expect(box, `${name} nav link box`).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(40);
    expect(box!.height).toBeGreaterThanOrEqual(40);
  }

  const active = nav.getByRole("link", { name: "Home", exact: true });
  await expect(active).toHaveAttribute("aria-current", "page");
  const activeColours = await active.evaluate((el) => {
    const nodes = [el, ...Array.from(el.querySelectorAll("*"))];
    return nodes.map((node) => {
      const style = getComputedStyle(node as Element);
      return { color: style.color, backgroundColor: style.backgroundColor };
    });
  });
  expect(
    activeColours.some(
      (c) => c.color === "rgb(62, 28, 185)" || c.backgroundColor === "rgb(236, 227, 255)",
    ),
    "active mobile nav item must use royal violet #3e1cb9 and/or tint #ece3ff",
  ).toBe(true);

  const accountTrigger = page.getByRole("button", { name: /account menu/i });
  const triggerBox = await accountTrigger.boundingBox();
  expect(triggerBox).not.toBeNull();
  expect(triggerBox!.width).toBeGreaterThanOrEqual(40);
  expect(triggerBox!.height).toBeGreaterThanOrEqual(40);

  expect(await visiblePureBlackText(page)).toEqual([]);
  await expectNoHorizontalOverflow(page, "mobile /home");
});

test("AC-7: mobile Account menu exposes role-allowed tasks (manager Staff/Settings/Profile/Payroll, employee no Staff/Settings)", async ({ page }) => {
  await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
  await openAccountMenu(page);
  for (const [name, href] of [
    ["Profile", "/profile"],
    ["Payroll", "/payroll"],
    ["Staff", "/staff"],
    ["Settings", "/settings"],
  ] as const) {
    const link = page.getByRole("link", { name: new RegExp(`^${name}$`, "i") });
    await expect(link, `manager mobile account menu must expose ${name}`).toBeVisible();
    await expect(link).toHaveAttribute("href", href);
  }
  await expect(
    page.getByRole("button", { name: /^log out$/i }).or(page.getByRole("link", { name: /^log out$/i })),
  ).toBeVisible();
  await signOutViaUi(page);

  await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
  await openAccountMenu(page);
  await expect(page.getByRole("link", { name: /^profile$/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /^payroll$/i })).toBeVisible();
  await expect(page.locator('a[href="/staff"], a[href="/settings"]')).toHaveCount(0);
});

test("AC-7: every manager and employee route loads at 390px without horizontal overflow or dead ends", async ({ page }) => {
  await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
  for (const route of ["/home", "/schedule", "/calendar", "/timesheets", "/team", "/payroll", "/profile", "/staff", "/settings"]) {
    await expectRouteLoads(page, route);
    await expectNoHorizontalOverflow(page, `mobile manager ${route}`);
  }
  const nav = mobileNav(page);
  for (const name of ["Home", "Team", "Schedule", "Timesheets"]) {
    await nav.getByRole("link", { name, exact: true }).click();
    await expect(page.locator("main")).toBeVisible();
    await expectNoHorizontalOverflow(page, `mobile nav click ${name}`);
  }

  await page.context().clearCookies();
  await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
  for (const route of ["/home", "/schedule", "/calendar", "/timesheets", "/team", "/payroll", "/profile"]) {
    await expectRouteLoads(page, route);
    await expectNoHorizontalOverflow(page, `mobile employee ${route}`);
  }
  for (const route of ["/staff", "/settings"]) {
    const response = await page.goto(route, { waitUntil: "domcontentloaded" });
    const pathname = new URL(page.url()).pathname;
    expect(pathname !== route || response?.status() === 403 || response?.status() === 401).toBe(true);
    await expectNoHorizontalOverflow(page, `mobile employee blocked ${route}`);
  }
});

test("AC-7 / AC-6: all routes and login have no horizontal overflow at 1280px for manager and employee", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/login");
  await expectNoHorizontalOverflow(page, "desktop /login");
  await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
  for (const route of ["/home", "/schedule", "/calendar", "/timesheets", "/team", "/payroll", "/profile", "/staff", "/settings"]) {
    await expectRouteLoads(page, route);
    await expectNoHorizontalOverflow(page, `desktop manager ${route}`);
  }
  await page.context().clearCookies();
  await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
  for (const route of ["/home", "/schedule", "/calendar", "/timesheets", "/team", "/payroll", "/profile"]) {
    await expectRouteLoads(page, route);
    await expectNoHorizontalOverflow(page, `desktop employee ${route}`);
  }
});
