import { requirePageUser } from "@/lib/auth";
import { listUpcomingShiftsForUser } from "@/lib/schedule-store";
import { formatShiftDate, formatTime12h, todayInTimezone } from "@/lib/rostering";
import { getBusinessSettings, getStaffById } from "@/lib/store";
import { ClockCard } from "@/components/ClockCard";

export const metadata = { title: "Home" };

export default async function HomePage() {
  const user = await requirePageUser();
  const profile = getStaffById(user.id);
  const settings = getBusinessSettings();
  const displayName = profile?.preferredName || profile?.firstName || "there";
  const isManager = user.role === "manager";
  const timezone = settings.timezone || "Australia/Sydney";
  const today = todayInTimezone(timezone);
  const upcoming = listUpcomingShiftsForUser(user.id, today);

  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">{settings.businessName}</span>
          <h1>Home</h1>
          <p className="hl-subtitle">
            Welcome back, {displayName}. {isManager ? "Here is your team's day at a glance." : "Here is your week at a glance."}
          </p>
        </div>
        <span className="hl-pill hl-pill-approved">Signed in</span>
      </div>

      <ClockCard timezone={timezone} />

      <div className="hl-grid">
        <section className="hl-card" aria-labelledby="home-today-title">
          <h2 id="home-today-title" className="hl-card-title">
            Today
          </h2>
          <p className="hl-card-meta">{settings.timezone} · {settings.currency} · Week starts {settings.weekStart}</p>
          <div className="hl-shift-sample">
            <strong>Guest Desk · 9:00 am – 5:00 pm</strong>
            <span className="hl-meta">Kestrel Pavilion · 30 min unpaid break</span>
          </div>
          <p className="hl-meta hl-muted">Your schedule, leave and availability live in the top navigation.</p>
        </section>

        <section className="hl-card" aria-labelledby="home-upcoming-title">
          <h2 id="home-upcoming-title" className="hl-card-title">
            Pending tasks
          </h2>
          <div className="hl-row">
            <span className="hl-pill hl-pill-pending">0 awaiting review</span>
          </div>
          <p className="hl-meta hl-muted">Timesheets and approvals appear here as modules come online.</p>
        </section>
      </div>

      <section className="hl-card" aria-labelledby="home-upcoming-shifts-title" data-testid="upcoming-shifts">
        <h2 id="home-upcoming-shifts-title" className="hl-card-title">
          Upcoming shifts
        </h2>
        {upcoming.length === 0 ? (
          <p className="hl-meta hl-muted">No published shifts are scheduled from today onward.</p>
        ) : (
          <ul className="hl-list">
            {upcoming.map((shift) => (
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
    </div>
  );
}
