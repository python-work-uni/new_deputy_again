import { SettingsClient } from "@/components/SettingsClient";
import { requireManagerPage } from "@/lib/auth";
import { getBusinessSettings, listAreas, listLocations } from "@/lib/store";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireManagerPage();
  const settings = await getBusinessSettings();
  const locations = await listLocations();
  const areas = await listAreas();

  return (
    <SettingsClient
      initialSettings={settings}
      initialLocations={locations}
      initialAreas={areas}
    />
  );
}
