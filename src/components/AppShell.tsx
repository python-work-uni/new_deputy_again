"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { clearUserCaches, syncServiceWorkerUser } from "@/lib/client-offline";
import { useDeputyPreferences } from "@/lib/deputy-preferences";

export interface ShellUser {
  id: number;
  email: string;
  role: "manager" | "employee";
  firstName: string;
  lastName: string;
  preferredName: string;
}

interface ShellNotification {
  id: number;
  type: string;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
}

function BellIcon() {
  return (
    <svg className="hl-notify-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M5 8a5 5 0 0 1 10 0c0 3 1.2 4.4 1.8 5.1.2.3 0 .9-.5.9H3.7c-.5 0-.7-.6-.5-.9C3.8 12.4 5 11 5 8Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M8 16.2a2.2 2.2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function formatNotificationTime(iso: string, timezone: string): string {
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

const BASE_NAV = [
  { name: "Home", href: "/home" },
  { name: "Schedule", href: "/schedule" },
  { name: "Timesheets", href: "/timesheets" },
  { name: "Team", href: "/team" },
] as const;

const MANAGER_NAV = [
  { name: "Payroll", href: "/payroll" },
  { name: "Pay Categories", href: "/pay-categories" },
  { name: "Staff", href: "/staff" },
  { name: "Settings", href: "/settings" },
] as const;

const MOBILE_NAV = [
  { name: "Home", href: "/home", icon: "home" },
  { name: "Team", href: "/team", icon: "team" },
  { name: "Schedule", href: "/schedule", icon: "schedule" },
  { name: "Timesheets", href: "/timesheets", icon: "timesheets" },
] as const;

function MobileIcon({ kind }: { kind: "home" | "team" | "schedule" | "timesheets" }) {
  if (kind === "home") {
    return (
      <svg className="hl-mobile-nav-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M2.5 7.5 8 2.5l5.5 5v6a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1v-6Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "team") {
    return (
      <svg className="hl-mobile-nav-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="5.5" cy="5.5" r="2.2" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="11" cy="6.5" r="1.7" stroke="currentColor" strokeWidth="1.4" />
        <path d="M1.8 13.2c.4-2 1.8-3.1 3.7-3.1s3.3 1.1 3.7 3.1M9 12.8c.3-1.5 1.2-2.4 2.6-2.4 1.2 0 2.2.7 2.6 2.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "schedule") {
    return (
      <svg className="hl-mobile-nav-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <rect x="2" y="3.2" width="12" height="10.3" rx="1.6" stroke="currentColor" strokeWidth="1.4" />
        <path d="M2 6.5h12M5.2 2v2.5M10.8 2v2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg className="hl-mobile-nav-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="2.5" y="2" width="11" height="12" rx="1.6" stroke="currentColor" strokeWidth="1.4" />
      <path d="M5 5.5h6M5 8h6M5 10.5h3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function AppShell({
  user,
  businessName,
  timezone,
  children,
}: {
  user: ShellUser;
  businessName: string;
  timezone: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { prefs: deputyPrefs, theme: deputyTheme } = useDeputyPreferences();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [notifications, setNotifications] = useState<ShellNotification[]>([]);
  const notifyContainerRef = useRef<HTMLDivElement | null>(null);
  const notifyTriggerRef = useRef<HTMLButtonElement | null>(null);
  const notifyPopoverRef = useRef<HTMLDivElement | null>(null);
  const readVersionRef = useRef(0);
  const isManager = user.role === "manager";
  const displayName = user.preferredName || user.firstName || user.email;
  const initials = `${(user.firstName || user.email).slice(0, 1)}${(user.lastName || "").slice(0, 1)}`.toUpperCase();

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    function update() {
      setIsMobile(media.matches);
    }
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    function update() {
      setIsOnline(typeof navigator === "undefined" ? true : navigator.onLine !== false);
    }
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    function syncUser() {
      if (cancelled) return;
      void syncServiceWorkerUser(user.id);
    }
    syncUser();
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("controllerchange", syncUser);
      return () => {
        cancelled = true;
        navigator.serviceWorker.removeEventListener("controllerchange", syncUser);
      };
    }
    return () => {
      cancelled = true;
    };
  }, [user.id]);

  useEffect(() => {
    let cancelled = false;
    const version = readVersionRef.current;
    async function loadUnread() {
      try {
        const response = await fetch("/api/notifications/unread-count");
        if (!response.ok) return;
        const data = (await response.json()) as { unreadCount?: number };
        if (!cancelled && version === readVersionRef.current) {
          setUnreadCount(Number(data.unreadCount ?? 0));
        }
      } catch {
        // ignore transient fetch errors
      }
    }
    void loadUnread();
    function handleRead() {
      readVersionRef.current += 1;
      setUnreadCount(0);
    }
    window.addEventListener("harbourline:notifications-read", handleRead);
    return () => {
      cancelled = true;
      window.removeEventListener("harbourline:notifications-read", handleRead);
    };
  }, [pathname]);

  useEffect(() => {
    if (!notifyOpen) return;
    const popover = notifyPopoverRef.current;
    if (popover) popover.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        notifyTriggerRef.current?.focus();
        setNotifyOpen(false);
        return;
      }
      if (event.key === "Tab") {
        const currentPopover = notifyPopoverRef.current;
        if (!currentPopover) return;
        const focusable = Array.from(
          currentPopover.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((element) => element.getClientRects().length > 0);
        event.preventDefault();
        if (focusable.length === 0) {
          currentPopover.focus();
          return;
        }
        const active = document.activeElement as HTMLElement | null;
        const currentIndex = active ? focusable.indexOf(active) : -1;
        const nextIndex = event.shiftKey
          ? currentIndex <= 0
            ? focusable.length - 1
            : currentIndex - 1
          : currentIndex < 0 || currentIndex === focusable.length - 1
            ? 0
            : currentIndex + 1;
        focusable[nextIndex].focus();
      }
    }
    function handlePointerDown(event: MouseEvent) {
      if (!notifyContainerRef.current?.contains(event.target as Node)) setNotifyOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [notifyOpen]);

  async function toggleNotifications() {
    if (notifyOpen) {
      setNotifyOpen(false);
      return;
    }
    setNotifyOpen(true);
    try {
      const response = await fetch("/api/notifications");
      if (response.ok) {
        const data = (await response.json()) as { notifications?: ShellNotification[] };
        setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      }
      const readResponse = await fetch("/api/notifications/read-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (readResponse.ok) {
        readVersionRef.current += 1;
        setUnreadCount(0);
      }
    } catch {
      // keep popover usable even if marking read fails
    }
  }

  useEffect(() => {
    if (!menuOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (menuContainerRef.current?.contains(target)) return;
      if (target instanceof Element && target.closest(".hl-dep-drawer")) return;
      setMenuOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [menuOpen]);

  async function handleLogout() {
    setMenuOpen(false);
    await clearUserCaches();
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  const navItems = isManager ? [...BASE_NAV, ...MANAGER_NAV] : [...BASE_NAV];
  const deputyMobile = isMobile;

  let mobileTitle = businessName;
  let mobileSubtitle = "";
  let mobileBack = false;
  let mobileBackHref = "/home";
  if (pathname === "/home") {
    mobileTitle = "Home";
    mobileSubtitle = businessName;
  } else if (pathname === "/team") {
    mobileTitle = "Team";
    mobileSubtitle = businessName;
  } else if (pathname === "/schedule") {
    mobileTitle = isManager ? "Schedule" : businessName;
  } else if (pathname === "/timesheets") {
    mobileTitle = "Timesheets";
  } else if (pathname === "/calendar") {
    mobileTitle = "Calendar";
    mobileBack = true;
  } else if (pathname === "/leave") {
    mobileTitle = isManager ? "Leave" : "Leave Request";
    mobileBack = true;
  } else if (pathname === "/availability") {
    mobileTitle = "Availability";
    mobileBack = true;
  } else if (pathname === "/payroll") {
    mobileTitle = "Payroll";
    mobileBack = true;
  } else if (pathname === "/profile") {
    mobileTitle = "Edit Profile";
    mobileBack = true;
  } else if (pathname === "/preferences") {
    mobileTitle = "Preferences";
    mobileBack = true;
  } else if (pathname === "/notifications") {
    mobileTitle = "Notifications";
    mobileBack = true;
  } else if (pathname === "/upcoming") {
    mobileTitle = "Upcoming shifts";
    mobileBack = true;
  } else if (pathname === "/available") {
    mobileTitle = "Available shifts";
    mobileBack = true;
  } else if (pathname === "/staff") {
    mobileTitle = "Staff";
    mobileBack = true;
  } else if (pathname === "/pay-categories") {
    mobileTitle = "Pay Categories";
    mobileBack = true;
  } else if (pathname === "/settings") {
    mobileTitle = "Settings";
    mobileBack = true;
  } else if (pathname.startsWith("/payroll/payslips/")) {
    mobileTitle = "Payslip";
    mobileBack = true;
    mobileBackHref = "/payroll";
  } else if (pathname.startsWith("/shifts/")) {
    mobileTitle = "Shift details";
    mobileBack = true;
    mobileBackHref = isManager ? "/schedule" : "/home";
  } else {
    mobileTitle = "harbourline";
    mobileSubtitle = businessName;
    mobileBack = true;
  }

  const todayNumber = new Intl.DateTimeFormat("en-AU", {
    timeZone: timezone,
    day: "numeric",
  }).format(new Date());

  function dispatchDeputyEvent(name: string) {
    window.dispatchEvent(new Event(name));
  }

  return (
    <div
      className={`hl-app hl-app--${user.role}`}
      data-dep-theme={deputyTheme}
      data-dep-snow={deputyPrefs.snow ? "true" : "false"}
      data-dep-lights={deputyPrefs.lights ? "true" : "false"}
    >
      {deputyMobile ? (
        <header className="hl-dep-topbar" data-testid="deputy-topbar">
          {mobileBack ? (
            <Link href={mobileBackHref} className="hl-dep-iconbtn" aria-label="Back">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M15 5 8 12l7 7"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
          ) : pathname === "/schedule" ? (
            <button
              type="button"
              className="hl-dep-iconbtn"
              aria-label="Open account menu"
              onClick={() => setMenuOpen(true)}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          ) : null}
          <div className="hl-dep-topbar-copy">
            <h1 className="hl-dep-topbar-title">{mobileTitle}</h1>
            {mobileSubtitle ? <span className="hl-dep-topbar-subtitle">{mobileSubtitle}</span> : null}
          </div>
          <div className="hl-dep-topbar-actions">
            {pathname === "/schedule" ? (
              <>
                <button
                  type="button"
                  className="hl-dep-iconbtn hl-dep-today-btn"
                  aria-label="Jump to today"
                  onClick={() => dispatchDeputyEvent("harbourline:schedule-today")}
                >
                  {todayNumber}
                </button>
                <button
                  type="button"
                  className="hl-dep-iconbtn"
                  aria-label="Toggle schedule view"
                  onClick={() => dispatchDeputyEvent("harbourline:schedule-toggle-view")}
                >
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="4" y="4" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
                    <rect x="13" y="4" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
                    <rect x="4" y="13" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
                    <rect x="13" y="13" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                </button>
              </>
            ) : null}
            {pathname === "/timesheets" ? (
              <button
                type="button"
                className="hl-dep-iconbtn"
                aria-label="New timesheet"
                onClick={() => dispatchDeputyEvent("harbourline:timesheets-new")}
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            ) : null}
            {pathname === "/team" ? (
              <button
                type="button"
                className="hl-dep-iconbtn"
                aria-label="New news post or message"
                onClick={() => dispatchDeputyEvent("harbourline:team-new")}
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            ) : null}
            {pathname === "/profile" ? (
              <button
                type="button"
                className="hl-dep-iconbtn"
                aria-label="Save profile"
                onClick={() => dispatchDeputyEvent("harbourline:profile-save")}
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="m5 12.5 4.5 4.5L19 7.5"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            ) : null}
            {pathname === "/availability" ? (
              <button
                type="button"
                className="hl-dep-iconbtn"
                aria-label="Add availability"
                onClick={() => dispatchDeputyEvent("harbourline:availability-add")}
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            ) : null}
            <Link href="/notifications" className="hl-dep-iconbtn" aria-label="Notifications">
              <BellIcon />
              {unreadCount > 0 ? (
                <span className="hl-notify-badge" data-testid="notification-badge">
                  {unreadCount}
                </span>
              ) : null}
            </Link>
            <button
              type="button"
              className="hl-dep-avatar-btn"
              aria-label="Account menu"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {initials || "h"}
            </button>
          </div>
        </header>
      ) : (
      <header className="hl-app-header">
        <Link className="hl-brand" href="/home">
          <span className="hl-brand-mark" aria-hidden="true">
            h
          </span>
          harbourline
          <span className="hl-brand-sub">{businessName}</span>
        </Link>

        <nav className="hl-desktop-nav" aria-label="Primary navigation">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="hl-nav-link"
                aria-current={active ? "page" : undefined}
              >
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="hl-header-actions">
          {isMobile ? (
            <Link href="/notifications" className="hl-notify-btn" aria-label="Notifications">
              <BellIcon />
              {unreadCount > 0 ? (
                <span className="hl-notify-badge" data-testid="notification-badge">
                  {unreadCount}
                </span>
              ) : null}
            </Link>
          ) : (
            <div className="hl-notify-wrap" ref={notifyContainerRef}>
              <button
                ref={notifyTriggerRef}
                type="button"
                className="hl-notify-btn"
                aria-label="Notifications"
                aria-haspopup="dialog"
                aria-expanded={notifyOpen}
                onClick={toggleNotifications}
              >
                <BellIcon />
                {unreadCount > 0 ? (
                  <span className="hl-notify-badge" data-testid="notification-badge">
                    {unreadCount}
                  </span>
                ) : null}
              </button>
              {notifyOpen ? (
                <div
                  ref={notifyPopoverRef}
                  className="hl-notify-popover"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Notifications"
                  tabIndex={-1}
                  data-testid="notifications-popover"
                >
                  <div className="hl-notify-popover-title">Notifications</div>
                  {notifications.length === 0 ? (
                    <div className="hl-notify-item">
                      <span>No notifications</span>
                    </div>
                  ) : (
                    notifications.map((item) => (
                      <div
                        key={item.id}
                        className="hl-notify-item"
                        data-testid="notification-item"
                        data-notification-id={item.id}
                      >
                        <strong>{item.title}</strong>
                        <span>{item.body}</span>
                        <time dateTime={item.createdAt}>{formatNotificationTime(item.createdAt, timezone)}</time>
                      </div>
                    ))
                  )}
                </div>
              ) : null}
            </div>
          )}
          <div ref={menuContainerRef}>
            <button
              type="button"
              className="hl-account-trigger"
              aria-label="Account menu"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span className="hl-avatar" aria-hidden="true">
                {initials || "h"}
              </span>
              <span className="hl-account-name">{displayName}</span>
            </button>
            {menuOpen ? (
              <div className="hl-account-menu" aria-label="Account menu">
                <div className="hl-account-meta">{user.email}</div>
                <Link className="hl-account-item" href="/profile" onClick={() => setMenuOpen(false)}>
                  Profile
                </Link>
                <Link className="hl-account-item" href="/calendar" onClick={() => setMenuOpen(false)}>
                  Calendar
                </Link>
                <Link className="hl-account-item" href="/availability" onClick={() => setMenuOpen(false)}>
                  Availability
                </Link>
                <Link className="hl-account-item" href="/leave" onClick={() => setMenuOpen(false)}>
                  Leave
                </Link>
                <Link className="hl-account-item" href="/payroll" onClick={() => setMenuOpen(false)}>
                  Payroll
                </Link>
                <Link className="hl-account-item" href="/preferences" onClick={() => setMenuOpen(false)}>
                  Preferences
                </Link>
                {isManager ? (
                  <>
                    <Link className="hl-account-item" href="/pay-categories" onClick={() => setMenuOpen(false)}>
                      Pay Categories
                    </Link>
                    <Link className="hl-account-item" href="/staff" onClick={() => setMenuOpen(false)}>
                      Staff
                    </Link>
                    <Link className="hl-account-item" href="/settings" onClick={() => setMenuOpen(false)}>
                      Settings
                    </Link>
                  </>
                ) : null}
                <button type="button" className="hl-account-item" onClick={handleLogout}>
                  Log out
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </header>
      )}

      {deputyMobile && menuOpen ? (
        <div
          className="hl-dep-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Account menu"
          data-testid="deputy-account-drawer"
        >
          <button
            type="button"
            className="hl-dep-drawer-close"
            aria-label="Close account menu"
            onClick={() => setMenuOpen(false)}
          >
            ✕
          </button>
          <Link
            href="/profile"
            className="hl-dep-drawer-profile"
            aria-label="Profile"
            onClick={() => setMenuOpen(false)}
          >
            <span className="hl-dep-drawer-avatar" aria-hidden="true">
              {initials || "h"}
            </span>
            <span className="hl-dep-drawer-profile-copy">
              <strong>{displayName.toUpperCase()}</strong>
              <span>
                {user.email} <span aria-hidden="true">▾</span>
              </span>
            </span>
          </Link>
          <div className="hl-dep-drawer-divider" />
          <section aria-labelledby="deputy-businesses-title">
            <h2 id="deputy-businesses-title" className="hl-dep-drawer-micro">
              Businesses
            </h2>
            <div className="hl-dep-business-pill">
              <span className="hl-dep-business-icon" aria-hidden="true">
                🏬
              </span>
              <span>{businessName}</span>
            </div>
          </section>
          <section aria-labelledby="deputy-options-title">
            <h2 id="deputy-options-title" className="hl-dep-drawer-micro">
              Options
            </h2>
            {isManager ? (
              <>
                <Link
                  href="/preferences"
                  className="hl-dep-drawer-option"
                  onClick={() => setMenuOpen(false)}
                >
                  <span aria-hidden="true">⚙</span> Preferences
                </Link>
                <Link
                  href="/payroll"
                  className="hl-dep-drawer-option"
                  onClick={() => setMenuOpen(false)}
                >
                  <span aria-hidden="true">💳</span> Payroll
                </Link>
                <Link
                  href="/pay-categories"
                  className="hl-dep-drawer-option"
                  onClick={() => setMenuOpen(false)}
                >
                  <span aria-hidden="true">🏷</span> Pay Categories
                </Link>
                <Link
                  href="/staff"
                  className="hl-dep-drawer-option"
                  onClick={() => setMenuOpen(false)}
                >
                  <span aria-hidden="true">👥</span> Staff
                </Link>
                <Link
                  href="/settings"
                  className="hl-dep-drawer-option"
                  onClick={() => setMenuOpen(false)}
                >
                  <span aria-hidden="true">🔧</span> Settings
                </Link>
                <Link
                  href="/leave"
                  className="hl-dep-drawer-option"
                  onClick={() => setMenuOpen(false)}
                >
                  <span aria-hidden="true">🌴</span> Leave
                </Link>
                <Link
                  href="/availability"
                  className="hl-dep-drawer-option"
                  onClick={() => setMenuOpen(false)}
                >
                  <span aria-hidden="true">🗓</span> Availability
                </Link>
                <Link
                  href="/calendar"
                  className="hl-dep-drawer-option"
                  onClick={() => setMenuOpen(false)}
                >
                  <span aria-hidden="true">📅</span> Calendar
                </Link>
                <button type="button" className="hl-dep-drawer-option" onClick={handleLogout}>
                  <span aria-hidden="true">🚪</span> Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/preferences"
                  className="hl-dep-drawer-option"
                  onClick={() => setMenuOpen(false)}
                >
                  <span aria-hidden="true">⚙</span> Preferences
                </Link>
                <Link
                  href="/payroll"
                  className="hl-dep-drawer-option"
                  onClick={() => setMenuOpen(false)}
                >
                  <span aria-hidden="true">💳</span> Payroll
                </Link>
                <button
                  type="button"
                  className="hl-dep-drawer-option"
                  onClick={() => setMenuOpen(false)}
                >
                  <span aria-hidden="true">🎁</span> Refer and earn $100
                </button>
                <button type="button" className="hl-dep-drawer-option" onClick={handleLogout}>
                  <span aria-hidden="true">🚪</span> Log out
                </button>
              </>
            )}
          </section>
        </div>
      ) : null}

      {!isOnline ? (
        <div className="hl-offline-banner" role="status" data-testid="offline-banner">
          You are offline. Cached schedule and timesheet data is available read-only; changes
          require an online connection.
        </div>
      ) : null}

      <main className="hl-main" aria-hidden={menuOpen ? "true" : undefined}>
        {children}
      </main>

      <nav className="hl-mobile-nav" aria-label="Mobile navigation">
        {MOBILE_NAV.map((item) => {
          const active = pathname === item.href;
          const useFilled = deputyMobile && active;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="hl-mobile-nav-link"
              aria-current={active ? "page" : undefined}
            >
              <span className={useFilled ? "hl-dep-nav-icon-filled" : undefined}>
                <MobileIcon kind={item.icon} />
              </span>
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
