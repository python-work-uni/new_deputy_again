import { expect, type Page } from "@playwright/test";
import { SEED_MANAGER_EMAIL, SEED_PASSWORD } from "./env";

export async function signIn(
  page: Page,
  email: string = SEED_MANAGER_EMAIL,
  password: string = SEED_PASSWORD,
): Promise<void> {
  await page.goto("/login");
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /^(sign in|log in)$/i }).click();
  await expect(page).toHaveURL(/\/home(?:\?.*)?$/);
  await expect(page.locator("main")).toBeVisible();
}

export async function openAccountMenu(page: Page): Promise<void> {
  const trigger = page.getByRole("button", { name: /account menu/i });
  await expect(trigger, 'shell must expose a button with accessible name "Account menu"').toBeVisible();
  await trigger.click();
}

export async function signOutViaUi(page: Page): Promise<void> {
  const logout = page
    .getByRole("button", { name: /^log out$/i })
    .or(page.getByRole("link", { name: /^log out$/i }))
    .or(page.getByRole("menuitem", { name: /^log out$/i }));
  if ((await logout.count()) === 0 || !(await logout.first().isVisible())) {
    await openAccountMenu(page);
  }
  await expect(logout.first(), 'account menu must expose a "Log out" control').toBeVisible();
  await logout.first().click();
  await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
}

export function desktopNav(page: Page) {
  return page.getByRole("navigation", { name: "Primary navigation" });
}

export function mobileNav(page: Page) {
  return page.getByRole("navigation", { name: "Mobile navigation" });
}

export async function expectNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    docScrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
  }));
  expect(
    metrics.docScrollWidth,
    `${label}: document horizontal overflow (${metrics.docScrollWidth} > ${metrics.innerWidth})`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
  expect(
    metrics.bodyScrollWidth,
    `${label}: body horizontal overflow (${metrics.bodyScrollWidth} > ${metrics.innerWidth})`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

export async function expectRouteLoads(page: Page, route: string): Promise<void> {
  const response = await page.goto(route, { waitUntil: "domcontentloaded" });
  expect(response, `no response for ${route}`).not.toBeNull();
  expect(response!.status(), `route ${route} should load successfully`).toBeLessThan(400);
  await expect(page.locator("main"), `route ${route} must render a <main>`).toBeVisible();
  await expect(
    page.locator("h1").first(),
    `route ${route} must have a visible page heading`,
  ).toBeVisible();
  const bodyText = await page.locator("body").innerText();
  expect(bodyText, `route ${route} must not be a 404/dead end`).not.toMatch(
    /404|page not found|this page could not be found/i,
  );
}
