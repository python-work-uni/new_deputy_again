import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { getDashboardForUser } from "@/lib/dashboard-store";
import { listUpcomingShiftsForUser } from "@/lib/schedule-store";
import { formatTime12h, todayInTimezone } from "@/lib/rostering";
import { getBusinessSettings, getStaffById } from "@/lib/store";
import { ManagerHomeClock } from "@/components/ManagerHomeClock";
import { EmployeeClockCard } from "@/components/EmployeeClockCard";
import { DeputyFestive } from "@/components/DeputyFestive";

export const metadata = { title: "Home" };

function formatHours(minutes: number): string {
  const safe = Math.max(0, Math.floor(minutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${hours}h ${String(mins).padStart(2, "0")}m`;
}

function formatAud(cents: number): string {
  return `$${(Math.max(0, Math.trunc(cents)) / 100).toFixed(2)}`;
}

function formatShiftDay(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  })
    .format(dt)
    .replace(/,/g, "");
}

function Stat({
  testId,
  label,
  value,
  minutes,
  cents,
}: {
  testId: string;
  label: string;
  value: string;
  minutes?: number;
  cents?: number;
}) {
  if (minutes !== undefined) {
    return (
      <div className="hl-dash-stat">
        <span className="hl-stat-label">{label}</span>
        <span
          className="hl-dash-stat-value"
          data-testid={testId}
          data-minutes={String(minutes)}
        >
          {value}
        </span>
      </div>
    );
  }
  if (cents !== undefined) {
    return (
      <div className="hl-dash-stat">
        <span className="hl-stat-label">{label}</span>
        <span className="hl-dash-stat-value" data-testid={testId} data-cents={String(cents)}>
          {value}
        </span>
      </div>
    );
  }
  return (
    <div className="hl-dash-stat">
      <span className="hl-stat-label">{label}</span>
      <span className="hl-dash-stat-value" data-testid={testId}>
        {value}
      </span>
    </div>
  );
}

function UpcomingShifts({
  shifts,
}: {
  shifts: Awaited<ReturnType<typeof listUpcomingShiftsForUser>>;
}) {
  return (
    <section
      className="hl-card hl-dep-shifts-card"
      aria-labelledby="home-upcoming-shifts-title"
      data-testid="upcoming-shifts"
    >
      <div className="hl-dep-card-head">
        <span className="hl-dep-card-badge hl-dep-badge-shifts" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
            <path d="M3.5 9.5h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </span>
        <h2 id="home-upcoming-shifts-title" className="hl-card-title hl-dep-card-title">
          <span className="hl-dep-desktop-only">Upcoming shifts</span>
          <span className="hl-dep-mobile-only">Shifts</span>
        </h2>
      </div>
      <div className="hl-dep-card-divider" aria-hidden="true" />
      {shifts.length === 0 ? (
        <p className="hl-meta hl-muted">No published shifts are scheduled from today onward.</p>
      ) : (
        <ul className="hl-list hl-dep-upcoming-list">
          {shifts.map((shift) => (
            <li
              key={shift.id}
              className="hl-list-row hl-dep-upcoming-item"
              data-testid="upcoming-shift"
              data-shift-id={shift.id}
            >
              <Link href={`/shifts/${shift.id}`} className="hl-dep-upcoming-link">
                <span className="hl-dep-upcoming-copy">
                  <strong>
                    {formatShiftDay(shift.date)}, {formatTime12h(shift.startTime)} –{" "}
                    {formatTime12h(shift.endTime)}
                  </strong>
                  <span className="hl-meta">
                    {shift.areaName} · {shift.locationName}
                  </span>
                </span>
                <span className="hl-dep-row-chevron" aria-hidden="true">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="hl-dep-card-divider hl-dep-mobile-only" aria-hidden="true" />
      <nav className="hl-dep-shift-links hl-dep-mobile-only" aria-label="Shift shortcuts">
        <Link href="/upcoming" className="hl-dep-shift-link">
          All upcoming Shifts
          <span className="hl-dep-count-badge" aria-hidden="true">
            {shifts.length}
          </span>
        </Link>
        <Link href="/available" className="hl-dep-shift-link">
          Available Shifts
        </Link>
        <Link href="/timesheets" className="hl-dep-shift-link">
          Timesheets
        </Link>
      </nav>
    </section>
  );
}

export default async function HomePage() {
  const user = await requirePageUser();
  const profile = await getStaffById(user.id);
  const settings = await getBusinessSettings();
  const displayName = profile?.preferredName || profile?.firstName || "there";
  const timezone = settings.timezone || "Australia/Sydney";
  const today = todayInTimezone(timezone);
  const upcoming = await listUpcomingShiftsForUser(user.id, today);
  const dashboard = await getDashboardForUser({ id: user.id, role: user.role });

  if (dashboard.role === "manager") {
    const m = dashboard.manager;
    return (
      <div className="hl-page hl-dep-home hl-dep-manager-home" data-testid="manager-dashboard">
        <div className="hl-page-head">
          <div className="hl-page-head-copy">
            <span className="hl-page-kicker">{settings.businessName}</span>
            <h1>Home</h1>
            <p className="hl-subtitle">
              Welcome back, {displayName}. Here is your team&apos;s day at a glance.
            </p>
          </div>
          <span className="hl-pill hl-pill-approved">Signed in</span>
        </div>

        <div className="hl-dep-only-mobile">
          <DeputyFestive />
        </div>

        <section className="hl-card" aria-labelledby="manager-today-title">
          <h2 id="manager-today-title" className="hl-card-title">
            Today · {dashboard.today}
          </h2>
          <div className="hl-dash-grid">
            <Stat testId="dashboard-onshift-count" label="On shift now" value={String(m.onShiftToday)} />
            <Stat
              testId="dashboard-scheduled-count"
              label="Scheduled today"
              value={String(m.scheduledToday)}
            />
            <Stat
              testId="dashboard-open-shifts-count"
              label="Open shifts"
              value={String(m.openShifts)}
            />
          </div>
        </section>

        <div className="hl-grid">
          <section className="hl-card" aria-labelledby="manager-week-title">
            <h2 id="manager-week-title" className="hl-card-title">
              This week · {dashboard.weekStart} to {dashboard.weekEnd}
            </h2>
            <div className="hl-dash-grid">
              <Stat
                testId="dashboard-week-hours"
                label="Scheduled hours"
                value={formatHours(m.week.scheduledMinutes)}
                minutes={m.week.scheduledMinutes}
              />
              <Stat
                testId="dashboard-labour-cost"
                label="Labour cost (estimate)"
                value={formatAud(m.week.labourCostCents)}
                cents={m.week.labourCostCents}
              />
              <Stat
                testId="dashboard-published-shifts"
                label="Published shifts"
                value={String(m.week.publishedShiftCount)}
              />
            </div>
            <p className="hl-meta hl-muted">
              Labour cost = published payable hours × employee base rate; payroll amounts are
              estimates only.
            </p>
          </section>

          <section className="hl-card" aria-labelledby="manager-pending-title">
            <h2 id="manager-pending-title" className="hl-card-title">
              Pending approvals
            </h2>
            <div className="hl-dash-grid">
              <Stat
                testId="dashboard-pending-leave"
                label="Leave"
                value={String(m.pendingApprovals.leave)}
              />
              <Stat
                testId="dashboard-pending-offers"
                label="Offers"
                value={String(m.pendingApprovals.offers)}
              />
              <Stat
                testId="dashboard-pending-swaps"
                label="Swaps"
                value={String(m.pendingApprovals.swaps)}
              />
              <Stat
                testId="dashboard-pending-timesheets"
                label="Timesheets"
                value={String(m.pendingApprovals.timesheets)}
              />
              <Stat
                testId="dashboard-pending-total"
                label="Total"
                value={String(m.pendingApprovals.total)}
              />
            </div>
          </section>
        </div>

        <section className="hl-card" aria-labelledby="manager-quick-links-title">
          <h2 id="manager-quick-links-title" className="hl-card-title">
            Quick links
          </h2>
          <nav
            className="hl-dash-links"
            aria-label="Dashboard quick links"
            data-testid="dashboard-quick-links"
          >
            <Link href="/schedule" className="hl-btn hl-btn-secondary">
              Schedule
            </Link>
            <Link href="/timesheets" className="hl-btn hl-btn-secondary">
              Timesheets
            </Link>
            <Link href="/payroll" className="hl-btn hl-btn-secondary">
              Payroll
            </Link>
            <Link href="/leave" className="hl-btn hl-btn-secondary">
              Leave
            </Link>
            <Link href="/team" className="hl-btn hl-btn-secondary">
              Team
            </Link>
          </nav>
        </section>

        <nav
          className="hl-dep-manager-shortcuts hl-dep-only-mobile"
          aria-label="Manager shortcuts"
        >
          <Link href="/payroll" className="hl-dep-shortcut">
            <span className="hl-dep-card-badge hl-dep-badge-pay" aria-hidden="true">
              $
            </span>
            <strong>Pay</strong>
          </Link>
          <Link href="/leave" className="hl-dep-shortcut">
            <span className="hl-dep-card-badge hl-dep-badge-timeoff" aria-hidden="true">
              ☂
            </span>
            <strong>Leave</strong>
          </Link>
          <Link href="/availability" className="hl-dep-shortcut">
            <span className="hl-dep-card-badge hl-dep-badge-shifts" aria-hidden="true">
              ◷
            </span>
            <strong>Availability</strong>
          </Link>
          <Link href="/staff" className="hl-dep-shortcut">
            <span className="hl-dep-card-badge hl-dep-badge-shifts" aria-hidden="true">
              👥
            </span>
            <strong>Staff</strong>
          </Link>
          <Link href="/settings" className="hl-dep-shortcut">
            <span className="hl-dep-card-badge hl-dep-badge-tasks" aria-hidden="true">
              ⚙
            </span>
            <strong>Settings</strong>
          </Link>
          <Link href="/timesheets" className="hl-dep-shortcut">
            <span className="hl-dep-card-badge hl-dep-badge-tasks" aria-hidden="true">
              ✓
            </span>
            <strong>My tasks</strong>
          </Link>
        </nav>

        <ManagerHomeClock timezone={timezone} />
        <UpcomingShifts shifts={upcoming} />
      </div>
    );
  }

  const e = dashboard.employee;
  return (
    <div className="hl-page hl-dep-home" data-testid="employee-dashboard">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">{settings.businessName}</span>
          <h1>Home</h1>
          <p className="hl-subtitle">
            Welcome back, {displayName}. Here is your week at a glance.
          </p>
        </div>
        <span className="hl-pill hl-pill-approved">Signed in</span>
      </div>

      <DeputyFestive />

      <EmployeeClockCard timezone={timezone} />

      <UpcomingShifts shifts={upcoming} />

      <div className="hl-grid hl-dep-stats-grid">
        <section className="hl-card hl-dep-week-card" aria-labelledby="employee-week-title">
          <h2 id="employee-week-title" className="hl-card-title">
            This week · {dashboard.weekStart} to {dashboard.weekEnd}
          </h2>
          <div className="hl-dash-grid">
            <Stat
              testId="dashboard-employee-week-scheduled"
              label="Scheduled hours"
              value={formatHours(e.week.scheduledMinutes)}
              minutes={e.week.scheduledMinutes}
            />
            <Stat
              testId="dashboard-employee-week-worked"
              label="Worked hours"
              value={formatHours(e.week.workedMinutes)}
              minutes={e.week.workedMinutes}
            />
          </div>
        </section>

        <section className="hl-card hl-dep-pending-card" aria-labelledby="employee-pending-title">
          <h2 id="employee-pending-title" className="hl-card-title">
            Pending actions
          </h2>
          <div className="hl-dash-grid">
            <Stat
              testId="dashboard-employee-pending-timesheets"
              label="Timesheets"
              value={String(e.pendingActions.timesheets)}
            />
            <Stat
              testId="dashboard-employee-pending-leave"
              label="Leave"
              value={String(e.pendingActions.leave)}
            />
            <Stat
              testId="dashboard-employee-pending-offers"
              label="Offers"
              value={String(e.pendingActions.offers)}
            />
            <Stat
              testId="dashboard-employee-pending-swaps"
              label="Swaps"
              value={String(e.pendingActions.swaps)}
            />
            <Stat
              testId="dashboard-employee-pending-notifications"
              label="Notifications"
              value={String(e.pendingActions.notifications)}
            />
            <Stat
              testId="dashboard-employee-pending-total"
              label="Total"
              value={String(e.pendingActions.total)}
            />
          </div>
        </section>
      </div>

      <section className="hl-card hl-dep-linkcard hl-dep-only-mobile" aria-labelledby="home-pay-title">
        <div className="hl-dep-card-head">
          <span className="hl-dep-card-badge hl-dep-badge-pay" aria-hidden="true">
            $
          </span>
          <h2 id="home-pay-title" className="hl-card-title hl-dep-card-title">
            Pay
          </h2>
        </div>
        <div className="hl-dep-card-divider" aria-hidden="true" />
        <p className="hl-dep-muted-row">No payslips in the last year</p>
        <div className="hl-dep-card-divider" aria-hidden="true" />
        <Link href="/payroll" className="hl-dep-linkrow">
          Pay history
        </Link>
      </section>

      <section
        className="hl-card hl-dep-linkcard hl-dep-only-mobile"
        aria-labelledby="home-timeoff-title"
      >
        <div className="hl-dep-card-head">
          <span className="hl-dep-card-badge hl-dep-badge-timeoff" aria-hidden="true">
            ☂
          </span>
          <h2 id="home-timeoff-title" className="hl-card-title hl-dep-card-title">
            Time off
          </h2>
        </div>
        <div className="hl-dep-card-divider" aria-hidden="true" />
        <Link href="/leave" className="hl-dep-linkrow">
          Leave
        </Link>
        <Link href="/availability" className="hl-dep-linkrow">
          Availability
        </Link>
      </section>

      <section
        className="hl-card hl-dep-linkcard hl-dep-only-mobile"
        aria-labelledby="home-tasks-title"
      >
        <div className="hl-dep-card-head">
          <span className="hl-dep-card-badge hl-dep-badge-tasks" aria-hidden="true">
            ✓
          </span>
          <h2 id="home-tasks-title" className="hl-card-title hl-dep-card-title">
            Tasks
          </h2>
        </div>
        <div className="hl-dep-card-divider" aria-hidden="true" />
        <Link href="/timesheets" className="hl-dep-linkrow">
          My tasks
        </Link>
        <Link href="/leave" className="hl-dep-linkrow">
          Assigned tasks
        </Link>
        <Link href="/schedule" className="hl-dep-linkrow">
          Shift tasks
        </Link>
      </section>
    </div>
  );
}
