/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Page } from "@playwright/test";
import {
  createShift,
  loadDirectory,
  managerClient,
  sydneyToday,
  weekStartOf,
} from "./support/phase2";
import {
  cleanupPhase5,
  listConversations,
  listNews,
  snapshotPhase5,
} from "./support/phase5";
import { getPayrollSettings } from "./support/phase4";
import { countActiveClockSessions, createManualEntryFor } from "./support/phase3";
import { queryAll, queryOne } from "./support/db";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn, signOutViaUi } from "./support/ui";

// AC-32 / AC-8 / AC-19 / AC-35: production-build offline PWA behaviour:
// service worker shell-v2 + network-first per-user caching of schedule and
// timesheet GETs, offline indicator, read-only cached views, online refresh,
// online-only write blocking without queued mutations, and per-user cache
// isolation/clearing on logout.

const ONLINE_ONLY = /online|offline|network/i;

async function waitForServiceWorker(page: Page): Promise<void> {
  await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) throw new Error("serviceWorker unsupported");
    await navigator.serviceWorker.ready;
  });
  const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
  if (!controlled) {
    await page.reload({ waitUntil: "domcontentloaded" });
  }
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, {
    timeout: 15_000,
  });
}

async function cacheSnapshot(page: Page): Promise<{
  names: string[];
  entries: Record<string, Array<{ path: string; method: string }>>;
}> {
  return page.evaluate(async () => {
    const names = await caches.keys();
    const entries: Record<string, Array<{ path: string; method: string }>> = {};
    for (const name of names) {
      const cache = await caches.open(name);
      const requests = await cache.keys();
      entries[name] = requests.map((request) => {
        const url = new URL(request.url);
        return { path: url.pathname + url.search, method: request.method };
      });
    }
    return { names, entries };
  });
}

function scheduleApiPath(): string {
  return `/api/schedule?weekStart=${weekStartOf(sydneyToday())}`;
}

test("AC-32 API/UI desktop production build: online load caches schedule + timesheets per user, offline indicator + cached read view, SW serves cached responses, offline write fails cleanly, online refresh updates cache", async ({
  page,
  context,
}) => {
  const manager = await managerClient();
  const snapshot = snapshotPhase5();
  const createdShiftIds: Array<number | string> = [];
  try {
    const dir = await loadDirectory(manager);
    const mayaId = dir.staffId("maya@kestrel.test");
    const shift = await createShift(manager, dir, "owen@kestrel.test", {
      date: sydneyToday(),
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      status: "published",
      notes: "AC32 offline cached shift",
    });
    createdShiftIds.push(shift.id);
    const entry = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      sydneyToday(),
      "09:00",
      "10:00",
      { breakMinutes: 0, notes: "AC32 offline cached timesheet" },
    );

    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await waitForServiceWorker(page);

    // Online load schedule → API response cached in user-namespaced cache.
    const scheduleResponse = page.waitForResponse(
      (res) => res.url().includes("/api/schedule") && res.request().method() === "GET",
    );
    await page.goto("/schedule");
    const scheduleRes = await scheduleResponse;
    expect(scheduleRes.status()).toBe(200);
    await expect(page.locator('[data-testid="week-grid"]')).toBeVisible();

    // Online load timesheets → cached too.
    const timesheetResponse = page.waitForResponse(
      (res) => res.url().includes("/api/timesheets") && res.request().method() === "GET",
    );
    await page.goto("/timesheets");
    const timesheetRes = await timesheetResponse;
    expect(timesheetRes.status()).toBe(200);
    const entryRow = page.locator(
      `[data-testid="manager-timesheet-entry"][data-entry-id="${entry.id}"]`,
    );
    await expect(entryRow).toBeVisible();

    const userCache = `harbourline-user-${mayaId}-v2`;
    await expect
      .poll(async () => {
        const snapshotCaches = await cacheSnapshot(page);
        const paths = (snapshotCaches.entries[userCache] ?? []).map((item) => item.path);
        return {
          hasShell: snapshotCaches.names.includes("harbourline-shell-v2"),
          hasSchedule: paths.some((path) => path.startsWith("/api/schedule")),
          hasTimesheets: paths.some((path) => path.startsWith("/api/timesheets")),
        };
      })
      .toEqual({ hasShell: true, hasSchedule: true, hasTimesheets: true });

    const cacheState = await cacheSnapshot(page);
    expect(cacheState.names).toContain(userCache);
    expect(cacheState.names.some((name) => /^harbourline-user-\d+-v2$/.test(name) && name !== userCache)).toBe(
      false,
    );
    for (const entryItem of cacheState.entries[userCache] ?? []) {
      expect(entryItem.method, "only GET responses may be cached").toBe("GET");
      expect(entryItem.path).not.toContain("/api/auth/login");
    }

    // Go offline: indicator visible; cached timesheet row still renders read-only.
    await context.setOffline(true);
    const banner = page.locator('[data-testid="offline-banner"]');
    await expect(banner).toBeVisible();
    await expect(banner).toHaveAttribute("role", "status");
    await expect(banner).toContainText(/offline/i);
    await expect(banner).toContainText(/read-only|online-only|connection/i);
    await expect(entryRow).toBeVisible();

    // Offline write attempt (approve timesheet) fails visibly and mutates nothing.
    const approveButton = entryRow.getByRole("button", { name: /^approve$/i });
    await expect(approveButton).toBeVisible();
    await approveButton.click();
    const error = page.locator('[data-testid="timesheet-error"]');
    await expect(error).toBeVisible();
    await expect(error).toHaveAttribute("role", "alert");
    await expect(error).toContainText(ONLINE_ONLY);
    expect(
      String(queryOne("SELECT status FROM timesheet_entries WHERE id = ?", entry.id)?.status),
      "offline approval must not mutate the timesheet entry",
    ).toBe("pending");

    // SW serves the cached schedule/timesheet GET responses offline (network-first fallback).
    const cachedFetch = await page.evaluate(
      async ({ scheduleUrl }) => {
        const out: Record<string, { status: number; json: any; error?: string }> = {};
        for (const url of [scheduleUrl, "/api/timesheets"]) {
          try {
            const res = await fetch(url, { headers: { accept: "application/json" } });
            let json: any = null;
            try {
              json = await res.json();
            } catch {
              json = null;
            }
            out[url] = { status: res.status, json };
          } catch (err) {
            out[url] = { status: 0, json: null, error: String(err) };
          }
        }
        return out;
      },
      { scheduleUrl: scheduleApiPath() },
    );
    expect(cachedFetch[scheduleApiPath()].status, "cached schedule must be served offline").toBe(200);
    expect(
      Array.isArray(cachedFetch[scheduleApiPath()].json?.shifts),
      "cached schedule response must include shifts",
    ).toBe(true);
    expect(cachedFetch["/api/timesheets"].status, "cached timesheets must be served offline").toBe(
      200,
    );
    expect(
      Array.isArray(cachedFetch["/api/timesheets"].json?.entries),
      "cached timesheets response must include entries",
    ).toBe(true);

    // Online refresh updates the cache with new data.
    await context.setOffline(false);
    await expect(banner).toBeHidden();
    const newShift = await createShift(manager, dir, "tessa@kestrel.test", {
      date: sydneyToday(),
      startTime: "10:00",
      endTime: "12:00",
      breakMinutes: 0,
      status: "published",
      notes: "AC32 refreshed shift",
    });
    createdShiftIds.push(newShift.id);
    const refreshSchedule = page.waitForResponse(
      (res) => res.url().includes("/api/schedule") && res.request().method() === "GET",
    );
    await page.goto("/schedule");
    expect((await refreshSchedule).status()).toBe(200);
    await expect(page.locator('[data-testid="week-grid"]')).toBeVisible();
    await expect
      .poll(async () =>
        page.evaluate(async () => {
          const names = await caches.keys();
          for (const name of names) {
            if (!name.startsWith("harbourline-user-")) continue;
            const cache = await caches.open(name);
            for (const request of await cache.keys()) {
              if (!new URL(request.url).pathname.startsWith("/api/schedule")) continue;
              const res = await cache.match(request);
              if (!res) continue;
              const text = await res.clone().text();
              if (text.includes("AC32 refreshed shift")) return true;
            }
          }
          return false;
        }),
      )
      .toBe(true);
    await context.setOffline(true);
    const refreshed = await page.evaluate(async (url) => {
      const res = await fetch(url, { headers: { accept: "application/json" } });
      return { status: res.status, json: await res.json().catch(() => null) };
    }, scheduleApiPath());
    expect(refreshed.status).toBe(200);
    expect(JSON.stringify(refreshed.json)).toContain("AC32 refreshed shift");
    await expectNoHorizontalOverflow(page, "desktop /schedule offline banner");
  } finally {
    await context.setOffline(false).catch(() => undefined);
    await cleanupPhase5(snapshot, { manager, shiftIds: createdShiftIds });
  }
});

test("AC-32 online-only writes: offline clock-in and payroll settings save fail visibly with no mutation and no queued replay", async ({
  page,
  context,
}) => {
  const manager = await managerClient();
  const snapshot = snapshotPhase5();
  try {
    const dir = await loadDirectory(manager);
    const owenId = dir.staffId("owen@kestrel.test");
    const baselineSettings = await getPayrollSettings(manager);

    // Employee clock offline attempt.
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await waitForServiceWorker(page);
    const card = page.locator('[data-testid="clock-card"]');
    await expect(card).toBeVisible();
    await expect(card.getByText(/^No scheduled shifts$/)).toBeVisible();
    await expect(card.getByRole("radio")).toHaveCount(0);
    await expect(card.getByLabel(/^clock location$/i)).toBeHidden();
    await card.getByRole("button", { name: /^start unscheduled shift$/i }).click();
    await expect(card.getByLabel(/^clock location$/i)).toBeVisible();
    await card.getByLabel(/^clock location$/i).selectOption({ label: "Kestrel Pavilion" });
    await card.getByLabel(/^clock area$/i).selectOption({ label: "Manager/Supervisor" });

    await context.setOffline(true);
    await expect(page.locator('[data-testid="offline-banner"]')).toBeVisible();
    await card.getByRole("button", { name: /^clock in$/i }).click();
    const clockError = card.locator('[data-testid="clock-error"]');
    await expect(clockError).toBeVisible();
    await expect(clockError).toHaveAttribute("role", "alert");
    await expect(clockError).toContainText(ONLINE_ONLY);
    await expect(page.locator('[data-testid="active-clock"]')).toHaveCount(0);
    expect(countActiveClockSessions(owenId), "offline clock-in must not create a session").toBe(0);
    await context.setOffline(false);
    await page.reload();
    await expect(page.locator('[data-testid="active-clock"]')).toHaveCount(0);
    expect(countActiveClockSessions(owenId), "no queued clock-in may replay after reconnect").toBe(0);

    // Manager payroll settings offline attempt.
    await signOutViaUi(page);
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await waitForServiceWorker(page);
    await page.goto("/payroll");
    const settingsSection = page.locator('[data-testid="payroll-settings"]');
    await expect(settingsSection).toBeVisible();
    const superInput = settingsSection.getByLabel(/^superannuation rate/i);
    const originalValue = await superInput.inputValue();
    await superInput.fill("11.5");

    await context.setOffline(true);
    await expect(page.locator('[data-testid="offline-banner"]')).toBeVisible();
    await settingsSection.getByRole("button", { name: /^save payroll settings$/i }).click();
    const payrollError = page.locator('[data-testid="payroll-settings-error"]');
    await expect(payrollError).toBeVisible();
    await expect(payrollError).toHaveAttribute("role", "alert");
    await expect(payrollError).toContainText(ONLINE_ONLY);
    const afterOffline = await getPayrollSettings(manager);
    expect(afterOffline.settings.superRateBps).toBe(baselineSettings.settings.superRateBps);
    expect(afterOffline.settings.superRateBps).toBe(1200);

    await context.setOffline(false);
    await page.reload();
    await expect(settingsSection).toBeVisible();
    const reloadedInput = settingsSection.getByLabel(/^superannuation rate/i);
    await expect(reloadedInput).toHaveValue(originalValue);
    const afterReconnect = await getPayrollSettings(manager);
    expect(
      afterReconnect.settings.superRateBps,
      "no queued payroll settings write may replay after reconnect",
    ).toBe(1200);
  } finally {
    await context.setOffline(false).catch(() => undefined);
    await cleanupPhase5(snapshot, { manager });
  }
});

test("AC-32 online-only writes: offline news create, channel create and message send fail visibly with no mutation and no queued replay", async ({
  page,
  context,
}) => {
  const manager = await managerClient();
  const snapshot = snapshotPhase5();
  try {
    const beforeNews = (await listNews(manager)).length;
    const beforeConversations = (await listConversations(manager)).length;
    const beforeMessages = queryAll("SELECT id FROM messages").length;

    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await waitForServiceWorker(page);
    await page.goto("/team");
    await expect(page.locator('[data-testid="team-page"]')).toBeVisible();
    const teamRow = page
      .locator('[data-testid="conversation-list"] [data-testid="conversation-item"]')
      .filter({
        has: page.locator('[data-testid="conversation-name"]', { hasText: /^Team$/ }),
      });
    await expect(teamRow).toBeVisible();
    await teamRow.click();
    const thread = page.locator('[data-testid="thread"]');
    await expect(thread).toBeVisible();
    const threadMessageCount = await thread.locator('[data-testid="message"]').count();
    expect(threadMessageCount).toBeGreaterThanOrEqual(2);

    await context.setOffline(true);
    await expect(page.locator('[data-testid="offline-banner"]')).toBeVisible();

    // Offline news create.
    await page.locator('[data-testid="news-new-button"]').click();
    let dialog = page.getByRole("dialog", { name: /^new announcement$/i });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel(/^title$/i).fill("Offline announcement");
    await dialog.getByLabel(/^body$/i).fill("Should not be saved offline.");
    await dialog.getByRole("button", { name: /^save announcement$/i }).click();
    const newsError = dialog.locator('[data-testid="news-error"]');
    await expect(newsError).toBeVisible();
    await expect(newsError).toHaveAttribute("role", "alert");
    await expect(newsError).toContainText(ONLINE_ONLY);
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    // Offline message send.
    const composer = page.locator('[data-testid="message-input"]');
    await composer.fill("Offline message should not send");
    await page.locator('[data-testid="message-send"]').click();
    const messagingError = page.locator('[data-testid="messaging-error"]');
    await expect(messagingError).toBeVisible();
    await expect(messagingError).toHaveAttribute("role", "alert");
    await expect(messagingError).toContainText(ONLINE_ONLY);
    await expect(
      thread.locator('[data-testid="message-body"]', {
        hasText: "Offline message should not send",
      }),
    ).toHaveCount(0);
    expect(await thread.locator('[data-testid="message"]').count()).toBe(threadMessageCount);

    // Offline channel creation.
    await page.getByRole("button", { name: /^new channel$/i }).click();
    dialog = page.getByRole("dialog", { name: /^new channel$/i });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel(/^channel name$/i).fill("Offline Channel");
    await dialog.getByRole("button", { name: /^create channel$/i }).click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(dialog.getByRole("alert")).toContainText(ONLINE_ONLY);
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    // Nothing mutated and nothing queued after reconnect/reload.
    await context.setOffline(false);
    await page.reload();
    await expect(page.locator('[data-testid="team-page"]')).toBeVisible();
    expect((await listNews(manager)).length).toBe(beforeNews);
    expect((await listConversations(manager)).length).toBe(beforeConversations);
    expect(queryAll("SELECT id FROM messages").length).toBe(beforeMessages);
    await expect(
      page.locator('[data-testid="news-feed"]').filter({ hasText: "Offline announcement" }),
    ).toHaveCount(0);
    await expect(
      page.locator('[data-testid="conversation-list"]').filter({ hasText: "Offline Channel" }),
    ).toHaveCount(0);
    expect(
      queryAll("SELECT id FROM messages WHERE body = ?", "Offline message should not send").length,
    ).toBe(0);
  } finally {
    await context.setOffline(false).catch(() => undefined);
    await cleanupPhase5(snapshot, { manager });
  }
});

test("AC-32 per-user cache isolation: logout clears user caches; next user gets cache miss (no prior user cached schedule) and caches only own data", async ({
  page,
  context,
}) => {
  const manager = await managerClient();
  const snapshot = snapshotPhase5();
  const createdShiftIds: Array<number | string> = [];
  try {
    const dir = await loadDirectory(manager);
    const mayaId = dir.staffId("maya@kestrel.test");
    const owenId = dir.staffId("owen@kestrel.test");
    const marker = "MANAGER DRAFT SECRET AC32";
    const draft = await createShift(manager, dir, "tessa@kestrel.test", {
      date: sydneyToday(),
      startTime: "09:00",
      endTime: "11:00",
      breakMinutes: 0,
      status: "draft",
      notes: marker,
    });
    createdShiftIds.push(draft.id);

    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await waitForServiceWorker(page);
    const scheduleResponse = page.waitForResponse(
      (res) => res.url().includes("/api/schedule") && res.request().method() === "GET",
    );
    await page.goto("/schedule");
    expect((await scheduleResponse).status()).toBe(200);
    const mayaCache = `harbourline-user-${mayaId}-v2`;
    await expect
      .poll(async () => {
        const state = await cacheSnapshot(page);
        return (state.entries[mayaCache] ?? []).some((item) => item.path.startsWith("/api/schedule"));
      })
      .toBe(true);

    // Confirm cached manager schedule contains draft marker (offline SW response).
    await context.setOffline(true);
    const mayaOffline = await page.evaluate(async (url) => {
      const res = await fetch(url, { headers: { accept: "application/json" } });
      return { status: res.status, text: await res.text() };
    }, scheduleApiPath());
    expect(mayaOffline.status).toBe(200);
    expect(mayaOffline.text).toContain(marker);
    await context.setOffline(false);

    // Logout must clear all per-user caches (shell cache may remain).
    await signOutViaUi(page);
    await expect
      .poll(async () => {
        const state = await cacheSnapshot(page);
        return state.names.filter((name) => name.startsWith("harbourline-user-"));
      })
      .toEqual([]);
    const afterLogout = await cacheSnapshot(page);
    expect(afterLogout.names, "shell cache should remain after logout").toContain(
      "harbourline-shell-v2",
    );

    // Next user (Owen) must not receive Maya's cached schedule; no cache → 503 JSON, no marker.
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await waitForServiceWorker(page);
    await context.setOffline(true);
    const owenMiss = await page.evaluate(async (url) => {
      const res = await fetch(url, { headers: { accept: "application/json" } });
      return { status: res.status, text: await res.text() };
    }, scheduleApiPath());
    expect(owenMiss.status).not.toBe(200);
    expect(owenMiss.status).toBe(503);
    expect(owenMiss.text).not.toContain(marker);
    expect(owenMiss.text).not.toContain("Tessa");
    await context.setOffline(false);

    // Owen loads schedule online: cache is namespaced to Owen only and excludes manager drafts.
    const owenScheduleRes = page.waitForResponse(
      (res) => res.url().includes("/api/schedule") && res.request().method() === "GET",
    );
    await page.goto("/schedule");
    expect((await owenScheduleRes).status()).toBe(200);
    const owenCache = `harbourline-user-${owenId}-v2`;
    await expect
      .poll(async () => {
        const state = await cacheSnapshot(page);
        return {
          names: state.names.filter((name) => name.startsWith("harbourline-user-")),
          hasSchedule: (state.entries[owenCache] ?? []).some((item) =>
            item.path.startsWith("/api/schedule"),
          ),
        };
      })
      .toEqual({ names: [owenCache], hasSchedule: true });
    expect(owenCache).not.toBe(mayaCache);
    const owenCacheState = await cacheSnapshot(page);
    expect(owenCacheState.names).not.toContain(mayaCache);
    expect(JSON.stringify(owenCacheState)).not.toContain(String(mayaCache));

    // Owen's cached schedule response must not contain the manager-only draft marker.
    const owenCachedText = await page.evaluate(async (cacheName) => {
      const cache = await caches.open(cacheName);
      const requests = await cache.keys();
      let text = "";
      for (const request of requests) {
        if (!new URL(request.url).pathname.startsWith("/api/schedule")) continue;
        const res = await cache.match(request);
        if (res) text += await res.clone().text();
      }
      return text;
    }, owenCache);
    expect(owenCachedText).toContain("shifts");
    expect(owenCachedText).not.toContain(marker);

    // Logging out Owen clears his cache as well.
    await signOutViaUi(page);
    await expect
      .poll(async () => {
        const state = await cacheSnapshot(page);
        return state.names.filter((name) => name.startsWith("harbourline-user-"));
      })
      .toEqual([]);
    await expectNoHorizontalOverflow(page, "offline cache isolation schedule page");
  } finally {
    await context.setOffline(false).catch(() => undefined);
    await cleanupPhase5(snapshot, { manager, shiftIds: createdShiftIds });
  }
});
