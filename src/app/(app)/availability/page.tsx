import { AvailabilityClient } from "@/components/AvailabilityClient";
import { requirePageUser } from "@/lib/auth";
import { getAvailability } from "@/lib/availability-store";
import { getBusinessSettings } from "@/lib/store";
import { DeputyAvailability } from "@/components/DeputyAvailability";
import { MobileEmployeeSwitch } from "@/components/MobileEmployeeSwitch";

export const metadata = { title: "Availability" };

export default async function AvailabilityPage() {
  const user = await requirePageUser();
  const availability = await getAvailability(user.id);
  const settings = await getBusinessSettings();

  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Availability</span>
          <h1>Availability</h1>
          <p className="hl-subtitle">Set your usual weekly availability and date-specific unavailable days.</p>
        </div>
      </div>
      <MobileEmployeeSwitch
        role={user.role}
        mobile={
          <DeputyAvailability
            initialAvailability={availability}
            businessName={settings.businessName}
            timezone={settings.timezone || "Australia/Sydney"}
          />
        }
      >
        <AvailabilityClient role={user.role} initialAvailability={availability} />
      </MobileEmployeeSwitch>
    </div>
  );
}
