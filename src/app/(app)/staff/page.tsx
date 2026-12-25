import { StaffClient } from "@/components/StaffClient";
import { requireManagerPage } from "@/lib/auth";
import { listAreas, listLocations, listStaff } from "@/lib/store";

export const metadata = { title: "Staff" };

export default async function StaffPage() {
  await requireManagerPage();
  const staff = await listStaff();
  const locations = await listLocations();
  const areas = await listAreas();

  return <StaffClient initialStaff={staff} initialLocations={locations} initialAreas={areas} />;
}
