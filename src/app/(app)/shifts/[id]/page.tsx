import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { getShiftById, listOpenShiftsForUser } from "@/lib/schedule-store";
import { formatTime12h } from "@/lib/rostering";
import { getBusinessSettings, listAreas, listLocations, listStaff } from "@/lib/store";
import { ShiftDetailActions } from "@/components/ShiftDetailActions";
import { ShiftDetailManagerActions } from "@/components/ShiftDetailManagerActions";

export const metadata = { title: "Shift details" };

function fullDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function durationLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

function initials(name: string | null): string {
  if (!name) return "OS";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "OS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default async function ShiftDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const user = await requirePageUser();
  const shift = await getShiftById(id);
  if (!shift) notFound();
  if (user.role !== "manager" && shift.status !== "published") notFound();
  const settings = await getBusinessSettings();
  let managerMeta: {
    locations: Array<{ id: number; name: string }>;
    areas: Array<{ id: number; name: string; colour: string }>;
    staff: Array<{
      id: number;
      role: string;
      active: boolean;
      firstName: string;
      lastName: string;
    }>;
  } | null = null;
  if (user.role === "manager") {
    const [locations, areas, staff] = await Promise.all([
      listLocations(),
      listAreas(),
      listStaff(),
    ]);
    managerMeta = {
      locations: locations.map((location) => ({ id: location.id, name: location.name })),
      areas: areas.map((area) => ({ id: area.id, name: area.name, colour: area.colour })),
      staff: staff.map((person) => ({
        id: person.id,
        role: person.role,
        active: person.active,
        firstName: person.firstName,
        lastName: person.lastName,
      })),
    };
  }
  const isOwn = shift.employeeId === user.id;
  const isOpen = shift.isOpen;
  let requested = false;
  if (isOpen && user.role === "employee") {
    const open = await listOpenShiftsForUser(user, {});
    requested = open.myRequests.some(
      (request) => request.shiftId === shift.id && request.status === "pending",
    );
  }
  const breakMinutes = shift.breakMinutes;
  const showIdentity = !isOwn || isOpen;
  const timeRange = `${formatTime12h(shift.startTime)} – ${formatTime12h(shift.endTime)}`;

  return (
    <div className="hl-page dep-shift-page">
      <div className="hl-page-head dep-desktop-only">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">{settings.businessName}</span>
          <h1>Shift details</h1>
        </div>
      </div>

      <div className="dep-shift-rows">
        {showIdentity ? (
          <div className="dep-shift-row dep-shift-identity">
            <span
              className={`dep-avatar ${isOpen ? "dep-avatar-open" : ""}`}
              aria-hidden="true"
            >
              {isOpen ? "👤" : initials(shift.employeeName)}
            </span>
            <span className="dep-shift-primary">
              {isOpen ? "Open Shift" : shift.employeeName ?? "Employee"}
            </span>
          </div>
        ) : null}

        <div className="dep-shift-row">
          <span className="dep-shift-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
              <path d="M3.5 9.5h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </span>
          <span className="dep-shift-copy">
            <strong>{fullDate(shift.date)}</strong>
            <span>
              {timeRange} <span className="dep-shift-duration">({durationLabel(shift.durationMinutes)})</span>
            </span>
          </span>
        </div>

        <Link href="/schedule" className="dep-shift-row dep-shift-link">
          <span className="dep-shift-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M4 10 5.5 4h13L20 10M4 10v9h16v-9M4 10h16M9 19v-5h6v5" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="dep-shift-copy">
            <strong>{shift.locationName}</strong>
          </span>
          <span className="dep-row-chevron" aria-hidden="true">
            ›
          </span>
        </Link>

        <div className="dep-shift-row">
          <span className="dep-shift-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M12 21s6-5.2 6-11a6 6 0 1 0-12 0c0 5.8 6 11 6 11Z" stroke="currentColor" strokeWidth="1.7" />
              <circle cx="12" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.7" />
            </svg>
          </span>
          <span className="dep-shift-copy">
            <strong>{shift.areaName}</strong>
            <span>{timeRange}</span>
          </span>
        </div>

        <div className="dep-shift-row">
          <span className="dep-shift-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M5 9h11v5a5 5 0 0 1-5 5H9a4 4 0 0 1-4-4V9ZM16 10h2a2 2 0 0 1 0 4h-2M8 4c0 1-1 1.5-1 2.5M11 4c0 1-1 1.5-1 2.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </span>
          <span className="dep-shift-copy">
            {breakMinutes > 0 ? (
              <>
                <strong>Meal Break (unpaid)</strong>
                <span>{breakMinutes} min</span>
              </>
            ) : (
              <>
                <strong>No unpaid break</strong>
                <span>0 min</span>
              </>
            )}
          </span>
        </div>

        {shift.notes ? (
          <div className="dep-shift-row">
            <span className="dep-shift-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M4 5h16v11H9l-5 4V5Z" />
              </svg>
            </span>
            <span className="dep-shift-copy dep-shift-note">
              <strong>{shift.notes}</strong>
            </span>
            <span className="dep-row-chevron" aria-hidden="true">
              ›
            </span>
          </div>
        ) : null}
      </div>

      {user.role === "employee" ? (
        <ShiftDetailActions
          shiftId={shift.id}
          isOpen={isOpen}
          initiallyRequested={requested}
          canEdit={isOwn && !isOpen}
        />
      ) : managerMeta ? (
        <ShiftDetailManagerActions
          shift={shift}
          locations={managerMeta.locations}
          areas={managerMeta.areas}
          staff={managerMeta.staff}
        />
      ) : null}
    </div>
  );
}
