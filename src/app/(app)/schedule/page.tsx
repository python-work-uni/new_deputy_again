import { requirePageUser } from "@/lib/auth";

export const metadata = { title: "Schedule" };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default async function SchedulePage() {
  const user = await requirePageUser();
  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Rostering</span>
          <h1>Schedule</h1>
          <p className="hl-subtitle">
            {user.role === "manager" ? "Week by area roster overview." : "Published team and personal shifts."}
          </p>
        </div>
        <span className="hl-pill hl-pill-neutral">Week by Area</span>
      </div>

      <section className="hl-card" aria-labelledby="schedule-week-title">
        <h2 id="schedule-week-title" className="hl-card-title">
          This week
        </h2>
        <div className="hl-week-grid">
          {DAYS.map((day, index) => (
            <div className="hl-week-day" key={day}>
              <span className="hl-week-day-label">{day}</span>
              {index === 0 || index === 2 ? (
                <div className="hl-shift-sample">
                  <strong>Floor Lead</strong>
                  <span className="hl-meta">9:00 am – 5:00 pm</span>
                </div>
              ) : (
                <span className="hl-meta hl-muted">Open</span>
              )}
            </div>
          ))}
        </div>
        <p className="hl-meta hl-muted">
          Shift creation, conflicts, open shifts and publishing arrive in Phase 2. This shell is ready for the
          Week-by-Area grid and the legend: empty, published, draft, open, warning, leave and unavailable.
        </p>
      </section>
    </div>
  );
}
