import { requirePageUser } from "@/lib/auth";

export const metadata = { title: "Team" };

export default async function TeamPage() {
  await requirePageUser();
  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Communications</span>
          <h1>Team</h1>
          <p className="hl-subtitle">News from Kestrel Pavilion and team conversations.</p>
        </div>
      </div>
      <div className="hl-grid">
        <section className="hl-card" aria-labelledby="team-news-title">
          <h2 id="team-news-title" className="hl-card-title">
            News
          </h2>
          <p className="hl-meta hl-muted">
            Welcome to harbourline. Manager announcements will appear here newest-first in Phase 5.
          </p>
        </section>
        <section className="hl-card" aria-labelledby="team-messages-title">
          <h2 id="team-messages-title" className="hl-card-title">
            Messages
          </h2>
          <p className="hl-meta hl-muted">
            The Team channel and direct messages will be available here with unread counts and filters in Phase 5.
          </p>
        </section>
      </div>
    </div>
  );
}
