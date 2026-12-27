/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import { loginClient, newClient } from "./support/http";
import { employeeClient, loadDirectory, managerClient } from "./support/phase2";
import {
  cleanupPhase5,
  createChannelRaw,
  createConversationRaw,
  createTempStaff,
  getChannelMessagesRaw,
  getConversationMessagesRaw,
  getChannelMessages,
  getConversationMessages,
  listConversations,
  listConversationsRaw,
  markChannelReadRaw,
  markChannelRead,
  markConversationReadRaw,
  markConversationRead,
  SEEDED_CHANNEL_MESSAGES,
  SEEDED_CHANNEL_NAME,
  SEEDED_DM_MESSAGES,
  sendChannelMessageRaw,
  sendChannelMessage,
  sendConversationMessageRaw,
  sendConversationMessage,
  snapshotPhase5,
} from "./support/phase5";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_PASSWORD, STAFF_DEFAULT_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn, signOutViaUi } from "./support/ui";
import { queryAll } from "./support/db";

// AC-30 / AC-3 / AC-33 / AC-35: team messaging seeded conversations, unread
// counts, filter chips, participant/active-user authorization, channel and DM
// creation, message validation/send/read persistence, desktop 1280px and
// mobile 390px Team UI.

function byKind(conversations: Array<Record<string, any>>) {
  return {
    channels: conversations.filter((c) => c.kind === "channel"),
    directs: conversations.filter((c) => c.kind === "direct"),
  };
}

test("AC-30 / AC-33 API: seeded Team channel + DM conversation list, ordering, unread counts, filters, message send and persistent mark-read", async () => {
  const manager = await managerClient();
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const anon = newClient();
  const snapshot = snapshotPhase5();
  try {
    const dir = await loadDirectory(manager);
    const owenId = dir.staffId("owen@kestrel.test");

    // Unauthenticated 401 across all messaging endpoints.
    expectJsonError(await listConversationsRaw(anon), 401);
    expectJsonError(await createChannelRaw(anon, { name: "Anon channel" }), 401);
    expectJsonError(await getChannelMessagesRaw(anon, 1), 401);
    expectJsonError(await sendChannelMessageRaw(anon, 1, { body: "Anon" }), 401);
    expectJsonError(await markChannelReadRaw(anon, 1), 401);
    expectJsonError(await createConversationRaw(anon, { userId: owenId }), 401);
    expectJsonError(await getConversationMessagesRaw(anon, 1), 401);
    expectJsonError(await sendConversationMessageRaw(anon, 1, { body: "Anon" }), 401);
    expectJsonError(await markConversationReadRaw(anon, 1), 401);

    // Manager (Maya) view: seeded Team channel + seeded DM with Owen, newest activity order.
    const mayaList = await listConversations(manager);
    const maya = byKind(mayaList);
    expect(maya.channels.length).toBe(1);
    expect(maya.directs.length).toBe(1);
    const mayaChannel = maya.channels[0];
    expect(mayaChannel.name).toBe(SEEDED_CHANNEL_NAME);
    expect(mayaChannel.lastMessage.body).toBe(SEEDED_CHANNEL_MESSAGES[1]);
    expect(Number(mayaChannel.lastMessage.authorId)).toBe(owenId);
    expect(mayaChannel.unreadCount).toBe(1);
    const mayaDm = maya.directs[0];
    expect(mayaDm.name).toMatch(/owen/i);
    expect(Number(mayaDm.otherUserId)).toBe(owenId);
    expect(mayaDm.lastMessage.body).toBe(SEEDED_DM_MESSAGES[1]);
    expect(Number(mayaDm.lastMessage.authorId)).toBe(dir.staffId("maya@kestrel.test"));
    expect(mayaDm.unreadCount).toBe(1);
    expect(Number.isFinite(Date.parse(String(mayaChannel.lastMessageAt)))).toBe(true);
    expect(Number.isFinite(Date.parse(String(mayaDm.lastMessageAt)))).toBe(true);
    expect(Date.parse(String(mayaDm.lastMessageAt))).toBeGreaterThanOrEqual(
      Date.parse(String(mayaChannel.lastMessageAt)),
    );
    expect(mayaList[0].kind).toBe("direct");
    expect(mayaList[1].kind).toBe("channel");

    // Filters on Maya's list.
    expect((await listConversations(manager, "all")).length).toBe(2);
    expect((await listConversations(manager, "unread")).length).toBe(2);
    const mayaDirect = await listConversations(manager, "direct");
    expect(mayaDirect.length).toBe(1);
    expect(mayaDirect[0].kind).toBe("direct");
    const mayaChannels = await listConversations(manager, "channels");
    expect(mayaChannels.length).toBe(1);
    expect(mayaChannels[0].kind).toBe("channel");
    expectJsonError(await listConversationsRaw(manager, "bogus"), 400);

    // Owen (employee) view: own DM + channel, own messages exclude unread.
    const owenList = await listConversations(owen);
    const owenView = byKind(owenList);
    expect(owenView.channels.length).toBe(1);
    expect(owenView.directs.length).toBe(1);
    expect(owenView.channels[0].unreadCount, "Maya's seeded channel message is unread for Owen").toBe(1);
    expect(owenView.directs[0].unreadCount, "Maya's seeded DM reply is unread for Owen").toBe(1);

    // Tessa (employee not in Maya-Owen DM) sees only the company channel and both messages unread.
    const tessaList = await listConversations(tessa);
    const tessaView = byKind(tessaList);
    expect(tessaView.channels.length).toBe(1);
    expect(tessaView.directs.length).toBe(0);
    expect(tessaView.channels[0].name).toBe(SEEDED_CHANNEL_NAME);
    expect(tessaView.channels[0].unreadCount).toBe(2);
    expect((await listConversations(tessa, "unread")).length).toBe(1);
    expect((await listConversations(tessa, "direct")).length).toBe(0);
    expect((await listConversations(tessa, "channels")).length).toBe(1);

    // Channel messages oldest-first with author/timestamp fields.
    const channelMessages = await getChannelMessages(manager, 1);
    expect(channelMessages.channel.name).toBe(SEEDED_CHANNEL_NAME);
    expect(channelMessages.messages.map((m) => m.body)).toEqual(SEEDED_CHANNEL_MESSAGES);
    expect(channelMessages.messages.map((m) => Number(m.id))).toEqual(
      [...channelMessages.messages.map((m) => Number(m.id))].sort((a, b) => a - b),
    );
    for (const msg of channelMessages.messages) {
      expect(String(msg.authorName).trim().length).toBeGreaterThan(0);
      expect(Number.isFinite(Date.parse(String(msg.createdAt)))).toBe(true);
    }

    // Tessa sends a channel message; list order, preview and unread counts update.
    const sent = await sendChannelMessage(tessa, 1, "  Hello team from Tessa  ");
    expect(sent.body).toBe("Hello team from Tessa");
    expect(Number(sent.channelId)).toBe(1);
    expect(sent.conversationId).toBeNull();
    expect(String(sent.authorName)).toMatch(/tessa/i);
    const afterSendMaya = await listConversations(manager);
    expect(afterSendMaya[0].kind).toBe("channel");
    expect(afterSendMaya[0].lastMessage.body).toBe("Hello team from Tessa");
    expect(afterSendMaya[0].unreadCount).toBe(2);
    expect(afterSendMaya.find((c) => c.kind === "direct")!.unreadCount).toBe(1);
    const threadAfterSend = await getChannelMessages(manager, 1);
    expect(threadAfterSend.messages[threadAfterSend.messages.length - 1].body).toBe(
      "Hello team from Tessa",
    );

    // Maya marks channel read: unread resets, lastReadMessageId = max message id, persists.
    const channelMessagesAfterSend = threadAfterSend.messages;
    const maxChannelMessageId = Number(channelMessagesAfterSend[channelMessagesAfterSend.length - 1].id);
    const readChannel = await markChannelRead(manager, 1);
    expect(readChannel.read).toBe(true);
    expect(Number(readChannel.channelId)).toBe(1);
    expect(Number(readChannel.lastReadMessageId)).toBe(maxChannelMessageId);
    expect(Number.isFinite(Date.parse(String(readChannel.lastReadAt)))).toBe(true);
    const afterReadMaya = await listConversations(manager);
    expect(afterReadMaya.find((c) => c.kind === "channel")!.unreadCount).toBe(0);
    expect(afterReadMaya.find((c) => c.kind === "direct")!.unreadCount).toBe(1);
    expect((await listConversations(manager)).find((c) => c.kind === "channel")!.unreadCount).toBe(0);

    // A later message from someone else increments unread by only the new message.
    await sendChannelMessage(owen, 1, "Late roster note");
    const afterLater = await listConversations(manager);
    expect(afterLater.find((c) => c.kind === "channel")!.unreadCount).toBe(1);

    // Owen marks DM read: unread resets and persists; Maya's own new DM message makes Owen unread again.
    const dmMessages = await getConversationMessages(owen, 1);
    expect(dmMessages.messages.map((m) => m.body)).toEqual(SEEDED_DM_MESSAGES);
    const maxDmId = Math.max(...dmMessages.messages.map((m) => Number(m.id)));
    const readDm = await markConversationRead(owen, 1);
    expect(readDm.read).toBe(true);
    expect(Number(readDm.conversationId)).toBe(1);
    expect(Number(readDm.lastReadMessageId)).toBe(maxDmId);
    expect(Number.isFinite(Date.parse(String(readDm.lastReadAt)))).toBe(true);
    expect((await listConversations(owen)).find((c) => c.kind === "direct")!.unreadCount).toBe(0);
    const mayaDmSend = await sendConversationMessage(manager, 1, "One more DM for Owen");
    expect(mayaDmSend.body).toBe("One more DM for Owen");
    const owenAfterMayaSend = await listConversations(owen);
    expect(owenAfterMayaSend.find((c) => c.kind === "direct")!.unreadCount).toBe(1);
    const mayaAfterOwnDmSend = await listConversations(manager);
    expect(mayaAfterOwnDmSend.find((c) => c.kind === "direct")!.unreadCount).toBe(0);
  } finally {
    await cleanupPhase5(snapshot, { manager });
  }
});

test("AC-30 / AC-3 / AC-33 API: DM creation/reuse/active-user rules, strict participant + inactive authorization, channel creation uniqueness/RBAC, message validation and read markers", async () => {
  const manager = await managerClient();
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const snapshot = snapshotPhase5();
  try {
    const dir = await loadDirectory(manager);
    const owenId = dir.staffId("owen@kestrel.test");
    const tessaId = dir.staffId("tessa@kestrel.test");
    const mayaId = dir.staffId("maya@kestrel.test");

    const inactive = await createTempStaff(manager, { active: false });
    const activeTemp = await createTempStaff(manager, { active: true });

    // Tessa creates a DM with Owen (201), Owen reuses it (200) with the same id.
    const tessaDmRes = await createConversationRaw(tessa, { userId: owenId });
    expect(tessaDmRes.status, tessaDmRes.text).toBe(201);
    const tessaDmBody = expectJsonContent(tessaDmRes, 201);
    expect(tessaDmBody.created).toBe(true);
    const tessaDm = tessaDmBody.conversation as Record<string, any>;
    expect(tessaDm.kind).toBe("direct");
    expect(Number(tessaDm.otherUserId)).toBe(owenId);
    expect(tessaDm.name).toMatch(/owen/i);
    expect(tessaDm.unreadCount).toBe(0);
    const tessaDmId = Number(tessaDm.id);

    const owenReuseRes = await createConversationRaw(owen, { userId: tessaId });
    expect(owenReuseRes.status, owenReuseRes.text).toBe(200);
    const owenReuseBody = expectJsonContent(owenReuseRes, 200);
    expect(owenReuseBody.created).toBe(false);
    expect(Number(owenReuseBody.conversation.id)).toBe(tessaDmId);
    expect(Math.min(tessaId, owenId)).toBeLessThan(Math.max(tessaId, owenId));
    const pairRows = queryAll(
      "SELECT user_low_id, user_high_id, COUNT(*) AS count FROM conversations WHERE user_low_id = ? AND user_high_id = ? GROUP BY user_low_id, user_high_id",
      Math.min(tessaId, owenId),
      Math.max(tessaId, owenId),
    );
    expect(pairRows.length).toBe(1);
    expect(Number(pairRows[0].count)).toBe(1);

    // Invalid DM creations -> 400 and no new rows.
    const beforeConversations = queryAll("SELECT id FROM conversations").length;
    for (const payload of [
      {},
      { userId: tessaId },
      { userId: Number(inactive.id) },
      { userId: 999999 },
      { userId: "not-a-number" },
      { userId: 0 },
      { userId: owenId, extra: true },
    ]) {
      expectJsonError(await createConversationRaw(tessa, payload), 400);
    }
    expect(queryAll("SELECT id FROM conversations").length).toBe(beforeConversations);

    // Non-participant (Maya) cannot read, send or mark read on Tessa-Owen DM; no content leak.
    const privateMarker = "Tessa private DM marker";
    const sentDm = await sendConversationMessage(tessa, tessaDmId, `  ${privateMarker}  `);
    expect(sentDm.body).toBe(privateMarker);
    expect(Number(sentDm.conversationId)).toBe(tessaDmId);
    expect(sentDm.channelId).toBeNull();
    expect(String(sentDm.authorName)).toMatch(/tessa/i);

    for (const res of [
      await getConversationMessagesRaw(manager, tessaDmId),
      await sendConversationMessageRaw(manager, tessaDmId, { body: "Intruder" }),
      await markConversationReadRaw(manager, tessaDmId),
    ]) {
      expectJsonError(res, [403, 404]);
      expect(res.text, "non-participant denial must not leak message content").not.toContain(
        privateMarker,
      );
    }

    // Owen (participant) reads messages oldest-first; unread increments; mark read resets it.
    const owenThread = await getConversationMessages(owen, tessaDmId);
    expect(owenThread.conversation.kind).toBe("direct");
    expect(Number(owenThread.conversation.otherUserId)).toBe(tessaId);
    expect(owenThread.messages.map((m) => m.body)).toEqual([privateMarker]);
    const owenDirect = (await listConversations(owen, "direct")).find(
      (c) => Number(c.id) === tessaDmId,
    );
    expect(owenDirect!.unreadCount).toBe(1);
    expect(owenDirect!.lastMessage.body).toBe(privateMarker);
    const readResult = await markConversationRead(owen, tessaDmId);
    expect(readResult.read).toBe(true);
    expect(Number(readResult.lastReadMessageId)).toBe(Number(sentDm.id));
    expect(
      (await listConversations(owen, "direct")).find((c) => Number(c.id) === tessaDmId)!.unreadCount,
    ).toBe(0);

    // Invalid / unknown / malformed conversation routes.
    expectJsonError(await getConversationMessagesRaw(tessa, 999999), 404);
    expectJsonError(await sendConversationMessageRaw(tessa, 999999, { body: "Nobody" }), 404);
    expectJsonError(await markConversationReadRaw(tessa, 999999), 404);
    expectJsonError(await getConversationMessagesRaw(tessa, "bad-id"), 400);
    expectJsonError(await sendConversationMessageRaw(tessa, "bad-id", { body: "Bad id" }), 400);
    expectJsonError(await markConversationReadRaw(tessa, "bad-id"), 400);

    // Message body validation -> 400 no writes.
    const beforeMessages = queryAll("SELECT id FROM messages WHERE conversation_id = ?", tessaDmId)
      .length;
    for (const payload of [
      {},
      { body: "" },
      { body: "   " },
      { body: "m".repeat(2001) },
      { body: 5 },
      { body: null },
      { body: "valid", extra: true },
    ]) {
      expectJsonError(await sendConversationMessageRaw(tessa, tessaDmId, payload), 400);
    }
    expect(queryAll("SELECT id FROM messages WHERE conversation_id = ?", tessaDmId).length).toBe(
      beforeMessages,
    );

    // Active temp creates a DM with Owen, sends, then is deactivated: session invalid 401;
    // Owen can no longer send to the inactive other participant (400).
    const tempClient = await loginClient(String(activeTemp.email), STAFF_DEFAULT_PASSWORD);
    const tempCreateRes = await createConversationRaw(tempClient, { userId: owenId });
    expect(tempCreateRes.status, tempCreateRes.text).toBe(201);
    const tempDmId = Number(expectJsonContent(tempCreateRes, 201).conversation.id);
    await sendConversationMessage(tempClient, tempDmId, "Temp says hi");
    const deactivate = await manager.patch(`/api/staff/${activeTemp.id}`, { data: { active: false } });
    expectJsonContent(deactivate, 200);
    expectJsonError(await listConversationsRaw(tempClient), 401);
    expectJsonError(await sendConversationMessageRaw(tempClient, tempDmId, { body: "Still here" }), 401);
    expectJsonError(await sendConversationMessageRaw(owen, tempDmId, { body: "Reply to inactive" }), 400);

    // Manager channel creation validation/RBAC/uniqueness.
    expectJsonError(await createChannelRaw(tessa, { name: "Employee channel" }), 403);
    expect(queryAll("SELECT id FROM channels WHERE name = 'Employee channel'").length).toBe(0);
    for (const payload of [
      {},
      { name: "" },
      { name: "   " },
      { name: "c".repeat(81) },
      { name: 5 },
      { name: null },
      { name: "Valid", extra: true },
    ]) {
      expectJsonError(await createChannelRaw(manager, payload), 400);
    }
    expectJsonError(await createChannelRaw(manager, { name: "team" }), 409);
    expectJsonError(await createChannelRaw(manager, { name: "TEAM" }), 409);
    const channel = (await createChannelRaw(manager, { name: "  Kitchen Crew  " })) as any;
    const createdChannel = expectJsonContent(channel, 201).channel;
    expect(createdChannel.name).toBe("Kitchen Crew");
    expect(Number(createdChannel.createdBy)).toBe(mayaId);
    expect(Number.isFinite(Date.parse(String(createdChannel.createdAt)))).toBe(true);
    expectJsonError(await createChannelRaw(manager, { name: "kitchen crew" }), 409);

    // All active users see the new channel; messages/read marker work; invalid/unknown errors.
    const tessaChannels = await listConversations(tessa, "channels");
    const newChannelRow = tessaChannels.find((c) => c.name === "Kitchen Crew");
    expect(newChannelRow, "new channel must appear for active users").toBeTruthy();
    expect(newChannelRow!.lastMessage).toBeNull();
    expect(newChannelRow!.unreadCount).toBe(0);
    expect(newChannelRow!.lastMessageAt).toBe(createdChannel.createdAt);
    const newChannelId = Number(newChannelRow!.id);
    expect((await getChannelMessages(tessa, newChannelId)).messages).toEqual([]);
    const channelSent = await sendChannelMessage(tessa, newChannelId, "Kitchen prep list ready");
    expect(Number(channelSent.channelId)).toBe(newChannelId);
    const owenChannelView = (await listConversations(owen, "channels")).find(
      (c) => Number(c.id) === newChannelId,
    );
    expect(owenChannelView!.unreadCount).toBe(1);
    await markChannelRead(owen, newChannelId);
    expect(
      (await listConversations(owen, "channels")).find((c) => Number(c.id) === newChannelId)!
        .unreadCount,
    ).toBe(0);
    for (const [res, status] of [
      [await getChannelMessagesRaw(tessa, 999999), 404],
      [await sendChannelMessageRaw(tessa, 999999, { body: "Missing channel" }), 404],
      [await markChannelReadRaw(tessa, 999999), 404],
      [await getChannelMessagesRaw(tessa, "bad-id"), 400],
      [await sendChannelMessageRaw(tessa, "bad-id", { body: "Bad channel" }), 400],
      [await markChannelReadRaw(tessa, "bad-id"), 400],
    ] as const) {
      expectJsonError(res, status);
    }
    const messageCount = queryAll("SELECT id FROM messages WHERE channel_id = ?", newChannelId).length;
    for (const payload of [
      {},
      { body: "" },
      { body: "   " },
      { body: "x".repeat(2001) },
      { body: 5 },
      { body: "ok", extra: true },
    ]) {
      expectJsonError(await sendChannelMessageRaw(tessa, newChannelId, payload), 400);
    }
    expect(queryAll("SELECT id FROM messages WHERE channel_id = ?", newChannelId).length).toBe(
      messageCount,
    );
  } finally {
    await cleanupPhase5(snapshot, { manager });
  }
});

test("AC-30 / AC-35 UI desktop 1280px: seeded channel/DM list, unread badges, filters, thread send/read persistence, manager channel + DM creation and employee visibility", async ({
  page,
}) => {
  const manager = await managerClient();
  const snapshot = snapshotPhase5();
  try {
    const dir = await loadDirectory(manager);
    const tessaId = dir.staffId("tessa@kestrel.test");

    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/team");

    const messaging = page.locator('[data-testid="messaging"]');
    await expect(messaging).toBeVisible();
    const list = page.locator('[data-testid="conversation-list"]');
    await expect(list).toBeVisible();
    const rows = list.locator('[data-testid="conversation-item"]');
    await expect(rows).toHaveCount(2);

    // Filter chips exist with accessible names + aria-pressed selection.
    for (const [filter, label] of [
      ["all", "All"],
      ["unread", "Unread"],
      ["direct", "Direct"],
      ["channels", "Channels"],
    ] as const) {
      const chip = page.locator(`[data-testid="filter-chip"][data-filter="${filter}"]`);
      await expect(chip).toBeVisible();
      await expect(chip).toHaveAccessibleName(new RegExp(`^${label}$`, "i"));
      await expect(chip).toHaveAttribute("aria-pressed", filter === "all" ? "true" : "false");
    }

    // Seeded channel + DM rows with preview/time/unread and newest-activity order.
    const channelRow = rows.filter({ has: page.locator('[data-testid="conversation-name"]', { hasText: /^Team$/ }) });
    const dmRow = rows.filter({ has: page.locator('[data-testid="conversation-name"]', { hasText: /owen/i }) });
    await expect(channelRow).toHaveCount(1);
    await expect(dmRow).toHaveCount(1);
    await expect(channelRow.locator('[data-testid="conversation-preview"]')).toContainText(
      SEEDED_CHANNEL_MESSAGES[1],
    );
    await expect(channelRow.locator('[data-testid="conversation-time"]')).toHaveAttribute(
      "datetime",
      /.+/,
    );
    await expect(channelRow.locator('[data-testid="conversation-unread"]')).toHaveText(/^1$/);
    await expect(dmRow.locator('[data-testid="conversation-preview"]')).toContainText(
      SEEDED_DM_MESSAGES[1],
    );
    await expect(dmRow.locator('[data-testid="conversation-unread"]')).toHaveText(/^1$/);
    await expect(rows.first()).toHaveAttribute("data-conversation-kind", "direct");

    // Open DM thread: messages oldest-first with author/avatar/timestamp; unread resets.
    await dmRow.click();
    const thread = page.locator('[data-testid="thread"]');
    await expect(thread).toBeVisible();
    await expect(thread.locator('[data-testid="thread-title"]')).toContainText(/owen/i);
    const threadMessages = thread.locator('[data-testid="message"]');
    await expect(threadMessages).toHaveCount(2);
    await expect(threadMessages.nth(0).locator('[data-testid="message-body"]')).toHaveText(
      SEEDED_DM_MESSAGES[0],
    );
    await expect(threadMessages.nth(1).locator('[data-testid="message-body"]')).toHaveText(
      SEEDED_DM_MESSAGES[1],
    );
    await expect(threadMessages.nth(0).locator('[data-testid="message-author"]')).toContainText(
      /owen/i,
    );
    await expect(threadMessages.nth(1).locator('[data-testid="message-author"]')).toContainText(
      /maya/i,
    );
    await expect(threadMessages.nth(0).locator('[data-testid="message-avatar"]')).not.toBeEmpty();
    await expect(threadMessages.nth(0).locator('[data-testid="message-timestamp"]')).toHaveAttribute(
      "datetime",
      /.+/,
    );
    await expect(dmRow.locator('[data-testid="conversation-unread"]')).toHaveCount(0);

    // Read state persists after reload.
    await page.reload();
    await expect(rows).toHaveCount(2);
    const reloadedDmRow = rows.filter({
      has: page.locator('[data-testid="conversation-name"]', { hasText: /owen/i }),
    });
    await expect(reloadedDmRow.locator('[data-testid="conversation-unread"]')).toHaveCount(0);
    await reloadedDmRow.click();
    await expect(thread).toBeVisible();

    // Send message persists, updates thread + list preview.
    const composer = page.locator('[data-testid="message-input"]');
    await expect(composer).toBeVisible();
    await expect(page.getByLabel(/^message$/i)).toBeVisible();
    await composer.fill("Maya follow up from desktop");
    await page.locator('[data-testid="message-send"]').click();
    await expect(thread.locator('[data-testid="message-body"]').last()).toHaveText(
      "Maya follow up from desktop",
    );
    await expect(reloadedDmRow.locator('[data-testid="conversation-preview"]')).toContainText(
      "Maya follow up from desktop",
    );
    await page.reload();
    await expect(rows).toHaveCount(2);
    const previewAfterReload = rows.filter({
      has: page.locator('[data-testid="conversation-name"]', { hasText: /owen/i }),
    });
    await expect(previewAfterReload.locator('[data-testid="conversation-preview"]')).toContainText(
      "Maya follow up from desktop",
    );

    // Filter chips filter the list.
    await page.locator('[data-testid="filter-chip"][data-filter="direct"]').click();
    await expect(page.locator('[data-testid="filter-chip"][data-filter="direct"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(list.locator('[data-testid="conversation-item"]')).toHaveCount(1);
    await expect(
      list.locator('[data-testid="conversation-item"][data-conversation-kind="direct"]'),
    ).toHaveCount(1);
    await page.locator('[data-testid="filter-chip"][data-filter="channels"]').click();
    await expect(list.locator('[data-testid="conversation-item"]')).toHaveCount(1);
    await expect(
      list.locator('[data-testid="conversation-item"][data-conversation-kind="channel"]'),
    ).toHaveCount(1);
    await page.locator('[data-testid="filter-chip"][data-filter="all"]').click();
    await expect(list.locator('[data-testid="conversation-item"]')).toHaveCount(2);

    // Owen sends a new DM reply out-of-band; Unread filter shows both unread conversations.
    const owen = await employeeClient("owen@kestrel.test");
    const dmId = Number((await listConversations(manager, "direct"))[0].id);
    await sendConversationMessage(owen, dmId, "Owen unread ping");
    await page.reload();
    await expect(list.locator('[data-testid="conversation-item"]')).toHaveCount(2);
    await page.locator('[data-testid="filter-chip"][data-filter="unread"]').click();
    await expect(list.locator('[data-testid="conversation-item"]')).toHaveCount(2);

    // Manager channel creation: duplicate alert, then valid channel persists for all users.
    const newChannelButton = page.getByRole("button", { name: /^new channel$/i });
    await expect(newChannelButton).toBeVisible();
    await newChannelButton.click();
    const channelDialog = page.getByRole("dialog", { name: /^new channel$/i });
    await expect(channelDialog).toBeVisible();
    await expect(channelDialog.getByLabel(/^channel name$/i)).toBeVisible();
    await channelDialog.getByLabel(/^channel name$/i).fill("team");
    await channelDialog.getByRole("button", { name: /^create channel$/i }).click();
    await expect(channelDialog.getByRole("alert")).toBeVisible();
    await expect(channelDialog).toBeVisible();
    await channelDialog.getByLabel(/^channel name$/i).fill("Events Team");
    await channelDialog.getByRole("button", { name: /^create channel$/i }).click();
    await expect(channelDialog).toBeHidden();
    await page.locator('[data-testid="filter-chip"][data-filter="all"]').click();
    const eventsRow = list.locator('[data-testid="conversation-item"]').filter({
      has: page.locator('[data-testid="conversation-name"]', { hasText: /^Events Team$/ }),
    });
    await expect(eventsRow).toBeVisible();
    await eventsRow.click();
    await expect(thread.locator('[data-testid="thread-title"]')).toContainText(/events team/i);
    await composer.fill("Welcome to Events Team");
    await page.locator('[data-testid="message-send"]').click();
    await expect(thread.locator('[data-testid="message-body"]').last()).toHaveText(
      "Welcome to Events Team",
    );
    await page.reload();
    await expect(
      list.locator('[data-testid="conversation-item"]').filter({
        has: page.locator('[data-testid="conversation-name"]', { hasText: /^Events Team$/ }),
      }),
    ).toBeVisible();

    // Manager DM creation with Tessa: dialog create, opens thread, sends and persists.
    await page.getByRole("button", { name: /^new direct message$/i }).click();
    const dmDialog = page.getByRole("dialog", { name: /^new direct message$/i });
    await expect(dmDialog).toBeVisible();
    await dmDialog.getByLabel(/^teammate$/i).selectOption(String(tessaId));
    await dmDialog.getByRole("button", { name: /^start conversation$/i }).click();
    await expect(dmDialog).toBeHidden();
    await expect(thread.locator('[data-testid="thread-title"]')).toContainText(/tessa/i);
    await composer.fill("Hi Tessa, welcome to the team");
    await page.locator('[data-testid="message-send"]').click();
    await expect(thread.locator('[data-testid="message-body"]').last()).toHaveText(
      "Hi Tessa, welcome to the team",
    );
    await page.reload();
    const tessaRow = list.locator('[data-testid="conversation-item"]').filter({
      has: page.locator('[data-testid="conversation-name"]', { hasText: /tessa/i }),
    });
    await expect(tessaRow).toBeVisible();
    await expect(tessaRow.locator('[data-testid="conversation-preview"]')).toContainText(
      "Hi Tessa, welcome to the team",
    );
    await expectNoHorizontalOverflow(page, "desktop /team messaging manager");

    // Employee view: no manager channel creation; cannot see Maya-Tessa DM; sees company channels.
    await signOutViaUi(page);
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await page.goto("/team");
    await expect(page.locator('[data-testid="messaging"]')).toBeVisible();
    await expect(page.getByRole("button", { name: /^new channel$/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^new direct message$/i })).toBeVisible();
    const employeeRows = page.locator('[data-testid="conversation-list"] [data-testid="conversation-item"]');
    await expect(
      employeeRows.filter({
        has: page.locator('[data-testid="conversation-name"]', { hasText: /tessa/i }),
      }),
    ).toHaveCount(0);
    await expect(
      employeeRows.filter({
        has: page.locator('[data-testid="conversation-name"]', { hasText: /^Events Team$/ }),
      }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page, "desktop /team messaging employee");
  } finally {
    await cleanupPhase5(snapshot, { manager });
  }
});

test("AC-30 / AC-35 UI mobile 390px: employee channel/DM send, unread reset, filter chips, DM creation and manager channel creation fit handset", async ({
  page,
}) => {
  const manager = await managerClient();
  const snapshot = snapshotPhase5();
  try {
    const dir = await loadDirectory(manager);
    const tessaId = dir.staffId("tessa@kestrel.test");

    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await page.goto("/team");
    await expect(page.locator('[data-testid="messaging"]')).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile /team messaging employee");

    for (const filter of ["all", "unread", "direct", "channels"]) {
      const chip = page.locator(`[data-testid="filter-chip"][data-filter="${filter}"]`);
      await expect(chip).toBeVisible();
      const box = await chip.boundingBox();
      expect(box, `mobile filter chip ${filter} must render`).not.toBeNull();
      expect(box!.height, `mobile filter chip ${filter} touch target >= 40px`).toBeGreaterThanOrEqual(
        40,
      );
    }

    const list = page.locator('[data-testid="conversation-list"]');
    const channelRow = list.locator('[data-testid="conversation-item"]').filter({
      has: page.locator('[data-testid="conversation-name"]', { hasText: /^Team$/ }),
    });
    await expect(channelRow).toBeVisible();
    await expect(channelRow.locator('[data-testid="conversation-unread"]')).toHaveText(/^1$/);
    await channelRow.click();
    const thread = page.locator('[data-testid="thread"]');
    await expect(thread).toBeVisible();
    await expect(thread.locator('[data-testid="thread-title"]')).toContainText(/team/i);
    await expect(channelRow.locator('[data-testid="conversation-unread"]')).toHaveCount(0);

    const composer = page.locator('[data-testid="message-input"]');
    const send = page.locator('[data-testid="message-send"]');
    await expect(composer).toBeVisible();
    const sendBox = await send.boundingBox();
    expect(sendBox, "mobile Send button must render").not.toBeNull();
    expect(sendBox!.height, "mobile Send touch target >= 40px").toBeGreaterThanOrEqual(40);
    await composer.fill("Mobile channel hello");
    await send.click();
    await expect(thread.locator('[data-testid="message-body"]').last()).toHaveText(
      "Mobile channel hello",
    );
    await expect(channelRow.locator('[data-testid="conversation-preview"]')).toContainText(
      "Mobile channel hello",
    );
    await page.reload();
    await expect(
      list.locator('[data-testid="conversation-item"]').filter({
        has: page.locator('[data-testid="conversation-name"]', { hasText: /^Team$/ }),
      }).locator('[data-testid="conversation-preview"]'),
    ).toContainText("Mobile channel hello");

    // DM creation on mobile.
    await page.getByRole("button", { name: /^new direct message$/i }).click();
    const dmDialog = page.getByRole("dialog", { name: /^new direct message$/i });
    await expect(dmDialog).toBeVisible();
    const dialogBox = await dmDialog.boundingBox();
    expect(dialogBox).not.toBeNull();
    expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
    expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(391);
    await dmDialog.getByLabel(/^teammate$/i).selectOption(String(tessaId));
    await dmDialog.getByRole("button", { name: /^start conversation$/i }).click();
    await expect(dmDialog).toBeHidden();
    await expect(thread.locator('[data-testid="thread-title"]')).toContainText(/tessa/i);
    await composer.fill("Hi Tessa from mobile");
    await send.click();
    await expect(thread.locator('[data-testid="message-body"]').last()).toHaveText(
      "Hi Tessa from mobile",
    );
    await page.reload();
    const tessaRow = list.locator('[data-testid="conversation-item"]').filter({
      has: page.locator('[data-testid="conversation-name"]', { hasText: /tessa/i }),
    });
    await expect(tessaRow).toBeVisible();
    await expect(tessaRow.locator('[data-testid="conversation-preview"]')).toContainText(
      "Hi Tessa from mobile",
    );
    await expect(page.getByRole("button", { name: /^new channel$/i })).toHaveCount(0);
    await expectNoHorizontalOverflow(page, "mobile /team messaging employee after send");

    // Manager channel creation on mobile fits 390px.
    await page.context().clearCookies();
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/team");
    await page.getByRole("button", { name: /^new channel$/i }).click();
    const channelDialog = page.getByRole("dialog", { name: /^new channel$/i });
    await expect(channelDialog).toBeVisible();
    const channelBox = await channelDialog.boundingBox();
    expect(channelBox).not.toBeNull();
    expect(channelBox!.x).toBeGreaterThanOrEqual(0);
    expect(channelBox!.x + channelBox!.width).toBeLessThanOrEqual(391);
    await channelDialog.getByLabel(/^channel name$/i).fill("Handset Channel");
    await channelDialog.getByRole("button", { name: /^create channel$/i }).click();
    await expect(channelDialog).toBeHidden();
    await expect(
      page.locator('[data-testid="conversation-list"] [data-testid="conversation-item"]').filter({
        has: page.locator('[data-testid="conversation-name"]', { hasText: /^Handset Channel$/ }),
      }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile /team messaging manager");
  } finally {
    await cleanupPhase5(snapshot, { manager });
  }
});
