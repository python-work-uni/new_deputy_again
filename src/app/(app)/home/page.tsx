import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { getDashboardForUser } from "@/lib/dashboard-store";
import { listUpcomingShiftsForUser } from "@/lib/schedule-store";
import { formatShiftDate, formatTime12h, todayInTimezone } from "@/lib/rostering";
import { getBusinessSettings, getStaffById } from "@/lib/store";
import { ClockCard } from "@/components/ClockCard";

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
  shifts: ReturnType<typeof listUpcomingShiftsForUser>;
}) {
  return (
    <section
      className="hl-card"
      aria-labelledby="home-upcoming-shifts-title"
      data-testid="upcoming-shifts"
    >
      <h2 id="home-upcoming-shifts-title" className="hl-card-title">
        Upcoming shifts
      </h2>
      {shifts.length === 0 ? (
        <p className="hl-meta hl-muted">No published shifts are scheduled from today onward.</p>
      ) : (
        <ul className="hl-list">
          {shifts.map((shift) => (
            <li
              key={shift.id}
              className="hl-list-row"
              data-testid="upcoming-shift"
              data-shift-id={shift.id}
            >
              <div className="hl-stack">
                <strong>{formatShiftDate(shift.date)}</strong>
                <span className="hl-meta">
                  {formatTime12h(shift.startTime)} – {formatTime12h(shift.endTime)}
                </span>
              </div>
              <span className="hl-meta">
                {shift.areaName} · {shift.locationName}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function HomePage() {
  const user = await requirePageUser();
  const profile = getStaffById(user.id);
  const settings = getBusinessSettings();
  const displayName = profile?.preferredName || profile?.firstName || "there";
  const timezone = settings.timezone || "Australia/Sydney";
  const today = todayInTimezone(timezone);
  const upcoming = listUpcomingShiftsForUser(user.id, today);
  const dashboard = getDashboardForUser({ id: user.id, role: user.role });

  if (dashboard.role === "manager") {
    const m = dashboard.manager;
    return (
      <div className="hl-page" data-testid="manager-dashboard">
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

        <ClockCard timezone={timezone} />
        <UpcomingShifts shifts={upcoming} />
      </div>
    );
  }

  const e = dashboard.employee;
  return (
    <div className="hl-page" data-testid="employee-dashboard">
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

      <ClockCard timezone={timezone} />

      <div className="hl-grid">
        <section className="hl-card" aria-labelledby="employee-week-title">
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

        <section className="hl-card" aria-labelledby="employee-pending-title">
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

      <UpcomingShifts shifts={upcoming} />
    </div>
  );
}
