import { NotificationsClient } from "@/components/NotificationsClient";
import { requirePageUser } from "@/lib/auth";
import { getBusinessSettings } from "@/lib/store";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  await requirePageUser();
  const settings = await getBusinessSettings();

  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Inbox</span>
          <h1>Notifications</h1>
          <p className="hl-subtitle">Your latest roster, leave, offer and swap updates.</p>
        </div>
      </div>
      <NotificationsClient timezone={settings.timezone || "Australia/Sydney"} />
    </div>
  );
}
