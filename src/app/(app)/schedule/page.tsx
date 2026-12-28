import { ScheduleClient } from "@/components/ScheduleClient";
import { requirePageUser } from "@/lib/auth";
import {
  formatsValidDate,
  todayInTimezone,
  weekBounds,
  weekdayIndexMondayFirst,
} from "@/lib/rostering";
import {
  getBusinessSettings,
  listAreas,
  listAreasWithUsage,
  listLocations,
  listStaff,
} from "@/lib/store";

export const metadata = { title: "Schedule" };

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requirePageUser();
  const params = await searchParams;
  const settings = await getBusinessSettings();
  const today = todayInTimezone(settings.timezone || "Australia/Sydney");
  const defaultWeek = weekBounds(today, "monday").startDate;
  const rawWeek = firstParam(params.weekStart).trim();
  const weekStart =
    formatsValidDate(rawWeek) && weekdayIndexMondayFirst(rawWeek) === 0 ? rawWeek : defaultWeek;
  const rawLocation = firstParam(params.locationId).trim();
  const locationId = /^[1-9]\d*$/.test(rawLocation) ? rawLocation : "";
  const locations = await listLocations();
  const managerAreas = user.role === "manager" ? await listAreasWithUsage() : null;
  const plainAreas = managerAreas ?? (await listAreas());
  const staff =
    user.role === "manager"
      ? (await listStaff()).map((person) => ({
          id: person.id,
          role: person.role,
          active: person.active,
          firstName: person.firstName,
          lastName: person.lastName,
        }))
      : [];

  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Rostering</span>
          <h1>Schedule</h1>
          <p className="hl-subtitle">
            {user.role === "manager"
              ? "Build and publish the week by area roster."
              : "Published team and personal shifts."}
          </p>
        </div>
        <span className="hl-pill hl-pill-neutral">Week by Area</span>
      </div>
      <ScheduleClient
        role={user.role}
        initialWeekStart={weekStart}
        initialLocationId={locationId}
        initialLocations={locations.map((location) => ({ id: location.id, name: location.name }))}
        initialAreas={
          managerAreas
            ? managerAreas.map((area) => ({
                id: area.id,
                name: area.name,
                colour: area.colour,
                staffCount: area.staffCount,
                shiftCount: area.shiftCount,
                clockSessionCount: area.clockSessionCount,
                timesheetEntryCount: area.timesheetEntryCount,
              }))
            : plainAreas.map((area) => ({
                id: area.id,
                name: area.name,
                colour: area.colour,
              }))
        }
        initialStaff={staff}
        timezone={settings.timezone || "Australia/Sydney"}
        businessName={settings.businessName}
      />
    </div>
  );
}
