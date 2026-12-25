import { StaffClient } from "@/components/StaffClient";
import { requireManagerPage } from "@/lib/auth";
import { listAreas, listLocations, listStaff } from "@/lib/store";

export const metadata = { title: "Staff" };

export default async function StaffPage() {
  await requireManagerPage();
  const staff = listStaff();
  const locations = listLocations();
  const areas = listAreas();

  return <StaffClient initialStaff={staff} initialLocations={locations} initialAreas={areas} />;
}
