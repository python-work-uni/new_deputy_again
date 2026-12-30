import { test, expect, type Page } from "@playwright/test";
import { BASE_URL, SEED_MANAGER_EMAIL, SEED_PASSWORD } from "./support/env";
import { desktopNav, openAccountMenu, signIn, signOutViaUi, expectRouteLoads } from "./support/ui";

// AC-6: desktop visual system, design tokens, typography, flat active tab,
// role-appropriate navigation, no pure-black text/heavy shadows/pill CTAs,
// self-hosted fonts/self-contained assets.

const DESKTOP_TOKENS: Record<string, string> = {
  "--hl-desktop-ground": "#ffffff",
  "--hl-desktop-panel": "#f9f9fb",
  "--hl-desktop-ink": "#1e163c",
  "--hl-desktop-line": "#e0dfe5",
  "--hl-desktop-control": "#f3f2fb",
  "--hl-desktop-accent": "#3d1cba",
  "--hl-desktop-shift": "#d2f8d9",
  "--hl-desktop-published": "#1f9d3a",
  "--hl-desktop-requested": "#ba4993",
  "--hl-desktop-alert": "#af1105",
  "--hl-desktop-radius": "8px",
};

const MOBILE_TOKENS: Record<string, string> = {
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

async function expectTokens(page: Page): Promise<void> {
  const keys = [...Object.keys(DESKTOP_TOKENS), ...Object.keys(MOBILE_TOKENS)];
  const actual = await page.evaluate((names) => {
    const style = getComputedStyle(document.documentElement);
    const out: Record<string, string> = {};
    for (const name of names) out[name] = style.getPropertyValue(name).trim().toLowerCase();
    return out;
  }, keys);
  for (const [name, expected] of Object.entries({ ...DESKTOP_TOKENS, ...MOBILE_TOKENS })) {
    expect(actual[name], `design token ${name} must be ${expected}`).toBe(expected);
  }
}

async function visiblePureBlackText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      const element = el as HTMLElement;
      const hasOwnText = Array.from(element.childNodes).some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim().length > 0,
      );
      if (!hasOwnText) continue;
      if (element.getClientRects().length === 0) continue;
      const style = getComputedStyle(element);
      if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0) continue;
      if (style.color === "rgb(0, 0, 0)") {
        bad.push(`${element.tagName.toLowerCase()}:${(element.textContent ?? "").trim().slice(0, 40)}`);
      }
    }
    return bad;
  });
}

async function heavyShadows(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      const element = el as HTMLElement;
      if (element.getClientRects().length === 0) continue;
      const shadow = getComputedStyle(element).boxShadow;
      if (!shadow || shadow === "none") continue;
      for (const match of shadow.matchAll(/rgba?\(([^)]+)\)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px/g)) {
        const parts = match[1].split(",").map((part) => part.trim());
        const alpha = parts.length >= 4 ? Number(parts[3]) : 1;
        const blur = Number(match[4]);
        if (blur > 16 || alpha > 0.25) {
          bad.push(`${element.tagName.toLowerCase()} box-shadow=${shadow}`);
        }
      }
    }
    return bad;
  });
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

test("AC-6: desktop login page uses Inter, white ground, plum ink, tokens, accent CTA radius and no external requests", async ({ page }) => {
  const externalRequests: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith(BASE_URL) && !/^(data|blob):/.test(url)) externalRequests.push(url);
  });
  await page.goto("/login");
  await page.waitForLoadState("networkidle");

  await expectTokens(page);
  const styles = await page.evaluate(() => {
    const body = getComputedStyle(document.body);
    return { fontFamily: body.fontFamily, fontSize: body.fontSize, lineHeight: body.lineHeight, color: body.color };
  });
  expect(styles.fontFamily, "desktop body must use self-hosted Inter").toContain("Inter");
  expect(styles.fontSize).toBe("14px");
  expect(styles.lineHeight).toBe("20px");
  expect(styles.color).toBe("rgb(30, 22, 60)");
  expect(await groundColour(page)).toBe("rgb(255, 255, 255)");
  expect(await visiblePureBlackText(page)).toEqual([]);
  expect(await heavyShadows(page)).toEqual([]);

  const signInButton = page.getByRole("button", { name: /^(sign in|log in)$/i });
  await expect(signInButton).toBeVisible();
  const cta = await signInButton.evaluate((el) => {
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return {
      backgroundColor: style.backgroundColor,
      borderRadius: style.borderRadius,
      height: rect.height,
    };
  });
  expect(cta.backgroundColor).toBe("rgb(61, 28, 186)");
  expect(cta.borderRadius).toBe("8px");
  expect(cta.height).toBeGreaterThanOrEqual(40);

  expect(externalRequests, "app must not request external origins (fonts/CDNs/services)").toEqual([]);
});

test("AC-6: desktop shell has 64px top bar, flat #d8d8d8 active tab, type scale and manager nav", async ({ page }) => {
  await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
  await page.goto("/home");

  const header = page.locator("header").first();
  await expect(header).toBeVisible();
  const headerBox = await header.boundingBox();
  expect(headerBox, "desktop header must exist").not.toBeNull();
  expect(Math.round(headerBox!.height), "desktop top bar must be 64px tall").toBe(64);

  const h1 = page.locator("h1").first();
  await expect(h1).toBeVisible();
  const titleStyles = await h1.evaluate((el) => {
    const style = getComputedStyle(el);
    return { fontSize: style.fontSize, lineHeight: style.lineHeight, fontWeight: style.fontWeight };
  });
  expect(titleStyles.fontSize).toBe("28px");
  expect(titleStyles.lineHeight).toBe("34px");
  expect(titleStyles.fontWeight).toBe("600");

  const nav = desktopNav(page);
  await expect(nav).toBeVisible();
  for (const [name, href] of [
    ["Home", "/home"],
    ["Schedule", "/schedule"],
    ["Timesheets", "/timesheets"],
    ["Team", "/team"],
    ["Payroll", "/payroll"],
    ["Pay Categories", "/pay-categories"],
    ["Staff", "/staff"],
    ["Settings", "/settings"],
  ] as const) {
    const link = nav.getByRole("link", { name, exact: true });
    await expect(link, `manager desktop nav must expose ${name}`).toBeVisible();
    await expect(link).toHaveAttribute("href", href);
  }

  const activeHome = nav.getByRole("link", { name: "Home", exact: true });
  await expect(activeHome).toHaveAttribute("aria-current", "page");
  const activeStyles = await activeHome.evaluate((el) => {
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return { backgroundColor: style.backgroundColor, borderRadius: style.borderRadius, height: rect.height };
  });
  expect(activeStyles.backgroundColor).toBe("rgb(216, 216, 216)");
  expect(activeStyles.borderRadius).toBe("0px");
  expect(activeStyles.height).toBeGreaterThanOrEqual(62);
  expect(activeStyles.height).toBeLessThanOrEqual(66);

  await nav.getByRole("link", { name: "Schedule", exact: true }).click();
  await expect(page).toHaveURL(/\/schedule$/);
  const activeSchedule = nav.getByRole("link", { name: "Schedule", exact: true });
  await expect(activeSchedule).toHaveAttribute("aria-current", "page");
  const scheduleBg = await activeSchedule.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(scheduleBg).toBe("rgb(216, 216, 216)");

  expect(await visiblePureBlackText(page)).toEqual([]);
  expect(await heavyShadows(page)).toEqual([]);
});

test("AC-6: employee desktop nav is role-appropriate and has no dead ends", async ({ page }) => {
  await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
  await page.goto("/home");
  const nav = desktopNav(page);
  await expect(nav).toBeVisible();
  for (const [name, href] of [
    ["Home", "/home"],
    ["Schedule", "/schedule"],
    ["Timesheets", "/timesheets"],
    ["Team", "/team"],
  ] as const) {
    const link = nav.getByRole("link", { name, exact: true });
    await expect(link, `employee desktop nav must expose ${name}`).toBeVisible();
    await expect(link).toHaveAttribute("href", href);
  }
  await expect(nav.getByRole("link", { name: "Staff", exact: true })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Pay Categories", exact: true })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Settings", exact: true })).toHaveCount(0);
  await expect(
    nav.locator('a[href="/staff"], a[href="/settings"], a[href="/pay-categories"]'),
  ).toHaveCount(0);

  for (const route of ["/home", "/schedule", "/calendar", "/timesheets", "/team", "/payroll", "/profile"]) {
    await expectRouteLoads(page, route);
  }

  await openAccountMenu(page);
  const profile = page.getByRole("link", { name: /^profile$/i });
  await expect(profile).toBeVisible();
  await expect(profile).toHaveAttribute("href", "/profile");
  await expect(
    page.getByRole("button", { name: /^log out$/i }).or(page.getByRole("link", { name: /^log out$/i })),
  ).toBeVisible();
});

test("AC-6: desktop logout menu clears the browser session and returns to /login", async ({ page }) => {
  await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
  await signOutViaUi(page);
  await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
  await page.goto("/home");
  await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
});
