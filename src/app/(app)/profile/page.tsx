import { ProfileClient } from "@/components/ProfileClient";
import { requirePageUser } from "@/lib/auth";
import { getStaffById } from "@/lib/store";
import { notFound } from "next/navigation";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requirePageUser();
  const profile = await getStaffById(user.id);
  if (!profile) notFound();

  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Account</span>
          <h1>Profile</h1>
          <p className="hl-subtitle">Manage your preferred name, contact details and password.</p>
        </div>
      </div>
      <ProfileClient initialProfile={profile} />
    </div>
  );
}
