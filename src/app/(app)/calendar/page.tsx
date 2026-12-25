import { CalendarClient } from "@/components/CalendarClient";
import { requirePageUser } from "@/lib/auth";
import {
  formatsValidDate,
  todayInTimezone,
  weekBounds,
  weekdayIndexMondayFirst,
} from "@/lib/rostering";
import { getBusinessSettings } from "@/lib/store";

export const metadata = { title: "Calendar" };

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function CalendarPage({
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

  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">My roster</span>
          <h1>Calendar</h1>
          <p className="hl-subtitle">Your personal week view with shifts, leave and availability.</p>
        </div>
      </div>
      <CalendarClient
        userId={user.id}
        initialWeekStart={weekStart}
        timezone={settings.timezone || "Australia/Sydney"}
      />
    </div>
  );
}
