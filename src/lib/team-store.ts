import { getDb } from "./db";
import { ApiError } from "./errors";
import type { SqlStatement, SqlValue } from "./sql";
import {
  canonicalDmPair,
  countUnreadMessages,
  filterConversations,
  sortConversations,
  sortMessages,
  sortNewsPosts,
  type ConversationFilter,
} from "./team";

type Row = Record<string, unknown>;

export interface NewsPostRecord {
  id: number;
  title: string;
  body: string;
  authorId: number;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessageRecord {
  id: number;
  channelId: number | null;
  conversationId: number | null;
  authorId: number;
  authorName: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface LastMessageSummary {
  id: number;
  body: string;
  authorId: number;
  authorName: string;
  createdAt: string;
}

export interface ConversationSummary {
  id: number;
  kind: "channel" | "direct";
  name: string;
  otherUserId: number | null;
  otherUserName: string | null;
  lastMessage: LastMessageSummary | null;
  lastMessageAt: string;
  unreadCount: number;
}

export interface ChannelRecord {
  id: number;
  name: string;
  createdBy: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface DirectConversationHeader {
  id: number;
  kind: "direct";
  name: string;
  otherUserId: number;
  otherUserName: string;
}

export interface ActiveUserOption {
  id: number;
  name: string;
}

const NEWS_SELECT = `
  SELECT n.id, n.title, n.body, n.author_id, n.created_at, n.updated_at,
         p.preferred_name, p.first_name, p.last_name
  FROM news_posts n
  LEFT JOIN employee_profiles p ON p.user_id = n.author_id
`;

const MESSAGE_SELECT = `
  SELECT m.id, m.channel_id, m.conversation_id, m.author_id, m.body, m.created_at, m.updated_at,
         p.preferred_name, p.first_name, p.last_name, u.email
  FROM messages m
  LEFT JOIN employee_profiles p ON p.user_id = m.author_id
  LEFT JOIN users u ON u.id = m.author_id
`;

function displayNameRow(row: Row): string {
  const preferred = String(row.preferred_name ?? "").trim();
  if (preferred.length > 0) return preferred;
  const full = `${String(row.first_name ?? "").trim()} ${String(row.last_name ?? "").trim()}`.trim();
  if (full.length > 0) return full;
  const email = String(row.email ?? "").trim();
  return email.length > 0 ? email : "Team member";
}

function mapNewsPostRow(row: Row): NewsPostRecord {
  return {
    id: Number(row.id),
    title: String(row.title),
    body: String(row.body),
    authorId: Number(row.author_id),
    authorName: displayNameRow(row),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapMessageRow(row: Row): MessageRecord {
  return {
    id: Number(row.id),
    channelId:
      row.channel_id === null || row.channel_id === undefined ? null : Number(row.channel_id),
    conversationId:
      row.conversation_id === null || row.conversation_id === undefined
        ? null
        : Number(row.conversation_id),
    authorId: Number(row.author_id),
    authorName: displayNameRow(row),
    body: String(row.body),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

async function getNewsPostById(id: number): Promise<NewsPostRecord | null> {
  const db = await getDb();
  const row = await db
    .prepare(`${NEWS_SELECT} WHERE n.id = ?`)
    .bind(id)
    .first<Row>();
  return row ? mapNewsPostRow(row) : null;
}

export async function listNewsPosts(): Promise<NewsPostRecord[]> {
  const db = await getDb();
  const rows = await db.prepare(`${NEWS_SELECT}`).all<Row>();
  return sortNewsPosts(rows.map(mapNewsPostRow));
}

export async function createNewsPost(input: {
  title: string;
  body: string;
  authorId: number;
}): Promise<NewsPostRecord> {
  const db = await getDb();
  const now = new Date().toISOString();
  const result = await db
    .prepare(
      `INSERT INTO news_posts (title, body, author_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(input.title, input.body, input.authorId, now, now)
    .run();
  return (await getNewsPostById(Number(result.lastInsertRowid)))!;
}

export async function updateNewsPost(
  id: number,
  fields: { title?: string; body?: string },
): Promise<NewsPostRecord> {
  const existing = await getNewsPostById(id);
  if (!existing) throw new ApiError(404, "News post not found");
  const title = fields.title ?? existing.title;
  const body = fields.body ?? existing.body;
  const now = new Date().toISOString();
  const db = await getDb();
  await db
    .prepare("UPDATE news_posts SET title = ?, body = ?, updated_at = ? WHERE id = ?")
    .bind(title, body, now, id)
    .run();
  return (await getNewsPostById(id))!;
}

export async function deleteNewsPost(id: number): Promise<void> {
  const db = await getDb();
  const existing = await db
    .prepare("SELECT id FROM news_posts WHERE id = ?")
    .bind(id)
    .first<Row>();
  if (!existing) throw new ApiError(404, "News post not found");
  await db.prepare("DELETE FROM news_posts WHERE id = ?").bind(id).run();
}

function mapChannelRow(row: Row): ChannelRecord {
  return {
    id: Number(row.id),
    name: String(row.name),
    createdBy:
      row.created_by === null || row.created_by === undefined ? null : Number(row.created_by),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

async function getChannelById(id: number): Promise<ChannelRecord | null> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT id, name, created_by, created_at, updated_at FROM channels WHERE id = ?")
    .bind(id)
    .first<Row>();
  return row ? mapChannelRow(row) : null;
}

export async function createChannel(name: string, createdBy: number): Promise<ChannelRecord> {
  const db = await getDb();
  const duplicate = await db
    .prepare("SELECT id FROM channels WHERE name = ? COLLATE NOCASE")
    .bind(name)
    .first<Row>();
  if (duplicate) throw new ApiError(409, "A channel with that name already exists");
  const now = new Date().toISOString();
  const result = await db
    .prepare(
      "INSERT INTO channels (name, created_by, created_at, updated_at) VALUES (?, ?, ?, ?)",
    )
    .bind(name, createdBy, now, now)
    .run();
  return (await getChannelById(Number(result.lastInsertRowid)))!;
}

async function getMessageById(id: number): Promise<MessageRecord | null> {
  const db = await getDb();
  const row = await db
    .prepare(`${MESSAGE_SELECT} WHERE m.id = ?`)
    .bind(id)
    .first<Row>();
  return row ? mapMessageRow(row) : null;
}

async function getScopeMessages(scope: {
  channelId?: number;
  conversationId?: number;
}): Promise<MessageRecord[]> {
  const db = await getDb();
  let rows: Row[];
  if (scope.channelId !== undefined) {
    rows = await db
      .prepare(
        `${MESSAGE_SELECT} WHERE m.channel_id = ? ORDER BY m.created_at ASC, m.id ASC`,
      )
      .bind(scope.channelId)
      .all<Row>();
  } else if (scope.conversationId !== undefined) {
    rows = await db
      .prepare(
        `${MESSAGE_SELECT} WHERE m.conversation_id = ? ORDER BY m.created_at ASC, m.id ASC`,
      )
      .bind(scope.conversationId)
      .all<Row>();
  } else {
    rows = [];
  }
  return sortMessages(rows.map(mapMessageRow));
}

async function getLastReadMessageId(
  userId: number,
  scope: { channelId?: number; conversationId?: number },
): Promise<number | null> {
  const db = await getDb();
  let row: Row | null = null;
  if (scope.channelId !== undefined) {
    row = await db
      .prepare("SELECT last_read_message_id FROM read_markers WHERE user_id = ? AND channel_id = ?")
      .bind(userId, scope.channelId)
      .first<Row>();
  } else if (scope.conversationId !== undefined) {
    row = await db
      .prepare(
        "SELECT last_read_message_id FROM read_markers WHERE user_id = ? AND conversation_id = ?",
      )
      .bind(userId, scope.conversationId)
      .first<Row>();
  }
  if (!row || row.last_read_message_id === null || row.last_read_message_id === undefined) {
    return null;
  }
  return Number(row.last_read_message_id);
}

function toLastMessage(messages: MessageRecord[]): LastMessageSummary | null {
  if (messages.length === 0) return null;
  const message = messages[messages.length - 1];
  return {
    id: message.id,
    body: message.body,
    authorId: message.authorId,
    authorName: message.authorName,
    createdAt: message.createdAt,
  };
}

function unreadWithMarker(userId: number, messages: MessageRecord[], lastReadMessageId: number | null): number {
  return countUnreadMessages(
    messages.map((message) => ({ id: message.id, authorId: message.authorId })),
    { userId, lastReadMessageId },
  );
}

async function getChannelSummary(userId: number, channel: ChannelRecord): Promise<ConversationSummary> {
  const messages = await getScopeMessages({ channelId: channel.id });
  const lastMessage = toLastMessage(messages);
  const marker = await getLastReadMessageId(userId, { channelId: channel.id });
  return {
    id: channel.id,
    kind: "channel",
    name: channel.name,
    otherUserId: null,
    otherUserName: null,
    lastMessage,
    lastMessageAt: lastMessage?.createdAt ?? channel.createdAt,
    unreadCount: unreadWithMarker(userId, messages, marker),
  };
}

async function getDirectIdentity(
  callerId: number,
  conversation: Row,
): Promise<{ otherUserId: number; otherUserName: string; name: string }> {
  const db = await getDb();
  const conversationId = Number(conversation.id);
  let otherRow = await db
    .prepare(
      `SELECT u.id, u.email, u.role, u.active, p.preferred_name, p.first_name, p.last_name
       FROM conversation_participants cp
       JOIN users u ON u.id = cp.user_id
       LEFT JOIN employee_profiles p ON p.user_id = u.id
       WHERE cp.conversation_id = ? AND cp.user_id != ?
       LIMIT 1`,
    )
    .bind(conversationId, callerId)
    .first<Row>();
  if (!otherRow) {
    const low = Number(conversation.user_low_id);
    const high = Number(conversation.user_high_id);
    const otherId = low === callerId ? high : low;
    otherRow = await db
      .prepare(
        `SELECT u.id, u.email, u.role, u.active, p.preferred_name, p.first_name, p.last_name
         FROM users u LEFT JOIN employee_profiles p ON p.user_id = u.id WHERE u.id = ?`,
      )
      .bind(otherId)
      .first<Row>();
  }
  if (!otherRow) throw new ApiError(404, "Conversation not found");
  const otherUserId = Number(otherRow.id);
  const otherUserName = displayNameRow(otherRow);
  return { otherUserId, otherUserName, name: otherUserName };
}

async function getDirectSummary(userId: number, conversation: Row): Promise<ConversationSummary> {
  const conversationId = Number(conversation.id);
  const identity = await getDirectIdentity(userId, conversation);
  const messages = await getScopeMessages({ conversationId });
  const lastMessage = toLastMessage(messages);
  const marker = await getLastReadMessageId(userId, { conversationId });
  return {
    id: conversationId,
    kind: "direct",
    name: identity.name,
    otherUserId: identity.otherUserId,
    otherUserName: identity.otherUserName,
    lastMessage,
    lastMessageAt: lastMessage?.createdAt ?? String(conversation.created_at),
    unreadCount: unreadWithMarker(userId, messages, marker),
  };
}

export async function listConversationsForUser(
  userId: number,
  filter: ConversationFilter = "all",
): Promise<ConversationSummary[]> {
  const db = await getDb();
  const channelRows = await db
    .prepare("SELECT id, name, created_by, created_at, updated_at FROM channels ORDER BY id ASC")
    .all<Row>();
  const summaries: ConversationSummary[] = [];
  for (const row of channelRows) {
    summaries.push(await getChannelSummary(userId, mapChannelRow(row)));
  }

  const conversationRows = await db
    .prepare(
      `SELECT c.id, c.type, c.user_low_id, c.user_high_id, c.created_at, c.updated_at
       FROM conversations c
       JOIN conversation_participants p ON p.conversation_id = c.id
       WHERE p.user_id = ?
       ORDER BY c.id ASC`,
    )
    .bind(userId)
    .all<Row>();
  for (const row of conversationRows) {
    summaries.push(await getDirectSummary(userId, row));
  }

  const sorted = sortConversations(summaries);
  return filterConversations(sorted, filter);
}

export async function getConversationHistoryForUser(
  userId: number,
  conversationId: number,
): Promise<{ conversation: DirectConversationHeader; messages: MessageRecord[] }> {
  const db = await getDb();
  const conversation = await db
    .prepare(
      "SELECT id, type, user_low_id, user_high_id, created_at, updated_at FROM conversations WHERE id = ?",
    )
    .bind(conversationId)
    .first<Row>();
  if (!conversation) throw new ApiError(404, "Conversation not found");
  const participant = await db
    .prepare(
      "SELECT conversation_id FROM conversation_participants WHERE conversation_id = ? AND user_id = ?",
    )
    .bind(conversationId, userId)
    .first<Row>();
  if (!participant) {
    throw new ApiError(403, "You are not a participant in this conversation");
  }
  const identity = await getDirectIdentity(userId, conversation);
  const messages = await getScopeMessages({ conversationId });
  return {
    conversation: {
      id: conversationId,
      kind: "direct",
      name: identity.name,
      otherUserId: identity.otherUserId,
      otherUserName: identity.otherUserName,
    },
    messages,
  };
}

export async function createOrReuseDirectConversation(
  callerId: number,
  targetUserId: number,
): Promise<{ conversation: ConversationSummary; created: boolean }> {
  const db = await getDb();
  if (targetUserId === callerId) {
    throw new ApiError(400, "You cannot start a direct message with yourself");
  }
  const target = await db
    .prepare("SELECT id, active FROM users WHERE id = ?")
    .bind(targetUserId)
    .first<Row>();
  if (!target) throw new ApiError(400, "Target user does not exist");
  if (Number(target.active) !== 1) throw new ApiError(400, "Target user is inactive");

  const pair = canonicalDmPair(callerId, targetUserId);
  const existing = await db
    .prepare(
      "SELECT id, type, user_low_id, user_high_id, created_at, updated_at FROM conversations WHERE user_low_id = ? AND user_high_id = ?",
    )
    .bind(pair.lowUserId, pair.highUserId)
    .first<Row>();
  if (existing) {
    return { conversation: await getDirectSummary(callerId, existing), created: false };
  }

  const now = new Date().toISOString();
  await db.batch([
    db
      .prepare(
        `INSERT INTO conversations (type, user_low_id, user_high_id, created_at, updated_at)
         VALUES ('direct', ?, ?, ?, ?)`,
      )
      .bind(pair.lowUserId, pair.highUserId, now, now),
    db
      .prepare(
        `INSERT INTO conversation_participants (conversation_id, user_id)
         SELECT id, ? FROM conversations WHERE user_low_id = ? AND user_high_id = ?`,
      )
      .bind(pair.lowUserId, pair.lowUserId, pair.highUserId),
    db
      .prepare(
        `INSERT INTO conversation_participants (conversation_id, user_id)
         SELECT id, ? FROM conversations WHERE user_low_id = ? AND user_high_id = ?`,
      )
      .bind(pair.highUserId, pair.lowUserId, pair.highUserId),
  ]);
  const created = (await db
    .prepare(
      "SELECT id, type, user_low_id, user_high_id, created_at, updated_at FROM conversations WHERE user_low_id = ? AND user_high_id = ?",
    )
    .bind(pair.lowUserId, pair.highUserId)
    .first<Row>())!;
  return { conversation: await getDirectSummary(callerId, created), created: true };
}

export async function getChannelHistory(channelId: number): Promise<{
  channel: { id: number; name: string };
  messages: MessageRecord[];
}> {
  const channel = await getChannelById(channelId);
  if (!channel) throw new ApiError(404, "Channel not found");
  return {
    channel: { id: channel.id, name: channel.name },
    messages: await getScopeMessages({ channelId }),
  };
}

function readMarkerStatement(
  db: Awaited<ReturnType<typeof getDb>>,
  userId: number,
  scope: { channelId?: number; conversationId?: number },
  existingId: number | null,
  lastReadMessageId: SqlValue,
  now: string,
): SqlStatement {
  if (existingId !== null) {
    return db
      .prepare(
        "UPDATE read_markers SET last_read_message_id = ?, last_read_at = ?, updated_at = ? WHERE id = ?",
      )
      .bind(lastReadMessageId, now, now, existingId);
  }
  return db
    .prepare(
      `INSERT INTO read_markers (user_id, channel_id, conversation_id, last_read_message_id, last_read_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(userId, scope.channelId ?? null, scope.conversationId ?? null, lastReadMessageId, now, now);
}

async function existingReadMarkerId(
  userId: number,
  scope: { channelId?: number; conversationId?: number },
): Promise<number | null> {
  const db = await getDb();
  let row: Row | null = null;
  if (scope.channelId !== undefined) {
    row = await db
      .prepare("SELECT id FROM read_markers WHERE user_id = ? AND channel_id = ?")
      .bind(userId, scope.channelId)
      .first<Row>();
  } else if (scope.conversationId !== undefined) {
    row = await db
      .prepare("SELECT id FROM read_markers WHERE user_id = ? AND conversation_id = ?")
      .bind(userId, scope.conversationId)
      .first<Row>();
  }
  return row ? Number(row.id) : null;
}

export async function sendChannelMessage(
  channelId: number,
  authorId: number,
  body: string,
): Promise<MessageRecord> {
  const db = await getDb();
  if (!(await getChannelById(channelId))) throw new ApiError(404, "Channel not found");
  const now = new Date().toISOString();
  const existingMarker = await existingReadMarkerId(authorId, { channelId });
  const messageIdExpr =
    "(SELECT id FROM messages WHERE channel_id = ? AND author_id = ? AND body = ? AND created_at = ? ORDER BY id DESC LIMIT 1)";
  const markerParams: SqlValue[] = [channelId, authorId, body, now];
  let markerStatement: SqlStatement;
  if (existingMarker !== null) {
    markerStatement = db
      .prepare(
        `UPDATE read_markers SET last_read_message_id = ${messageIdExpr}, last_read_at = ?, updated_at = ? WHERE id = ?`,
      )
      .bind(...markerParams, now, now, existingMarker);
  } else {
    markerStatement = db
      .prepare(
        `INSERT INTO read_markers (user_id, channel_id, conversation_id, last_read_message_id, last_read_at, updated_at)
         VALUES (?, ?, NULL, ${messageIdExpr}, ?, ?)`,
      )
      .bind(authorId, channelId, ...markerParams, now, now);
  }
  await db.batch([
    db
      .prepare(
        `INSERT INTO messages (channel_id, conversation_id, author_id, body, created_at, updated_at)
         VALUES (?, NULL, ?, ?, ?, ?)`,
      )
      .bind(channelId, authorId, body, now, now),
    db.prepare("UPDATE channels SET updated_at = ? WHERE id = ?").bind(now, channelId),
    markerStatement,
  ]);
  const created = await db
    .prepare(
      "SELECT id FROM messages WHERE channel_id = ? AND author_id = ? AND body = ? AND created_at = ? ORDER BY id DESC LIMIT 1",
    )
    .bind(channelId, authorId, body, now)
    .first<Row>();
  return (await getMessageById(Number(created!.id)))!;
}

async function maxMessageId(scope: {
  channelId?: number;
  conversationId?: number;
}): Promise<number | null> {
  const db = await getDb();
  let row: Row | null = null;
  if (scope.channelId !== undefined) {
    row = await db
      .prepare("SELECT MAX(id) AS max_id FROM messages WHERE channel_id = ?")
      .bind(scope.channelId)
      .first<Row>();
  } else if (scope.conversationId !== undefined) {
    row = await db
      .prepare("SELECT MAX(id) AS max_id FROM messages WHERE conversation_id = ?")
      .bind(scope.conversationId)
      .first<Row>();
  }
  if (!row || row.max_id === null || row.max_id === undefined) return null;
  return Number(row.max_id);
}

export async function markChannelRead(
  userId: number,
  channelId: number,
): Promise<{ read: true; channelId: number; lastReadMessageId: number | null; lastReadAt: string }> {
  const db = await getDb();
  if (!(await getChannelById(channelId))) throw new ApiError(404, "Channel not found");
  const now = new Date().toISOString();
  const lastReadMessageId = await maxMessageId({ channelId });
  const existingMarker = await existingReadMarkerId(userId, { channelId });
  await db.batch([
    readMarkerStatement(db, userId, { channelId }, existingMarker, lastReadMessageId, now),
  ]);
  return {
    read: true,
    channelId,
    lastReadMessageId: await maxMessageId({ channelId }),
    lastReadAt: now,
  };
}

export async function sendConversationMessage(
  conversationId: number,
  authorId: number,
  body: string,
): Promise<MessageRecord> {
  const db = await getDb();
  const conversation = await db
    .prepare("SELECT id FROM conversations WHERE id = ?")
    .bind(conversationId)
    .first<Row>();
  if (!conversation) throw new ApiError(404, "Conversation not found");
  const participant = await db
    .prepare(
      "SELECT conversation_id FROM conversation_participants WHERE conversation_id = ? AND user_id = ?",
    )
    .bind(conversationId, authorId)
    .first<Row>();
  if (!participant) {
    throw new ApiError(403, "You are not a participant in this conversation");
  }
  const otherParticipants = await db
    .prepare(
      `SELECT u.active FROM conversation_participants cp
       JOIN users u ON u.id = cp.user_id
       WHERE cp.conversation_id = ? AND cp.user_id != ?`,
    )
    .bind(conversationId, authorId)
    .all<Row>();
  if (otherParticipants.some((row) => Number(row.active) !== 1)) {
    throw new ApiError(400, "The other participant is inactive");
  }
  const now = new Date().toISOString();
  const existingMarker = await existingReadMarkerId(authorId, { conversationId });
  const messageIdExpr =
    "(SELECT id FROM messages WHERE conversation_id = ? AND author_id = ? AND body = ? AND created_at = ? ORDER BY id DESC LIMIT 1)";
  const markerParams: SqlValue[] = [conversationId, authorId, body, now];
  let markerStatement: SqlStatement;
  if (existingMarker !== null) {
    markerStatement = db
      .prepare(
        `UPDATE read_markers SET last_read_message_id = ${messageIdExpr}, last_read_at = ?, updated_at = ? WHERE id = ?`,
      )
      .bind(...markerParams, now, now, existingMarker);
  } else {
    markerStatement = db
      .prepare(
        `INSERT INTO read_markers (user_id, channel_id, conversation_id, last_read_message_id, last_read_at, updated_at)
         VALUES (?, NULL, ?, ${messageIdExpr}, ?, ?)`,
      )
      .bind(authorId, conversationId, ...markerParams, now, now);
  }
  await db.batch([
    db
      .prepare(
        `INSERT INTO messages (channel_id, conversation_id, author_id, body, created_at, updated_at)
         VALUES (NULL, ?, ?, ?, ?, ?)`,
      )
      .bind(conversationId, authorId, body, now, now),
    db.prepare("UPDATE conversations SET updated_at = ? WHERE id = ?").bind(now, conversationId),
    markerStatement,
  ]);
  const created = await db
    .prepare(
      "SELECT id FROM messages WHERE conversation_id = ? AND author_id = ? AND body = ? AND created_at = ? ORDER BY id DESC LIMIT 1",
    )
    .bind(conversationId, authorId, body, now)
    .first<Row>();
  return (await getMessageById(Number(created!.id)))!;
}

export async function markConversationRead(
  userId: number,
  conversationId: number,
): Promise<{
  read: true;
  conversationId: number;
  lastReadMessageId: number | null;
  lastReadAt: string;
}> {
  const db = await getDb();
  const conversation = await db
    .prepare("SELECT id FROM conversations WHERE id = ?")
    .bind(conversationId)
    .first<Row>();
  if (!conversation) throw new ApiError(404, "Conversation not found");
  const participant = await db
    .prepare(
      "SELECT conversation_id FROM conversation_participants WHERE conversation_id = ? AND user_id = ?",
    )
    .bind(conversationId, userId)
    .first<Row>();
  if (!participant) {
    throw new ApiError(403, "You are not a participant in this conversation");
  }
  const now = new Date().toISOString();
  const lastReadMessageId = await maxMessageId({ conversationId });
  const existingMarker = await existingReadMarkerId(userId, { conversationId });
  await db.batch([
    readMarkerStatement(db, userId, { conversationId }, existingMarker, lastReadMessageId, now),
  ]);
  return {
    read: true,
    conversationId,
    lastReadMessageId: await maxMessageId({ conversationId }),
    lastReadAt: now,
  };
}

export async function listActiveUsers(excludeUserId: number): Promise<ActiveUserOption[]> {
  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT u.id, p.preferred_name, p.first_name, p.last_name, u.email
       FROM users u
       LEFT JOIN employee_profiles p ON p.user_id = u.id
       WHERE u.active = 1 AND u.id != ?
       ORDER BY COALESCE(NULLIF(trim(p.preferred_name), ''), trim(p.first_name || ' ' || p.last_name), u.email) COLLATE NOCASE ASC, u.id ASC`,
    )
    .bind(excludeUserId)
    .all<Row>();
  return rows.map((row) => {
    const full = `${String(row.first_name ?? "").trim()} ${String(row.last_name ?? "").trim()}`.trim();
    return { id: Number(row.id), name: full || displayNameRow(row) };
  });
}
