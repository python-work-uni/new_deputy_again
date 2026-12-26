"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Modal } from "./Modal";
import { isClientOffline, ONLINE_ONLY_MESSAGE } from "@/lib/client-offline";
import {
  CHANNEL_NAME_MAX_LENGTH,
  CONVERSATION_FILTERS,
  NEWS_BODY_MAX_LENGTH,
  NEWS_TITLE_MAX_LENGTH,
  sortConversations,
  sortNewsPosts,
  type ConversationFilter,
} from "@/lib/team";
import type {
  ActiveUserOption,
  ChannelRecord,
  ConversationSummary,
  MessageRecord,
  NewsPostRecord,
} from "@/lib/team-store";

type AnnouncementMode = { mode: "new" } | { mode: "edit"; post: NewsPostRecord };

const FILTER_LABELS: Record<ConversationFilter, string> = {
  all: "All",
  unread: "Unread",
  direct: "Direct",
  channels: "Channels",
};

function formatTimestamp(iso: string, timezone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: timezone,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function initialsFor(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  const letters = parts.length === 1 ? parts[0].slice(0, 2) : `${parts[0][0]}${parts[1][0]}`;
  return letters.toUpperCase();
}

export function TeamClient({
  role,
  timezone,
  initialNews,
  initialConversations,
  activeUsers,
}: {
  role: "manager" | "employee";
  timezone: string;
  initialNews: NewsPostRecord[];
  initialConversations: ConversationSummary[];
  activeUsers: ActiveUserOption[];
}) {
  const isManager = role === "manager";
  const [news, setNews] = useState<NewsPostRecord[]>(() => sortNewsPosts(initialNews));
  const [newsError, setNewsError] = useState<string | null>(null);
  const [announcementDialog, setAnnouncementDialog] = useState<AnnouncementMode | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [filter, setFilter] = useState<ConversationFilter>("all");
  const [filterLoading, setFilterLoading] = useState(false);
  const [mobileNewsExpanded, setMobileNewsExpanded] = useState(false);
  const [conversations, setConversations] = useState<ConversationSummary[]>(
    () => sortConversations(initialConversations),
  );
  const [selected, setSelected] = useState<ConversationSummary | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [messageBody, setMessageBody] = useState("");
  const [messagingError, setMessagingError] = useState<string | null>(null);
  const [composerBusy, setComposerBusy] = useState(false);
  const [dmDialogOpen, setDmDialogOpen] = useState(false);
  const [channelDialogOpen, setChannelDialogOpen] = useState(false);
  const openTokenRef = useRef(0);
  const listTokenRef = useRef(0);

  useEffect(() => {
    function handleTeamNew() {
      if (isManager) {
        setNewsError(null);
        setAnnouncementDialog({ mode: "new" });
      } else {
        setDmDialogOpen(true);
      }
    }
    window.addEventListener("harbourline:team-new", handleTeamNew);
    return () => window.removeEventListener("harbourline:team-new", handleTeamNew);
  }, [isManager]);

  async function refreshConversations(filterToUse: ConversationFilter = filter): Promise<void> {
    const token = ++listTokenRef.current;
    try {
      const response = await fetch(`/api/team/conversations?filter=${filterToUse}`);
      const data = (await response.json().catch(() => ({}))) as {
        conversations?: ConversationSummary[];
        error?: string;
      };
      if (token !== listTokenRef.current) return;
      if (!response.ok || !Array.isArray(data.conversations)) {
        if (!isClientOffline()) {
          setMessagingError(data.error ?? "Could not load conversations.");
        }
        return;
      }
      setConversations(data.conversations);
    } catch {
      if (token === listTokenRef.current) {
        setMessagingError(
          "Network error: could not load conversations. Check your connection.",
        );
      }
    }
  }

  async function applyFilter(next: ConversationFilter): Promise<void> {
    setFilter(next);
    setMessagingError(null);
    setFilterLoading(true);
    try {
      await refreshConversations(next);
    } finally {
      setFilterLoading(false);
    }
  }

  async function openConversation(conversation: ConversationSummary): Promise<void> {
    const token = ++openTokenRef.current;
    setMessagingError(null);
    try {
      const url =
        conversation.kind === "channel"
          ? `/api/team/channels/${conversation.id}/messages`
          : `/api/team/conversations/${conversation.id}/messages`;
      const response = await fetch(url);
      const data = (await response.json().catch(() => ({}))) as {
        messages?: MessageRecord[];
        error?: string;
      };
      if (token !== openTokenRef.current) return;
      if (!response.ok || !Array.isArray(data.messages)) {
        setMessagingError(data.error ?? "Could not load conversation.");
        return;
      }
      const loadedMessages = data.messages;
      setSelected(conversation);
      setMessages(loadedMessages);
      setMessageBody("");
      void markConversationRead(conversation, token);
    } catch {
      if (token === openTokenRef.current) {
        setMessagingError(
          "Network error: could not load conversation. Check your connection.",
        );
      }
    }
  }

  async function markConversationRead(
    conversation: ConversationSummary,
    token: number,
  ): Promise<void> {
    try {
      const url =
        conversation.kind === "channel"
          ? `/api/team/channels/${conversation.id}/read`
          : `/api/team/conversations/${conversation.id}/read`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!response.ok) return;
      if (token !== openTokenRef.current) return;
      setConversations((current) =>
        current.map((item) =>
          item.kind === conversation.kind && item.id === conversation.id
            ? { ...item, unreadCount: 0 }
            : item,
        ),
      );
    } catch {
      // A failed read marker does not hide already-loaded messages.
    }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessagingError(null);
    if (!selected) return;
    if (isClientOffline()) {
      setMessagingError(ONLINE_ONLY_MESSAGE);
      return;
    }
    const body = messageBody.trim();
    if (body.length === 0) {
      setMessagingError("Message is required.");
      return;
    }
    setComposerBusy(true);
    try {
      const url =
        selected.kind === "channel"
          ? `/api/team/channels/${selected.id}/messages`
          : `/api/team/conversations/${selected.id}/messages`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        message?: MessageRecord;
        error?: string;
      };
      if (!response.ok || !data.message) {
        setMessagingError(data.error ?? "Could not send message.");
        return;
      }
      const sent = data.message;
      setMessages((current) => [...current, sent]);
      setMessageBody("");
      setConversations((current) =>
        sortConversations(
          current.map((item) =>
            item.kind === selected.kind && item.id === selected.id
              ? {
                  ...item,
                  lastMessage: {
                    id: sent.id,
                    body: sent.body,
                    authorId: sent.authorId,
                    authorName: sent.authorName,
                    createdAt: sent.createdAt,
                  },
                  lastMessageAt: sent.createdAt,
                }
              : item,
          ),
        ),
      );
      void refreshConversations(filter);
    } catch {
      setMessagingError("Network error: could not send message. Check your connection.");
    } finally {
      setComposerBusy(false);
    }
  }

  async function deleteNewsPost(post: NewsPostRecord): Promise<void> {
    setNewsError(null);
    if (isClientOffline()) {
      setNewsError(ONLINE_ONLY_MESSAGE);
      return;
    }
    setDeletingId(post.id);
    try {
      const response = await fetch(`/api/news/${post.id}`, { method: "DELETE" });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setNewsError(data.error ?? "Could not delete announcement.");
        return;
      }
      setNews((current) => current.filter((item) => item.id !== post.id));
    } catch {
      setNewsError("Network error: could not delete announcement. Check your connection.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleConversationCreated(conversation: ConversationSummary): Promise<void> {
    setDmDialogOpen(false);
    await refreshConversations(filter);
    await openConversation(conversation);
  }

  async function handleChannelCreated(channel: ChannelRecord): Promise<void> {
    setChannelDialogOpen(false);
    const summary: ConversationSummary = {
      id: channel.id,
      kind: "channel",
      name: channel.name,
      otherUserId: null,
      otherUserName: null,
      lastMessage: null,
      lastMessageAt: channel.createdAt,
      unreadCount: 0,
    };
    await refreshConversations(filter);
    if (typeof window === "undefined" || !window.matchMedia("(max-width: 767px)").matches) {
      await openConversation(summary);
    }
  }

  return (
    <div className="hl-stack">
      <section className="hl-card" aria-labelledby="team-news-title">
        <div className="hl-row hl-row-between">
          <div className="hl-stack" style={{ gap: 2 }}>
            <span className="hl-page-kicker">Announcements</span>
            <h2 id="team-news-title" className="hl-card-title">
              News
            </h2>
          </div>
          <div className="hl-row">
            {!isManager ? (
              <button
                type="button"
                className="hl-dep-seeall hl-dep-mobile-only"
                onClick={() => setMobileNewsExpanded((value) => !value)}
              >
                {mobileNewsExpanded ? "Back" : "See all"}
              </button>
            ) : null}
            {isManager ? (
              <button
                type="button"
                className="hl-btn hl-btn-primary"
                data-testid="news-new-button"
                onClick={() => {
                  setNewsError(null);
                  setAnnouncementDialog({ mode: "new" });
                }}
              >
                New announcement
              </button>
            ) : null}
          </div>
        </div>

        {!announcementDialog && newsError ? (
          <div className="hl-alert" role="alert" data-testid="news-error">
            {newsError}
          </div>
        ) : null}

        <div className="hl-news-feed" data-testid="news-feed" data-expanded={mobileNewsExpanded ? "true" : "false"}>
          {news.length === 0 ? (
            <p className="hl-empty-note" data-testid="news-empty">
              No announcements yet. Check back soon for team news.
            </p>
          ) : (
            news.map((post) => (
              <article
                key={post.id}
                className="hl-news-post"
                data-testid="news-post"
                data-news-id={post.id}
              >
                <div className="hl-news-head">
                  <h3 className="hl-news-title" data-testid="news-title">
                    {post.title}
                  </h3>
                  <time
                    className="hl-meta hl-muted"
                    data-testid="news-timestamp"
                    dateTime={post.createdAt}
                  >
                    {formatTimestamp(post.createdAt, timezone)}
                  </time>
                </div>
                <p className="hl-news-body" data-testid="news-body">
                  {post.body}
                </p>
                <div className="hl-dep-news-counters hl-dep-mobile-only" aria-hidden="true">
                  <span>😀 0</span>
                  <span>💬 0</span>
                  <span>🖼️ 0</span>
                </div>
                <div className="hl-news-meta">
                  <span className="hl-news-author" data-testid="news-author">
                    {post.authorName}
                  </span>
                  {isManager ? (
                    <div className="hl-row">
                      <button
                        type="button"
                        className="hl-btn hl-btn-secondary hl-btn-small"
                        onClick={() => {
                          setNewsError(null);
                          setAnnouncementDialog({ mode: "edit", post });
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="hl-btn hl-btn-danger hl-btn-small"
                        disabled={deletingId === post.id}
                        onClick={() => void deleteNewsPost(post)}
                      >
                        Delete
                      </button>
                    </div>
                  ) : null}
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      <section className="hl-card" data-testid="messaging" data-thread-open={selected ? "true" : "false"} aria-labelledby="team-messaging-title">
        <div className="hl-row hl-row-between">
          <div className="hl-stack" style={{ gap: 2 }}>
            <span className="hl-page-kicker">Team conversations</span>
            <h2 id="team-messaging-title" className="hl-card-title">
              Messages
            </h2>
          </div>
          <div className="hl-row hl-team-msg-actions">
            <button
              type="button"
              className="hl-btn hl-btn-secondary"
              onClick={() => setDmDialogOpen(true)}
            >
              New direct message
            </button>
            {isManager ? (
              <button
                type="button"
                className="hl-btn hl-btn-primary"
                onClick={() => setChannelDialogOpen(true)}
              >
                New channel
              </button>
            ) : null}
          </div>
        </div>

        <div
          className="hl-filter-chips"
          role="group"
          aria-label="Conversation filters"
        >
          {CONVERSATION_FILTERS.map((value) => (
            <button
              key={value}
              type="button"
              className="hl-chip"
              data-testid="filter-chip"
              data-filter={value}
              aria-pressed={filter === value ? "true" : "false"}
              onClick={() => void applyFilter(value)}
            >
              {FILTER_LABELS[value]}
            </button>
          ))}
        </div>

        {filterLoading ? (
          <div className="hl-dep-shimmer-list" role="status" aria-label="Loading conversations">
            {Array.from({ length: 4 }).map((_, index) => (
              <span key={index} className="hl-dep-shimmer-row" />
            ))}
          </div>
        ) : null}

        {messagingError ? (
          <div className="hl-alert" role="alert" data-testid="messaging-error">
            {messagingError}
          </div>
        ) : null}

        <div className="hl-team-msg-grid">
          <div
            className="hl-conversation-list"
            data-testid="conversation-list"
            aria-label="Conversations"
          >
            {conversations.length === 0 ? (
              <p className="hl-empty-note" data-testid="conversation-empty">
                No conversations match this filter.
              </p>
            ) : (
              conversations.map((conversation) => {
                const active =
                  selected?.kind === conversation.kind && selected?.id === conversation.id;
                return (
                  <button
                    key={`${conversation.kind}-${conversation.id}`}
                    type="button"
                    className="hl-conversation-item"
                    data-testid="conversation-item"
                    data-conversation-kind={conversation.kind}
                    data-conversation-id={conversation.id}
                    data-active={active ? "true" : undefined}
                    aria-current={active ? "true" : undefined}
                    onClick={() => void openConversation(conversation)}
                  >
                    <span className="hl-dep-conversation-avatar" aria-hidden="true">
                      {initialsFor(conversation.name)}
                    </span>
                    <span className="hl-conversation-main">
                      <span className="hl-conversation-top">
                        <span className="hl-conversation-name" data-testid="conversation-name">
                          {conversation.name}
                        </span>
                        <time
                          className="hl-conversation-time"
                          data-testid="conversation-time"
                          dateTime={conversation.lastMessageAt}
                        >
                          {formatTimestamp(conversation.lastMessageAt, timezone)}
                        </time>
                      </span>
                      <span className="hl-conversation-preview" data-testid="conversation-preview">
                        {conversation.lastMessage ? conversation.lastMessage.body : "No messages yet"}
                      </span>
                    </span>
                    {conversation.unreadCount > 0 ? (
                      <span className="hl-unread-badge" data-testid="conversation-unread">
                        {conversation.unreadCount}
                      </span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>

          {selected ? (
            <div className="hl-thread" data-testid="thread">
              <div className="hl-thread-head">
                <button
                  type="button"
                  className="hl-dep-thread-back hl-dep-mobile-only"
                  aria-label="Back to messages"
                  onClick={() => setSelected(null)}
                >
                  ←
                </button>
                <h3 className="hl-card-title" data-testid="thread-title">
                  {selected.name}
                </h3>
                <button
                  type="button"
                  className="hl-dep-iconbtn hl-dep-mobile-only hl-dep-thread-newdm"
                  aria-label="New direct message"
                  onClick={() => setDmDialogOpen(true)}
                >
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M12 5v14M5 12h14"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
              <div className="hl-thread-messages" data-testid="thread-messages">
                {messages.length === 0 ? (
                  <p className="hl-empty-note">No messages yet. Start the conversation.</p>
                ) : (
                  messages.map((message) => (
                    <article
                      key={message.id}
                      className="hl-message"
                      data-testid="message"
                      data-message-id={message.id}
                      data-author-id={message.authorId}
                    >
                      <span
                        className="hl-message-avatar"
                        data-testid="message-avatar"
                        aria-hidden="true"
                      >
                        {initialsFor(message.authorName)}
                      </span>
                      <div className="hl-message-main">
                        <div className="hl-message-meta">
                          <strong data-testid="message-author">{message.authorName}</strong>
                          <time
                            className="hl-meta hl-muted"
                            data-testid="message-timestamp"
                            dateTime={message.createdAt}
                          >
                            {formatTimestamp(message.createdAt, timezone)}
                          </time>
                        </div>
                        <p className="hl-message-body" data-testid="message-body">
                          {message.body}
                        </p>
                      </div>
                    </article>
                  ))
                )}
              </div>
              <form className="hl-composer" onSubmit={sendMessage} noValidate>
                <div className="hl-field">
                  <label className="hl-label" htmlFor="team-message-input">
                    Message
                  </label>
                  <textarea
                    id="team-message-input"
                    className="hl-input"
                    data-testid="message-input"
                    rows={2}
                    value={messageBody}
                    onChange={(event) => setMessageBody(event.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  className="hl-btn hl-btn-primary"
                  data-testid="message-send"
                  disabled={composerBusy}
                >
                  Send
                </button>
              </form>
            </div>
          ) : (
            <div className="hl-thread-empty">
              <p className="hl-empty-note">
                Select a conversation to read and send messages.
              </p>
            </div>
          )}
        </div>
      </section>

      {announcementDialog ? (
        <AnnouncementDialog
          key={
            announcementDialog.mode === "edit"
              ? `edit-${announcementDialog.post.id}`
              : "new"
          }
          mode={announcementDialog}
          onClose={() => setAnnouncementDialog(null)}
          onSaved={(post) => {
            setAnnouncementDialog(null);
            setNewsError(null);
            setNews((current) => {
              const exists = current.some((item) => item.id === post.id);
              const next = exists
                ? current.map((item) => (item.id === post.id ? post : item))
                : [...current, post];
              return sortNewsPosts(next);
            });
          }}
        />
      ) : null}

      {dmDialogOpen ? (
        <DirectMessageDialog
          activeUsers={activeUsers}
          onClose={() => setDmDialogOpen(false)}
          onCreated={(conversation) => void handleConversationCreated(conversation)}
        />
      ) : null}

      {channelDialogOpen && isManager ? (
        <NewChannelDialog
          onClose={() => setChannelDialogOpen(false)}
          onCreated={(channel) => void handleChannelCreated(channel)}
        />
      ) : null}
    </div>
  );
}

function AnnouncementDialog({
  mode,
  onClose,
  onSaved,
}: {
  mode: AnnouncementMode;
  onClose: () => void;
  onSaved: (post: NewsPostRecord) => void;
}) {
  const editing = mode.mode === "edit" ? mode.post : null;
  const [title, setTitle] = useState(editing?.title ?? "");
  const [body, setBody] = useState(editing?.body ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dialogTitle = editing ? "Edit announcement" : "New announcement";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (isClientOffline()) {
      setError(ONLINE_ONLY_MESSAGE);
      return;
    }
    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();
    if (trimmedTitle.length === 0) {
      setError("Title is required.");
      return;
    }
    if (trimmedTitle.length > NEWS_TITLE_MAX_LENGTH) {
      setError(`Title must be ${NEWS_TITLE_MAX_LENGTH} characters or fewer.`);
      return;
    }
    if (trimmedBody.length === 0) {
      setError("Body is required.");
      return;
    }
    if (trimmedBody.length > NEWS_BODY_MAX_LENGTH) {
      setError(`Body must be ${NEWS_BODY_MAX_LENGTH} characters or fewer.`);
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(editing ? `/api/news/${editing.id}` : "/api/news", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmedTitle, body: trimmedBody }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        post?: NewsPostRecord;
        error?: string;
      };
      if (!response.ok || !data.post) {
        setError(data.error ?? "Could not save announcement.");
        return;
      }
      onSaved(data.post);
    } catch {
      setError("Network error: could not save announcement. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={dialogTitle} onClose={onClose}>
      <form className="hl-stack" onSubmit={handleSubmit} noValidate>
        {error ? (
          <div className="hl-alert" role="alert" data-testid="news-error">
            {error}
          </div>
        ) : null}
        <div className="hl-field">
          <label className="hl-label" htmlFor="news-title-input">
            Title
          </label>
          <input
            id="news-title-input"
            className="hl-input"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
        <div className="hl-field">
          <label className="hl-label" htmlFor="news-body-input">
            Body
          </label>
          <textarea
            id="news-body-input"
            className="hl-input"
            rows={4}
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
        </div>
        <div className="hl-form-actions">
          <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
            Save announcement
          </button>
          <button type="button" className="hl-btn hl-btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

function DirectMessageDialog({
  activeUsers,
  onClose,
  onCreated,
}: {
  activeUsers: ActiveUserOption[];
  onClose: () => void;
  onCreated: (conversation: ConversationSummary) => void;
}) {
  const [teammateId, setTeammateId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (isClientOffline()) {
      setError(ONLINE_ONLY_MESSAGE);
      return;
    }
    if (!teammateId) {
      setError("Choose a teammate.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/team/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: Number(teammateId) }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        conversation?: ConversationSummary;
        error?: string;
      };
      if (!response.ok || !data.conversation) {
        setError(data.error ?? "Could not start the conversation.");
        return;
      }
      onCreated(data.conversation);
    } catch {
      setError("Network error: could not start the conversation. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="New direct message" onClose={onClose}>
      <form className="hl-stack" onSubmit={handleSubmit} noValidate>
        {error ? (
          <div className="hl-alert" role="alert">
            {error}
          </div>
        ) : null}
        <div className="hl-field">
          <label className="hl-label" htmlFor="dm-teammate">
            Teammate
          </label>
          <select
            id="dm-teammate"
            className="hl-input"
            value={teammateId}
            onChange={(event) => setTeammateId(event.target.value)}
          >
            <option value="">Choose a teammate</option>
            {activeUsers.map((person) => (
              <option key={person.id} value={String(person.id)}>
                {person.name}
              </option>
            ))}
          </select>
        </div>
        <div className="hl-form-actions">
          <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
            Start conversation
          </button>
          <button type="button" className="hl-btn hl-btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

function NewChannelDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (channel: ChannelRecord) => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (isClientOffline()) {
      setError(ONLINE_ONLY_MESSAGE);
      return;
    }
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      setError("Channel name is required.");
      return;
    }
    if (trimmed.length > CHANNEL_NAME_MAX_LENGTH) {
      setError(`Channel name must be ${CHANNEL_NAME_MAX_LENGTH} characters or fewer.`);
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/team/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        channel?: ChannelRecord;
        error?: string;
      };
      if (!response.ok || !data.channel) {
        setError(data.error ?? "Could not create the channel.");
        return;
      }
      onCreated(data.channel);
    } catch {
      setError("Network error: could not create the channel. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="New channel" onClose={onClose}>
      <form className="hl-stack" onSubmit={handleSubmit} noValidate>
        {error ? (
          <div className="hl-alert" role="alert">
            {error}
          </div>
        ) : null}
        <div className="hl-field">
          <label className="hl-label" htmlFor="new-channel-name">
            Channel name
          </label>
          <input
            id="new-channel-name"
            className="hl-input"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="hl-form-actions">
          <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
            Create channel
          </button>
          <button type="button" className="hl-btn hl-btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
