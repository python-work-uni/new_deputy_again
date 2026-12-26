"use client";

import { useEffect, useState } from "react";
import type { NotificationRecord } from "@/lib/rostering-types";

function formatTimestamp(iso: string, timezone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: timezone,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function NotificationsClient({ timezone }: { timezone: string }) {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/notifications");
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
          notifications?: NotificationRecord[];
        };
        if (!response.ok) {
          if (!cancelled) setError(data.error ?? "Could not load notifications.");
          return;
        }
        if (!cancelled) {
          setNotifications(data.notifications ?? []);
          setError(null);
        }
        const readResponse = await fetch("/api/notifications/read-all", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        if (readResponse.ok) {
          window.dispatchEvent(new Event("harbourline:notifications-read"));
        }
      } catch {
        if (!cancelled) setError("Network error: could not load notifications right now. Check your connection.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="hl-stack" data-testid="deputy-notifications">
      {error ? (
        <div className="hl-alert" role="alert">
          {error}
        </div>
      ) : null}
      <section className="hl-card" aria-label="Notifications list">
        {loading ? (
          <p className="hl-meta hl-muted">Loading notifications…</p>
        ) : (
          <ul className="hl-notifications-list" data-testid="notifications-list">
            {notifications.length === 0 ? (
              <li className="hl-empty-note">No notifications</li>
            ) : (
              notifications.map((notification) => (
                <li
                  key={notification.id}
                  className="hl-notification-row dep-card"
                  data-testid="notification-item"
                  data-notification-id={notification.id}
                >
                  <strong>{notification.title}</strong>
                  <span>{notification.body}</span>
                  <time dateTime={notification.createdAt}>
                    {formatTimestamp(notification.createdAt, timezone)}
                  </time>
                </li>
              ))
            )}
          </ul>
        )}
      </section>
    </div>
  );
}
