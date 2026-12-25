// Pure team messaging/news helpers (no DB/React imports).

export const NEWS_TITLE_MAX_LENGTH = 120;
export const NEWS_BODY_MAX_LENGTH = 5000;
export const CHANNEL_NAME_MAX_LENGTH = 80;
export const MESSAGE_BODY_MAX_LENGTH = 2000;
export const CONVERSATION_FILTERS = ["all", "unread", "direct", "channels"] as const;

export type ConversationFilter = (typeof CONVERSATION_FILTERS)[number];

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

export function canonicalDmPair(
  userA: number,
  userB: number,
): { lowUserId: number; highUserId: number } {
  if (!isPositiveSafeInteger(userA) || !isPositiveSafeInteger(userB)) {
    throw new Error("User ids must be positive integers");
  }
  if (userA === userB) {
    throw new Error("A direct message requires two distinct users");
  }
  return {
    lowUserId: Math.min(userA, userB),
    highUserId: Math.max(userA, userB),
  };
}

export function countUnreadMessages(
  messages: Array<{ id: number; authorId: number }>,
  options: { userId: number; lastReadMessageId?: number | null },
): number {
  const threshold =
    typeof options.lastReadMessageId === "number" && Number.isFinite(options.lastReadMessageId)
      ? options.lastReadMessageId
      : 0;
  let count = 0;
  for (const message of messages) {
    if (Number(message.authorId) !== Number(options.userId) && Number(message.id) > threshold) {
      count += 1;
    }
  }
  return count;
}

export function filterConversations<
  T extends { kind: "channel" | "direct"; unreadCount: number },
>(conversations: T[], filter: ConversationFilter): T[] {
  if (!(CONVERSATION_FILTERS as readonly string[]).includes(filter)) {
    throw new Error(`Unknown conversation filter: ${String(filter)}`);
  }
  if (filter === "unread") {
    return conversations.filter((conversation) => conversation.unreadCount > 0);
  }
  if (filter === "direct") {
    return conversations.filter((conversation) => conversation.kind === "direct");
  }
  if (filter === "channels") {
    return conversations.filter((conversation) => conversation.kind === "channel");
  }
  return conversations.filter(() => true);
}

export function sortConversations<T extends { lastMessageAt: string; id: number }>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => {
    if (a.lastMessageAt !== b.lastMessageAt) {
      return a.lastMessageAt < b.lastMessageAt ? 1 : -1;
    }
    return Number(b.id) - Number(a.id);
  });
}

export function sortNewsPosts<T extends { createdAt: string; id: number }>(posts: T[]): T[] {
  return [...posts].sort((a, b) => {
    if (a.createdAt !== b.createdAt) {
      return a.createdAt < b.createdAt ? 1 : -1;
    }
    return Number(b.id) - Number(a.id);
  });
}

export function sortMessages<T extends { createdAt: string; id: number }>(messages: T[]): T[] {
  return [...messages].sort((a, b) => {
    if (a.createdAt !== b.createdAt) {
      return a.createdAt < b.createdAt ? -1 : 1;
    }
    return Number(a.id) - Number(b.id);
  });
}

export function normalizeNewsPostInput(input: {
  title: unknown;
  body: unknown;
}): { title: string; body: string } {
  if (typeof input.title !== "string") {
    throw new Error("Title is required");
  }
  if (typeof input.body !== "string") {
    throw new Error("Body is required");
  }
  const title = input.title.trim();
  const body = input.body.trim();
  if (title.length === 0) {
    throw new Error("Title is required");
  }
  if (body.length === 0) {
    throw new Error("Body is required");
  }
  if (title.length > NEWS_TITLE_MAX_LENGTH) {
    throw new Error(`Title must be ${NEWS_TITLE_MAX_LENGTH} characters or fewer`);
  }
  if (body.length > NEWS_BODY_MAX_LENGTH) {
    throw new Error(`Body must be ${NEWS_BODY_MAX_LENGTH} characters or fewer`);
  }
  return { title, body };
}

export function normalizeChannelName(value: unknown): string {
  if (typeof value !== "string") {
    throw new Error("Channel name is required");
  }
  const name = value.trim();
  if (name.length === 0) {
    throw new Error("Channel name is required");
  }
  if (name.length > CHANNEL_NAME_MAX_LENGTH) {
    throw new Error(`Channel name must be ${CHANNEL_NAME_MAX_LENGTH} characters or fewer`);
  }
  return name;
}

export function normalizeMessageBody(value: unknown): string {
  if (typeof value !== "string") {
    throw new Error("Message body is required");
  }
  const body = value.trim();
  if (body.length === 0) {
    throw new Error("Message body is required");
  }
  if (body.length > MESSAGE_BODY_MAX_LENGTH) {
    throw new Error(`Message body must be ${MESSAGE_BODY_MAX_LENGTH} characters or fewer`);
  }
  return body;
}
