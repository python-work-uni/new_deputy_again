import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { listUpcomingShiftsForUser } from "@/lib/schedule-store";
import { addDays, formatTime12h, todayInTimezone, weekBounds } from "@/lib/rostering";
import { getBusinessSettings } from "@/lib/store";

export const metadata = { title: "Upcoming shifts" };

function dayLabel(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  })
    .format(new Date(Date.UTC(year, month - 1, day)))
    .replace(",", "");
}

function durationText(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours} hrs ${mins} mins`;
}

export default async function UpcomingShiftsPage() {
  const user = await requirePageUser();
  const settings = await getBusinessSettings();
  const timezone = settings.timezone || "Australia/Sydney";
  const today = todayInTimezone(timezone);
  const shifts = await listUpcomingShiftsForUser(user.id, today);
  const thisWeekStart = weekBounds(today, "monday").startDate;
  const nextWeekStart = addDays(thisWeekStart, 7);
  const groups = new Map<string, typeof shifts>();
  for (const shift of shifts) {
    const key =
      shift.date <= addDays(thisWeekStart, 6)
        ? "This week"
        : shift.date <= addDays(nextWeekStart, 6)
          ? "Next week"
          : `Week of ${dayLabel(weekBounds(shift.date, "monday").startDate)}`;
    const list = groups.get(key) ?? [];
    list.push(shift);
    groups.set(key, list);
  }

  return (
    <div className="hl-page dep-subpage" data-testid="deputy-upcoming">
      <div className="hl-page-head dep-desktop-only">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Roster</span>
          <h1>Upcoming shifts</h1>
          <p className="hl-subtitle">Your published shifts, grouped by week.</p>
        </div>
      </div>

      {shifts.length === 0 ? (
        <p className="dep-empty-note">No upcoming shifts are scheduled yet.</p>
      ) : (
        Array.from(groups.entries()).map(([label, list]) => {
          const totalMinutes = list.reduce((sum, shift) => sum + shift.durationMinutes, 0);
          return (
            <section
              key={label}
              className="dep-week-card"
              aria-labelledby={`upcoming-${label.replace(/\s+/g, "-").toLowerCase()}`}
            >
              <div className="dep-week-card-head">
                <h2 id={`upcoming-${label.replace(/\s+/g, "-").toLowerCase()}`}>{label}</h2>
                <span>{durationText(totalMinutes)}</span>
              </div>
              <div className="dep-week-card-divider" />
              <ul className="dep-shift-list">
                {list.map((shift) => (
                  <li key={shift.id}>
                    <Link
                      href={`/shifts/${shift.id}`}
                      className="dep-shift-list-row"
                      data-testid="upcoming-shift-row"
                      data-shift-id={shift.id}
                    >
                      <span className="dep-shift-list-copy">
                        <strong>
                          {dayLabel(shift.date)}, {formatTime12h(shift.startTime)} –{" "}
                          {formatTime12h(shift.endTime)}
                        </strong>
                        <span>
                          {shift.areaName} · {shift.locationName}
                        </span>
                      </span>
                      <span className="dep-row-chevron" aria-hidden="true">
                        ›
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
