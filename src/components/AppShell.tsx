"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

export interface ShellUser {
  id: number;
  email: string;
  role: "manager" | "employee";
  firstName: string;
  lastName: string;
  preferredName: string;
}

const BASE_NAV = [
  { name: "Home", href: "/home" },
  { name: "Schedule", href: "/schedule" },
  { name: "Timesheets", href: "/timesheets" },
  { name: "Team", href: "/team" },
] as const;

const MANAGER_NAV = [
  { name: "Payroll", href: "/payroll" },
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
  children,
}: {
  user: ShellUser;
  businessName: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const isManager = user.role === "manager";
  const displayName = user.preferredName || user.firstName || user.email;
  const initials = `${(user.firstName || user.email).slice(0, 1)}${(user.lastName || "").slice(0, 1)}`.toUpperCase();

  useEffect(() => {
    if (!menuOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    function handlePointerDown(event: MouseEvent) {
      if (!menuContainerRef.current?.contains(event.target as Node)) setMenuOpen(false);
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
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  const navItems = isManager ? [...BASE_NAV, ...MANAGER_NAV] : [...BASE_NAV];

  return (
    <>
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
                <Link className="hl-account-item" href="/payroll" onClick={() => setMenuOpen(false)}>
                  Payroll
                </Link>
                {isManager ? (
                  <>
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

      <main className="hl-main">{children}</main>

      <nav className="hl-mobile-nav" aria-label="Mobile navigation">
        {MOBILE_NAV.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="hl-mobile-nav-link"
              aria-current={active ? "page" : undefined}
            >
              <MobileIcon kind={item.icon} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
