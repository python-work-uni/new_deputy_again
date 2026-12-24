import { requirePageUser } from "@/lib/auth";

export const metadata = { title: "Timesheets" };

export default async function TimesheetsPage() {
  const user = await requirePageUser();
  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Time tracking</span>
          <h1>Timesheets</h1>
          <p className="hl-subtitle">
            {user.role === "manager" ? "Review and approve team timesheets." : "Your weekly hours and status."}
          </p>
        </div>
      </div>
      <div className="hl-grid">
        <section className="hl-card" aria-labelledby="timesheet-week-title">
          <h2 id="timesheet-week-title" className="hl-card-title">
            This week
          </h2>
          <div className="hl-row">
            <span className="hl-pill hl-pill-pending">Pending</span>
            <span className="hl-meta">0.0 payable hours</span>
          </div>
          <p className="hl-meta hl-muted">Clock in/out and break capture arrive in Phase 3.</p>
        </section>
        <section className="hl-card" aria-labelledby="timesheet-approved-title">
          <h2 id="timesheet-approved-title" className="hl-card-title">
            Last approved
          </h2>
          <div className="hl-row">
            <span className="hl-pill hl-pill-approved">Approved</span>
            <span className="hl-meta">On time</span>
          </div>
          <p className="hl-meta hl-muted">Approved entries will be grouped by week with totals and variance.</p>
        </section>
      </div>
    </div>
  );
}
