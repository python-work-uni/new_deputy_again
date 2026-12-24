import { AvailabilityClient } from "@/components/AvailabilityClient";
import { requirePageUser } from "@/lib/auth";
import { getAvailability } from "@/lib/availability-store";

export const metadata = { title: "Availability" };

export default async function AvailabilityPage() {
  const user = await requirePageUser();
  const availability = getAvailability(user.id);

  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Availability</span>
          <h1>Availability</h1>
          <p className="hl-subtitle">Set your usual weekly availability and date-specific unavailable days.</p>
        </div>
      </div>
      <AvailabilityClient role={user.role} initialAvailability={availability} />
    </div>
  );
}
