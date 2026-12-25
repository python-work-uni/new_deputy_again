/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import { newClient } from "./support/http";
import { employeeClient, loadDirectory, managerClient } from "./support/phase2";
import {
  cleanupPhase5,
  createNews,
  createNewsRaw,
  deleteNewsRaw,
  listNews,
  SEEDED_NEWS_BODY,
  SEEDED_NEWS_TITLE,
  snapshotPhase5,
  updateNewsRaw,
} from "./support/phase5";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import {
  expectNoHorizontalOverflow,
  signIn,
  signOutViaUi,
} from "./support/ui";

// AC-29 / AC-3 / AC-33 / AC-35: news feed CRUD, validation, ordering, RBAC,
// seeded welcome post, and Team news UI on desktop 1280px + mobile 390px.

function isNewsSorted(posts: Array<Record<string, any>>): boolean {
  for (let i = 1; i < posts.length; i += 1) {
    const prev = posts[i - 1];
    const cur = posts[i];
    const prevTime = Date.parse(String(prev.createdAt));
    const curTime = Date.parse(String(cur.createdAt));
    if (prevTime < curTime) return false;
    if (prevTime === curTime && Number(prev.id) < Number(cur.id)) return false;
  }
  return true;
}

test("AC-29 / AC-3 / AC-33 API: seeded welcome post, newest-first ordering, manager news CRUD, validation, RBAC and no partial writes", async () => {
  const manager = await managerClient();
  const owen = await employeeClient("owen@kestrel.test");
  const anon = newClient();
  const snapshot = snapshotPhase5();
  try {
    const dir = await loadDirectory(manager);
    const managerId = dir.staffId("maya@kestrel.test");

    const seededFeed = await listNews(manager);
    const seeded = seededFeed.find((post) => post.title === SEEDED_NEWS_TITLE);
    expect(seeded, "seeded welcome news post must be visible").toBeTruthy();
    expect(seeded!.body).toBe(SEEDED_NEWS_BODY);
    expect(Number(seeded!.authorId)).toBe(managerId);
    expect(String(seeded!.authorName)).toMatch(/maya/i);
    expect(Number.isFinite(Date.parse(String(seeded!.createdAt)))).toBe(true);
    expect(Number.isFinite(Date.parse(String(seeded!.updatedAt)))).toBe(true);
    expect(isNewsSorted(seededFeed), "news feed must be newest-first").toBe(true);

    // Unauthenticated 401 on all news endpoints.
    expectJsonError(await anon.get("/api/news"), 401);
    expectJsonError(await createNewsRaw(anon, { title: "Anon", body: "Body" }), 401);
    expectJsonError(await updateNewsRaw(anon, seeded!.id, { title: "Anon" }), 401);
    expectJsonError(await deleteNewsRaw(anon, seeded!.id), 401);

    // Employee can read but cannot create.
    const owenFeed = await listNews(owen);
    expect(owenFeed.some((post) => post.title === SEEDED_NEWS_TITLE)).toBe(true);
    const before = owenFeed.length;
    expectJsonError(await createNewsRaw(owen, { title: "Employee post", body: "Nope" }), 403);
    expect((await listNews(manager)).length).toBe(before);

    // Manager validation errors -> 400 with no partial writes.
    const invalidPayloads: Array<Record<string, unknown>> = [
      {},
      { title: "Only title" },
      { body: "Only body" },
      { title: "", body: "Body" },
      { title: "   ", body: "Body" },
      { title: "Title", body: "" },
      { title: "Title", body: "   " },
      { title: "a".repeat(121), body: "Body" },
      { title: "Title", body: "b".repeat(5001) },
      { title: 5, body: "Body" },
      { title: "Title", body: null },
      { title: "Title", body: "Body", unexpected: true },
    ];
    for (const payload of invalidPayloads) {
      expectJsonError(
        await createNewsRaw(manager, payload),
        400,
      );
    }
    expectJsonError(
      await manager.post("/api/news", {
        data: "{not-json",
        headers: { "content-type": "application/json" },
      }),
      400,
    );
    expect((await listNews(manager)).length, "invalid news payloads must write nothing").toBe(before);

    // Valid manager create trims and persists.
    const created = await createNews(manager, {
      title: "  Night shift update  ",
      body: "  Kitchen closes at 10 pm this Friday.  ",
    });
    expect(created.title).toBe("Night shift update");
    expect(created.body).toBe("Kitchen closes at 10 pm this Friday.");
    expect(Number(created.authorId)).toBe(managerId);
    expect(String(created.authorName)).toMatch(/maya/i);
    expect(Number.isFinite(Date.parse(String(created.createdAt)))).toBe(true);
    const second = await createNews(manager, {
      title: "Weekend roster live",
      body: "Weekend shifts are now published.",
    });
    const afterCreate = await listNews(manager);
    expect(Number(afterCreate[0].id)).toBe(Number(second.id));
    expect(isNewsSorted(afterCreate), "newly created post must appear first newest-first").toBe(true);
    expect(afterCreate.some((post) => Number(post.id) === Number(created.id))).toBe(true);

    // Employee mutation attempts on real posts forbidden, no data change.
    expectJsonError(await updateNewsRaw(owen, created.id, { title: "Hacked" }), 403);
    expectJsonError(await deleteNewsRaw(owen, created.id), 403);
    const stillThere = (await listNews(manager)).find(
      (post) => Number(post.id) === Number(created.id),
    );
    expect(stillThere?.title).toBe("Night shift update");

    // Configurable PATCH validation and errors.
    for (const payload of [
      {},
      { title: "" },
      { title: "   " },
      { body: "" },
      { body: "   " },
      { title: "a".repeat(121) },
      { body: "b".repeat(5001) },
      { title: 5 },
      { extra: true },
    ]) {
      expectJsonError(await updateNewsRaw(manager, created.id, payload), 400);
    }
    expectJsonError(await updateNewsRaw(manager, 999999, { title: "Missing" }), 404);
    expectJsonError(await updateNewsRaw(manager, "not-an-id", { title: "Bad" }), 400);
    expectJsonError(await deleteNewsRaw(manager, 999999), 404);
    expectJsonError(await deleteNewsRaw(manager, "not-an-id"), 400);
    const unchanged = (await listNews(manager)).find(
      (post) => Number(post.id) === Number(created.id),
    );
    expect(unchanged?.title).toBe("Night shift update");
    expect(unchanged?.body).toBe("Kitchen closes at 10 pm this Friday.");

    // Valid PATCH persists immediately; title-only then body-only.
    const titlePatched = expectJsonContent(
      await updateNewsRaw(manager, created.id, { title: "  Night shift update v2  " }),
      200,
    ).post;
    expect(titlePatched.title).toBe("Night shift update v2");
    expect(titlePatched.body).toBe("Kitchen closes at 10 pm this Friday.");
    const bodyPatched = expectJsonContent(
      await updateNewsRaw(manager, created.id, { body: "Kitchen closes at 11 pm this Friday." }),
      200,
    ).post;
    expect(bodyPatched.title).toBe("Night shift update v2");
    expect(bodyPatched.body).toBe("Kitchen closes at 11 pm this Friday.");
    const persisted = (await listNews(manager)).find(
      (post) => Number(post.id) === Number(created.id),
    );
    expect(persisted?.title).toBe("Night shift update v2");
    expect(persisted?.body).toBe("Kitchen closes at 11 pm this Friday.");

    // Delete reflects immediately and seeded post remains.
    const deleted = expectJsonContent(await deleteNewsRaw(manager, created.id), 200);
    expect(deleted.deleted).toBe(true);
    expect(Number(deleted.id)).toBe(Number(created.id));
    const afterDelete = await listNews(manager);
    expect(afterDelete.some((post) => Number(post.id) === Number(created.id))).toBe(false);
    expect(afterDelete.some((post) => post.title === SEEDED_NEWS_TITLE)).toBe(true);
  } finally {
    await cleanupPhase5(snapshot, { manager });
  }
});

test("AC-29 / AC-35 UI desktop 1280px: manager creates/edits/deletes news with validation + reload persistence; employee sees read-only feed", async ({
  page,
}) => {
  const manager = await managerClient();
  const snapshot = snapshotPhase5();
  try {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/team");

    const teamPage = page.locator('[data-testid="team-page"]');
    await expect(teamPage).toBeVisible();
    await expect(page.locator("h1").first()).toContainText(/team/i);
    const newsFeed = page.locator('[data-testid="news-feed"]');
    await expect(newsFeed).toBeVisible();
    const seededCard = newsFeed
      .locator('[data-testid="news-post"]')
      .filter({ hasText: SEEDED_NEWS_TITLE });
    await expect(seededCard).toBeVisible();
    await expect(seededCard.locator('[data-testid="news-body"]')).toContainText(SEEDED_NEWS_BODY);
    await expect(seededCard.locator('[data-testid="news-author"]')).toContainText(/maya/i);
    const seededTime = seededCard.locator('[data-testid="news-timestamp"]');
    await expect(seededTime).toBeVisible();
    await expect(seededTime).toHaveAttribute("datetime", /.+/);

    const newButton = page.locator('[data-testid="news-new-button"]');
    await expect(newButton).toBeVisible();
    await expect(newButton).toHaveAccessibleName(/new announcement/i);

    // Create dialog: validation alert keeps dialog open and writes nothing.
    await newButton.click();
    let dialog = page.getByRole("dialog", { name: /^new announcement$/i });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel(/^title$/i)).toBeVisible();
    await expect(dialog.getByLabel(/^body$/i)).toBeVisible();
    await dialog.getByRole("button", { name: /^save announcement$/i }).click();
    const dialogError = dialog.locator('[data-testid="news-error"]');
    await expect(dialogError).toBeVisible();
    await expect(dialogError).toHaveAttribute("role", "alert");
    await expect(dialog).toBeVisible();
    expect((await listNews(manager)).some((p) => p.title.includes("Friday briefing"))).toBe(false);

    // Escape closes and restores focus to trigger.
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(newButton).toBeFocused();

    // Valid create.
    await newButton.click();
    dialog = page.getByRole("dialog", { name: /^new announcement$/i });
    await dialog.getByLabel(/^title$/i).fill("Friday briefing");
    await dialog.getByLabel(/^body$/i).fill("All hands at 4 pm in the pavilion.");
    await dialog.getByRole("button", { name: /^save announcement$/i }).click();
    await expect(dialog).toBeHidden();
    const createdCard = newsFeed
      .locator('[data-testid="news-post"]')
      .filter({ hasText: "Friday briefing" });
    await expect(createdCard).toBeVisible();
    await expect(createdCard.locator('[data-testid="news-body"]')).toContainText(
      "All hands at 4 pm in the pavilion.",
    );
    await expect(createdCard.locator('[data-testid="news-author"]')).toContainText(/maya/i);
    await expect(newsFeed.locator('[data-testid="news-post"]').first()).toContainText(
      "Friday briefing",
    );
    await page.reload();
    await expect(
      newsFeed.locator('[data-testid="news-post"]').filter({ hasText: "Friday briefing" }),
    ).toBeVisible();

    // Edit dialog prefilled and persists.
    const persistedCard = newsFeed
      .locator('[data-testid="news-post"]')
      .filter({ hasText: "Friday briefing" });
    await persistedCard.getByRole("button", { name: /^edit$/i }).click();
    dialog = page.getByRole("dialog", { name: /^edit announcement$/i });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel(/^title$/i)).toHaveValue("Friday briefing");
    await expect(dialog.getByLabel(/^body$/i)).toHaveValue("All hands at 4 pm in the pavilion.");
    await dialog.getByLabel(/^title$/i).fill("Friday briefing updated");
    await dialog.getByLabel(/^body$/i).fill("All hands moved to 5 pm.");
    await dialog.getByRole("button", { name: /^save announcement$/i }).click();
    await expect(dialog).toBeHidden();
    const editedCard = newsFeed
      .locator('[data-testid="news-post"]')
      .filter({ hasText: "Friday briefing updated" });
    await expect(editedCard).toBeVisible();
    await expect(editedCard.locator('[data-testid="news-body"]')).toContainText(
      "All hands moved to 5 pm.",
    );
    await page.reload();
    await expect(
      newsFeed.locator('[data-testid="news-post"]').filter({ hasText: "Friday briefing updated" }),
    ).toBeVisible();

    // Delete directly and persists.
    const cardToDelete = newsFeed
      .locator('[data-testid="news-post"]')
      .filter({ hasText: "Friday briefing updated" });
    await cardToDelete.getByRole("button", { name: /^delete$/i }).click();
    await expect(cardToDelete).toHaveCount(0);
    await page.reload();
    await expect(
      newsFeed.locator('[data-testid="news-post"]').filter({ hasText: "Friday briefing updated" }),
    ).toHaveCount(0);
    expect((await listNews(manager)).some((p) => p.title.includes("Friday briefing"))).toBe(false);
    await expectNoHorizontalOverflow(page, "desktop /team manager news");

    // Employee read-only feed.
    await signOutViaUi(page);
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await page.goto("/team");
    await expect(page.locator('[data-testid="team-page"]')).toBeVisible();
    const employeeFeed = page.locator('[data-testid="news-feed"]');
    await expect(
      employeeFeed.locator('[data-testid="news-post"]').filter({ hasText: SEEDED_NEWS_TITLE }),
    ).toBeVisible();
    await expect(page.locator('[data-testid="news-new-button"]')).toHaveCount(0);
    await expect(employeeFeed.getByRole("button", { name: /^edit$/i })).toHaveCount(0);
    await expect(employeeFeed.getByRole("button", { name: /^delete$/i })).toHaveCount(0);
    await page.reload();
    await expect(
      employeeFeed.locator('[data-testid="news-post"]').filter({ hasText: SEEDED_NEWS_TITLE }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page, "desktop /team employee read-only news");
  } finally {
    await cleanupPhase5(snapshot, { manager });
  }
});

test("AC-29 / AC-35 UI mobile 390px: manager news create/edit/delete fits handset and persists; employee sees read-only feed", async ({
  page,
}) => {
  const manager = await managerClient();
  const snapshot = snapshotPhase5();
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/team");

    const teamPage = page.locator('[data-testid="team-page"]');
    await expect(teamPage).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile /team manager news");
    const newButton = page.locator('[data-testid="news-new-button"]');
    await expect(newButton).toBeVisible();
    const newBox = await newButton.boundingBox();
    expect(newBox, "mobile New announcement must render").not.toBeNull();
    expect(newBox!.height, "mobile New announcement touch target >= 40px").toBeGreaterThanOrEqual(40);

    await newButton.click();
    const dialog = page.getByRole("dialog", { name: /^new announcement$/i });
    await expect(dialog).toBeVisible();
    const dialogBox = await dialog.boundingBox();
    expect(dialogBox, "mobile news dialog must render").not.toBeNull();
    expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
    expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(391);
    const saveButton = dialog.getByRole("button", { name: /^save announcement$/i });
    const saveBox = await saveButton.boundingBox();
    expect(saveBox, "mobile Save announcement must render").not.toBeNull();
    expect(saveBox!.height, "mobile Save announcement touch target >= 40px").toBeGreaterThanOrEqual(40);
    await dialog.getByLabel(/^title$/i).fill("Mobile announcement");
    await dialog.getByLabel(/^body$/i).fill("Posted from the handset view.");
    await saveButton.click();
    await expect(dialog).toBeHidden();

    const feed = page.locator('[data-testid="news-feed"]');
    const card = feed.locator('[data-testid="news-post"]').filter({ hasText: "Mobile announcement" });
    await expect(card).toBeVisible();
    await page.reload();
    const persisted = feed
      .locator('[data-testid="news-post"]')
      .filter({ hasText: "Mobile announcement" });
    await expect(persisted).toBeVisible();
    const editButton = persisted.getByRole("button", { name: /^edit$/i });
    await editButton.click();
    const editDialog = page.getByRole("dialog", { name: /^edit announcement$/i });
    await editDialog.getByLabel(/^title$/i).fill("Mobile announcement edited");
    await editDialog.getByRole("button", { name: /^save announcement$/i }).click();
    await expect(editDialog).toBeHidden();
    await expect(
      feed.locator('[data-testid="news-post"]').filter({ hasText: "Mobile announcement edited" }),
    ).toBeVisible();
    await page.reload();
    const edited = feed
      .locator('[data-testid="news-post"]')
      .filter({ hasText: "Mobile announcement edited" });
    await expect(edited).toBeVisible();
    await edited.getByRole("button", { name: /^delete$/i }).click();
    await expect(edited).toHaveCount(0);
    await page.reload();
    await expect(
      feed.locator('[data-testid="news-post"]').filter({ hasText: "Mobile announcement edited" }),
    ).toHaveCount(0);
    await expectNoHorizontalOverflow(page, "mobile /team manager after news CRUD");

    await page.context().clearCookies();
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await page.goto("/team");
    await expect(page.locator('[data-testid="team-page"]')).toBeVisible();
    await expect(
      page
        .locator('[data-testid="news-feed"]')
        .locator('[data-testid="news-post"]')
        .filter({ hasText: SEEDED_NEWS_TITLE }),
    ).toBeVisible();
    await expect(page.locator('[data-testid="news-new-button"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="news-feed"]').getByRole("button", { name: /^edit$/i })).toHaveCount(0);
    await expectNoHorizontalOverflow(page, "mobile /team employee read-only news");
  } finally {
    await cleanupPhase5(snapshot, { manager });
  }
});
