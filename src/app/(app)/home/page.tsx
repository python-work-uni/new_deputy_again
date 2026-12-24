import { requirePageUser } from "@/lib/auth";
import { getBusinessSettings, getStaffById } from "@/lib/store";

export const metadata = { title: "Home" };

export default async function HomePage() {
  const user = await requirePageUser();
  const profile = getStaffById(user.id);
  const settings = getBusinessSettings();
  const displayName = profile?.preferredName || profile?.firstName || "there";
  const isManager = user.role === "manager";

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
          <p className="hl-meta hl-muted">Schedule and clock actions will be wired in the next phases.</p>
        </section>

        <section className="hl-card" aria-labelledby="home-upcoming-title">
          <h2 id="home-upcoming-title" className="hl-card-title">
            Upcoming
          </h2>
          <div className="hl-row">
            <span className="hl-pill hl-pill-neutral">Draft</span>
            <span className="hl-meta">No published shifts yet</span>
          </div>
          <p className="hl-meta hl-muted">
            {isManager
              ? "Build and publish the roster from Schedule when Phase 2 lands."
              : "Your published shifts will appear here once the roster is published."}
          </p>
        </section>

        <section className="hl-card" aria-labelledby="home-tasks-title">
          <h2 id="home-tasks-title" className="hl-card-title">
            Pending tasks
          </h2>
          <div className="hl-row">
            <span className="hl-pill hl-pill-pending">0 awaiting review</span>
          </div>
          <p className="hl-meta hl-muted">Timesheets, leave and swap approvals appear here as modules come online.</p>
        </section>
      </div>
    </div>
  );
}
