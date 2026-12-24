import { requirePageUser } from "@/lib/auth";

export const metadata = { title: "Calendar" };

export default async function CalendarPage() {
  await requirePageUser();
  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">My roster</span>
          <h1>Calendar</h1>
          <p className="hl-subtitle">Your personal week view with shifts, leave and availability.</p>
        </div>
      </div>
      <section className="hl-card" aria-labelledby="calendar-title">
        <h2 id="calendar-title" className="hl-card-title">
          Personal week
        </h2>
        <div className="hl-row">
          <span className="hl-pill hl-pill-approved">0 shifts</span>
          <span className="hl-pill hl-pill-neutral">0.0 hours</span>
        </div>
        <p className="hl-meta hl-muted">
          Your published shifts, approved leave and unavailable dates will appear here in Phase 2.
        </p>
      </section>
    </div>
  );
}
