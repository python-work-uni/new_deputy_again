import { NotificationsClient } from "@/components/NotificationsClient";
import { requirePageUser } from "@/lib/auth";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  await requirePageUser();

  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Inbox</span>
          <h1>Notifications</h1>
          <p className="hl-subtitle">Your latest roster, leave, offer and swap updates.</p>
        </div>
      </div>
      <NotificationsClient />
    </div>
  );
}
