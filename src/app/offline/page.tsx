export const metadata = {
  title: "Offline",
};

export default function OfflinePage() {
  return (
    <main className="hl-login-page">
      <section className="hl-login-card" aria-labelledby="offline-title">
        <div className="hl-login-brand">
          <span className="hl-brand">
            <span className="hl-brand-mark" aria-hidden="true">
              h
            </span>
            harbourline
          </span>
          <h1 id="offline-title">You&apos;re offline</h1>
          <p className="hl-subtitle">
            harbourline needs a connection to load schedules, timesheets and updates. Reconnect and try
            again — your saved work is safe.
          </p>
        </div>
        <p className="hl-login-hint">
          Offline read-only viewing of schedules and timesheets arrives later in the roadmap.
        </p>
        <a className="hl-btn hl-btn-primary" href="/home">
          Try again
        </a>
      </section>
    </main>
  );
}
