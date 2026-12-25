import type { SQLOutputValue } from "node:sqlite";
import { getDb, withTransaction } from "./db";
import { ApiError } from "./errors";
import {
  canonicalDmPair,
  countUnreadMessages,
  filterConversations,
  sortConversations,
  sortMessages,
  sortNewsPosts,
  type ConversationFilter,
} from "./team";

type Row = Record<string, SQLOutputValue>;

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

function getNewsPostById(id: number): NewsPostRecord | null {
  const row = getDb().prepare(`${NEWS_SELECT} WHERE n.id = ?`).get(id) as Row | undefined;
  return row ? mapNewsPostRow(row) : null;
}

export function listNewsPosts(): NewsPostRecord[] {
  const rows = getDb().prepare(`${NEWS_SELECT}`).all() as Row[];
  return sortNewsPosts(rows.map(mapNewsPostRow));
}

export function createNewsPost(input: {
  title: string;
  body: string;
  authorId: number;
}): NewsPostRecord {
  const db = getDb();
  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO news_posts (title, body, author_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(input.title, input.body, input.authorId, now, now);
  return getNewsPostById(Number(result.lastInsertRowid))!;
}

export function updateNewsPost(
  id: number,
  fields: { title?: string; body?: string },
): NewsPostRecord {
  const existing = getNewsPostById(id);
  if (!existing) throw new ApiError(404, "News post not found");
  const title = fields.title ?? existing.title;
  const body = fields.body ?? existing.body;
  const now = new Date().toISOString();
  getDb()
    .prepare("UPDATE news_posts SET title = ?, body = ?, updated_at = ? WHERE id = ?")
    .run(title, body, now, id);
  return getNewsPostById(id)!;
}

export function deleteNewsPost(id: number): void {
  const existing = getDb().prepare("SELECT id FROM news_posts WHERE id = ?").get(id) as
    | Row
    | undefined;
  if (!existing) throw new ApiError(404, "News post not found");
  getDb().prepare("DELETE FROM news_posts WHERE id = ?").run(id);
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

function getChannelById(id: number): ChannelRecord | null {
  const row = getDb()
    .prepare("SELECT id, name, created_by, created_at, updated_at FROM channels WHERE id = ?")
    .get(id) as Row | undefined;
  return row ? mapChannelRow(row) : null;
}

export function createChannel(name: string, createdBy: number): ChannelRecord {
  const db = getDb();
  const duplicate = db
    .prepare("SELECT id FROM channels WHERE name = ? COLLATE NOCASE")
    .get(name) as Row | undefined;
  if (duplicate) throw new ApiError(409, "A channel with that name already exists");
  const now = new Date().toISOString();
  const result = db
    .prepare(
      "INSERT INTO channels (name, created_by, created_at, updated_at) VALUES (?, ?, ?, ?)",
    )
    .run(name, createdBy, now, now);
  return getChannelById(Number(result.lastInsertRowid))!;
}

function getMessageById(id: number): MessageRecord | null {
  const row = getDb().prepare(`${MESSAGE_SELECT} WHERE m.id = ?`).get(id) as Row | undefined;
  return row ? mapMessageRow(row) : null;
}

function getScopeMessages(scope: {
  channelId?: number;
  conversationId?: number;
}): MessageRecord[] {
  const db = getDb();
  let rows: Row[];
  if (scope.channelId !== undefined) {
    rows = db
      .prepare(
        `${MESSAGE_SELECT} WHERE m.channel_id = ? ORDER BY m.created_at ASC, m.id ASC`,
      )
      .all(scope.channelId) as Row[];
  } else if (scope.conversationId !== undefined) {
    rows = db
      .prepare(
        `${MESSAGE_SELECT} WHERE m.conversation_id = ? ORDER BY m.created_at ASC, m.id ASC`,
      )
      .all(scope.conversationId) as Row[];
  } else {
    rows = [];
  }
  return sortMessages(rows.map(mapMessageRow));
}

function getLastReadMessageId(
  userId: number,
  scope: { channelId?: number; conversationId?: number },
): number | null {
  const db = getDb();
  let row: Row | undefined;
  if (scope.channelId !== undefined) {
    row = db
      .prepare("SELECT last_read_message_id FROM read_markers WHERE user_id = ? AND channel_id = ?")
      .get(userId, scope.channelId) as Row | undefined;
  } else if (scope.conversationId !== undefined) {
    row = db
      .prepare(
        "SELECT last_read_message_id FROM read_markers WHERE user_id = ? AND conversation_id = ?",
      )
      .get(userId, scope.conversationId) as Row | undefined;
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

function getChannelSummary(userId: number, channel: ChannelRecord): ConversationSummary {
  const messages = getScopeMessages({ channelId: channel.id });
  const lastMessage = toLastMessage(messages);
  const marker = getLastReadMessageId(userId, { channelId: channel.id });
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

function getDirectIdentity(
  callerId: number,
  conversation: Row,
): { otherUserId: number; otherUserName: string; name: string } {
  const db = getDb();
  const conversationId = Number(conversation.id);
  let otherRow = db
    .prepare(
      `SELECT u.id, u.email, u.role, u.active, p.preferred_name, p.first_name, p.last_name
       FROM conversation_participants cp
       JOIN users u ON u.id = cp.user_id
       LEFT JOIN employee_profiles p ON p.user_id = u.id
       WHERE cp.conversation_id = ? AND cp.user_id != ?
       LIMIT 1`,
    )
    .get(conversationId, callerId) as Row | undefined;
  if (!otherRow) {
    const low = Number(conversation.user_low_id);
    const high = Number(conversation.user_high_id);
    const otherId = low === callerId ? high : low;
    otherRow = db
      .prepare(
        `SELECT u.id, u.email, u.role, u.active, p.preferred_name, p.first_name, p.last_name
         FROM users u LEFT JOIN employee_profiles p ON p.user_id = u.id WHERE u.id = ?`,
      )
      .get(otherId) as Row | undefined;
  }
  if (!otherRow) throw new ApiError(404, "Conversation not found");
  const otherUserId = Number(otherRow.id);
  const otherUserName = displayNameRow(otherRow);
  return { otherUserId, otherUserName, name: otherUserName };
}

function getDirectSummary(userId: number, conversation: Row): ConversationSummary {
  const conversationId = Number(conversation.id);
  const identity = getDirectIdentity(userId, conversation);
  const messages = getScopeMessages({ conversationId });
  const lastMessage = toLastMessage(messages);
  const marker = getLastReadMessageId(userId, { conversationId });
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

export function listConversationsForUser(
  userId: number,
  filter: ConversationFilter = "all",
): ConversationSummary[] {
  const db = getDb();
  const channelRows = db
    .prepare("SELECT id, name, created_by, created_at, updated_at FROM channels ORDER BY id ASC")
    .all() as Row[];
  const summaries: ConversationSummary[] = channelRows.map((row) =>
    getChannelSummary(userId, mapChannelRow(row)),
  );

  const conversationRows = db
    .prepare(
      `SELECT c.id, c.type, c.user_low_id, c.user_high_id, c.created_at, c.updated_at
       FROM conversations c
       JOIN conversation_participants p ON p.conversation_id = c.id
       WHERE p.user_id = ?
       ORDER BY c.id ASC`,
    )
    .all(userId) as Row[];
  for (const row of conversationRows) {
    summaries.push(getDirectSummary(userId, row));
  }

  const sorted = sortConversations(summaries);
  return filterConversations(sorted, filter);
}

export function getConversationHistoryForUser(
  userId: number,
  conversationId: number,
): { conversation: DirectConversationHeader; messages: MessageRecord[] } {
  const db = getDb();
  const conversation = db
    .prepare(
      "SELECT id, type, user_low_id, user_high_id, created_at, updated_at FROM conversations WHERE id = ?",
    )
    .get(conversationId) as Row | undefined;
  if (!conversation) throw new ApiError(404, "Conversation not found");
  const participant = db
    .prepare(
      "SELECT conversation_id FROM conversation_participants WHERE conversation_id = ? AND user_id = ?",
    )
    .get(conversationId, userId) as Row | undefined;
  if (!participant) {
    throw new ApiError(403, "You are not a participant in this conversation");
  }
  const identity = getDirectIdentity(userId, conversation);
  const messages = getScopeMessages({ conversationId });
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

export function createOrReuseDirectConversation(
  callerId: number,
  targetUserId: number,
): { conversation: ConversationSummary; created: boolean } {
  const db = getDb();
  if (targetUserId === callerId) {
    throw new ApiError(400, "You cannot start a direct message with yourself");
  }
  const target = db
    .prepare("SELECT id, active FROM users WHERE id = ?")
    .get(targetUserId) as Row | undefined;
  if (!target) throw new ApiError(400, "Target user does not exist");
  if (Number(target.active) !== 1) throw new ApiError(400, "Target user is inactive");

  const pair = canonicalDmPair(callerId, targetUserId);
  const existing = db
    .prepare("SELECT id, type, user_low_id, user_high_id, created_at, updated_at FROM conversations WHERE user_low_id = ? AND user_high_id = ?")
    .get(pair.lowUserId, pair.highUserId) as Row | undefined;
  if (existing) {
    return { conversation: getDirectSummary(callerId, existing), created: false };
  }

  const now = new Date().toISOString();
  const conversationId = withTransaction(db, () => {
    const result = db
      .prepare(
        `INSERT INTO conversations (type, user_low_id, user_high_id, created_at, updated_at)
         VALUES ('direct', ?, ?, ?, ?)`,
      )
      .run(pair.lowUserId, pair.highUserId, now, now);
    const id = Number(result.lastInsertRowid);
    const insertParticipant = db.prepare(
      "INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)",
    );
    insertParticipant.run(id, pair.lowUserId);
    insertParticipant.run(id, pair.highUserId);
    return id;
  });
  const created = db
    .prepare("SELECT id, type, user_low_id, user_high_id, created_at, updated_at FROM conversations WHERE id = ?")
    .get(conversationId) as Row;
  return { conversation: getDirectSummary(callerId, created), created: true };
}

export function getChannelHistory(channelId: number): {
  channel: { id: number; name: string };
  messages: MessageRecord[];
} {
  const channel = getChannelById(channelId);
  if (!channel) throw new ApiError(404, "Channel not found");
  return {
    channel: { id: channel.id, name: channel.name },
    messages: getScopeMessages({ channelId }),
  };
}

export function sendChannelMessage(
  channelId: number,
  authorId: number,
  body: string,
): MessageRecord {
  const db = getDb();
  if (!getChannelById(channelId)) throw new ApiError(404, "Channel not found");
  const now = new Date().toISOString();
  const messageId = withTransaction(db, () => {
    const result = db
      .prepare(
        `INSERT INTO messages (channel_id, conversation_id, author_id, body, created_at, updated_at)
         VALUES (?, NULL, ?, ?, ?, ?)`,
      )
      .run(channelId, authorId, body, now, now);
    const id = Number(result.lastInsertRowid);
    db.prepare("UPDATE channels SET updated_at = ? WHERE id = ?").run(now, channelId);
    upsertReadMarker(authorId, { channelId }, id, now);
    return id;
  });
  return getMessageById(messageId)!;
}

function upsertReadMarker(
  userId: number,
  scope: { channelId?: number; conversationId?: number },
  lastReadMessageId: number | null,
  now: string,
): void {
  const db = getDb();
  let existing: Row | undefined;
  if (scope.channelId !== undefined) {
    existing = db
      .prepare("SELECT id FROM read_markers WHERE user_id = ? AND channel_id = ?")
      .get(userId, scope.channelId) as Row | undefined;
  } else if (scope.conversationId !== undefined) {
    existing = db
      .prepare("SELECT id FROM read_markers WHERE user_id = ? AND conversation_id = ?")
      .get(userId, scope.conversationId) as Row | undefined;
  }
  if (existing) {
    db.prepare(
      "UPDATE read_markers SET last_read_message_id = ?, last_read_at = ?, updated_at = ? WHERE id = ?",
    ).run(lastReadMessageId, now, now, Number(existing.id));
    return;
  }
  db.prepare(
    `INSERT INTO read_markers (user_id, channel_id, conversation_id, last_read_message_id, last_read_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    userId,
    scope.channelId ?? null,
    scope.conversationId ?? null,
    lastReadMessageId,
    now,
    now,
  );
}

function maxMessageId(scope: { channelId?: number; conversationId?: number }): number | null {
  const db = getDb();
  let row: Row | undefined;
  if (scope.channelId !== undefined) {
    row = db
      .prepare("SELECT MAX(id) AS max_id FROM messages WHERE channel_id = ?")
      .get(scope.channelId) as Row | undefined;
  } else if (scope.conversationId !== undefined) {
    row = db
      .prepare("SELECT MAX(id) AS max_id FROM messages WHERE conversation_id = ?")
      .get(scope.conversationId) as Row | undefined;
  }
  if (!row || row.max_id === null || row.max_id === undefined) return null;
  return Number(row.max_id);
}

export function markChannelRead(
  userId: number,
  channelId: number,
): { read: true; channelId: number; lastReadMessageId: number | null; lastReadAt: string } {
  const db = getDb();
  if (!getChannelById(channelId)) throw new ApiError(404, "Channel not found");
  const now = new Date().toISOString();
  withTransaction(db, () => {
    upsertReadMarker(userId, { channelId }, maxMessageId({ channelId }), now);
  });
  return {
    read: true,
    channelId,
    lastReadMessageId: maxMessageId({ channelId }),
    lastReadAt: now,
  };
}

export function sendConversationMessage(
  conversationId: number,
  authorId: number,
  body: string,
): MessageRecord {
  const db = getDb();
  const conversation = db
    .prepare("SELECT id FROM conversations WHERE id = ?")
    .get(conversationId) as Row | undefined;
  if (!conversation) throw new ApiError(404, "Conversation not found");
  const participant = db
    .prepare(
      "SELECT conversation_id FROM conversation_participants WHERE conversation_id = ? AND user_id = ?",
    )
    .get(conversationId, authorId) as Row | undefined;
  if (!participant) {
    throw new ApiError(403, "You are not a participant in this conversation");
  }
  const otherParticipants = db
    .prepare(
      `SELECT u.active FROM conversation_participants cp
       JOIN users u ON u.id = cp.user_id
       WHERE cp.conversation_id = ? AND cp.user_id != ?`,
    )
    .all(conversationId, authorId) as Row[];
  if (otherParticipants.some((row) => Number(row.active) !== 1)) {
    throw new ApiError(400, "The other participant is inactive");
  }
  const now = new Date().toISOString();
  const messageId = withTransaction(db, () => {
    const result = db
      .prepare(
        `INSERT INTO messages (channel_id, conversation_id, author_id, body, created_at, updated_at)
         VALUES (NULL, ?, ?, ?, ?, ?)`,
      )
      .run(conversationId, authorId, body, now, now);
    const id = Number(result.lastInsertRowid);
    db.prepare("UPDATE conversations SET updated_at = ? WHERE id = ?").run(now, conversationId);
    upsertReadMarker(authorId, { conversationId }, id, now);
    return id;
  });
  return getMessageById(messageId)!;
}

export function markConversationRead(
  userId: number,
  conversationId: number,
): {
  read: true;
  conversationId: number;
  lastReadMessageId: number | null;
  lastReadAt: string;
} {
  const db = getDb();
  const conversation = db
    .prepare("SELECT id FROM conversations WHERE id = ?")
    .get(conversationId) as Row | undefined;
  if (!conversation) throw new ApiError(404, "Conversation not found");
  const participant = db
    .prepare(
      "SELECT conversation_id FROM conversation_participants WHERE conversation_id = ? AND user_id = ?",
    )
    .get(conversationId, userId) as Row | undefined;
  if (!participant) {
    throw new ApiError(403, "You are not a participant in this conversation");
  }
  const now = new Date().toISOString();
  withTransaction(db, () => {
    upsertReadMarker(userId, { conversationId }, maxMessageId({ conversationId }), now);
  });
  return {
    read: true,
    conversationId,
    lastReadMessageId: maxMessageId({ conversationId }),
    lastReadAt: now,
  };
}

export function listActiveUsers(excludeUserId: number): ActiveUserOption[] {
  const rows = getDb()
    .prepare(
      `SELECT u.id, p.preferred_name, p.first_name, p.last_name, u.email
       FROM users u
       LEFT JOIN employee_profiles p ON p.user_id = u.id
       WHERE u.active = 1 AND u.id != ?
       ORDER BY COALESCE(NULLIF(trim(p.preferred_name), ''), trim(p.first_name || ' ' || p.last_name), u.email) COLLATE NOCASE ASC, u.id ASC`,
    )
    .all(excludeUserId) as Row[];
  return rows.map((row) => ({ id: Number(row.id), name: displayNameRow(row) }));
}
