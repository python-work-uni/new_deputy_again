import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { listOpenShiftsForUser } from "@/lib/schedule-store";
import { formatTime12h } from "@/lib/rostering";
import { getBusinessSettings } from "@/lib/store";

export const metadata = { title: "Available shifts" };

function dayLabel(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "short",
  })
    .format(new Date(Date.UTC(year, month - 1, day)))
    .replace(",", "");
}

export default async function AvailableShiftsPage() {
  const user = await requirePageUser();
  const settings = await getBusinessSettings();
  const timezone = settings.timezone || "Australia/Sydney";
  const data = await listOpenShiftsForUser(user, {});
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const shifts = data.openShifts.filter((shift) => shift.date >= today);
  const requestByShift = new Map(data.myRequests.map((request) => [request.shiftId, request.status]));

  return (
    <div className="hl-page dep-subpage" data-testid="deputy-available">
      <div className="hl-page-head dep-desktop-only">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Roster</span>
          <h1>Available shifts</h1>
          <p className="hl-subtitle">Open shifts at {settings.businessName} you can request.</p>
        </div>
      </div>

      {shifts.length === 0 ? (
        <p className="dep-empty-note">No available shifts right now.</p>
      ) : (
        <div className="dep-available-list">
          {shifts.map((shift, index) => {
            const previous = index > 0 ? shifts[index - 1].date : "";
            const showNextWeekLabel = previous !== "" && previous <= today && shift.date > today;
            const status = requestByShift.get(shift.id);
            return (
              <div key={shift.id} className="dep-available-group">
                {showNextWeekLabel ? <p className="dep-section-label">Next week</p> : null}
                <Link
                  href={`/shifts/${shift.id}`}
                  className="dep-available-card"
                  data-testid="available-shift"
                  data-shift-id={shift.id}
                >
                  <div className="dep-available-card-head">
                    <h2>{dayLabel(shift.date)}</h2>
                  </div>
                  <div className="dep-week-card-divider" />
                  <div className="dep-available-card-body">
                    <strong>
                      {formatTime12h(shift.startTime)} – {formatTime12h(shift.endTime)}
                    </strong>
                    <span>
                      {shift.areaName} · {shift.locationName}
                    </span>
                    {status === "pending" ? (
                      <span className="dep-status-pill dep-status-requested">● Requested</span>
                    ) : status === "approved" ? (
                      <span className="dep-status-pill dep-status-approved">● Approved</span>
                    ) : (
                      <span className="dep-status-pill dep-status-open">● Available</span>
                    )}
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
