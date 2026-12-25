import { requirePageUser } from "@/lib/auth";
import { PreferencesClient } from "@/components/PreferencesClient";

export const metadata = { title: "Preferences" };

export default async function PreferencesPage() {
  await requirePageUser();

  return (
    <div className="hl-page dep-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Account</span>
          <h1>Preferences</h1>
          <p className="hl-subtitle">
            Theme, time zone display and festive home decorations for your mobile app.
          </p>
        </div>
      </div>
      <PreferencesClient />
    </div>
  );
}
