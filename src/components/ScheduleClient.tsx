"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Modal } from "@/components/Modal";
import {
  LEAVE_TYPE_LABELS,
  WEEKDAY_NAMES,
  addDays,
  formatShiftDate,
  formatTime12h,
  todayInTimezone,
  weekBounds,
  weekdayIndexMondayFirst,
} from "@/lib/rostering";
import type {
  OfferRecord,
  OpenShiftRequestRecord,
  ScheduleLeaveEntry,
  ShiftRecord,
  ShiftStatus,
  SwapRecord,
  UnavailableEntry,
} from "@/lib/rostering-types";

interface LocationOption {
  id: number;
  name: string;
}

interface AreaOption {
  id: number;
  name: string;
  colour: string;
}

interface StaffOption {
  id: number;
  role: string;
  active: boolean;
  firstName: string;
  lastName: string;
}

interface ScheduleData {
  weekStart: string;
  weekEnd: string;
  locationId: number | null;
  shifts: ShiftRecord[];
  openShifts: ShiftRecord[];
  leave: ScheduleLeaveEntry[];
  unavailable: UnavailableEntry[];
}

interface ScheduleClientProps {
  role: "manager" | "employee";
  initialWeekStart: string;
  initialLocationId: string;
  initialLocations: LocationOption[];
  initialAreas: AreaOption[];
  initialStaff: StaffOption[];
  timezone: string;
  businessName?: string;
}

const SHORT_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function staffName(staff: StaffOption): string {
  return `${staff.firstName} ${staff.lastName}`.trim();
}

function ShiftDialog({
  mode,
  shift,
  defaults,
  locations,
  areas,
  staff,
  onClose,
  onSaved,
}: {
  mode: "add" | "edit";
  shift?: ShiftRecord;
  defaults: { date: string; locationId: string; areaId: string };
  locations: LocationOption[];
  areas: AreaOption[];
  staff: StaffOption[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [employeeId, setEmployeeId] = useState(
    shift && shift.employeeId !== null ? String(shift.employeeId) : "",
  );
  const [locationId, setLocationId] = useState(
    shift ? String(shift.locationId) : defaults.locationId,
  );
  const [areaId, setAreaId] = useState(shift ? String(shift.areaId) : defaults.areaId);
  const [date, setDate] = useState(shift?.date ?? defaults.date);
  const [startTime, setStartTime] = useState(shift?.startTime ?? "09:00");
  const [endTime, setEndTime] = useState(shift?.endTime ?? "17:00");
  const [breakMinutes, setBreakMinutes] = useState(shift ? String(shift.breakMinutes) : "0");
  const [notes, setNotes] = useState(shift?.notes ?? "");
  const [status, setStatus] = useState<ShiftStatus>(shift?.status ?? "draft");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const title = mode === "add" ? "Add shift" : "Edit shift";
  const activeStaff = staff.filter((person) => person.active || person.id === shift?.employeeId);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload = {
        employeeId: employeeId === "" ? null : Number(employeeId),
        locationId: Number(locationId),
        areaId: Number(areaId),
        date,
        startTime,
        endTime,
        breakMinutes: Number(breakMinutes || "0"),
        notes,
        status,
      };
      const response = await fetch(
        mode === "add" ? "/api/shifts" : `/api/shifts/${shift?.id}`,
        {
          method: mode === "add" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not save shift.");
        return;
      }
      onSaved();
    } catch {
      setError("Network error: could not save shift right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function runAction(url: string, method: "POST" | "DELETE", body?: unknown) {
    setError(null);
    setBusy(true);
    try {
      const response = await fetch(url, {
        method,
        headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not complete the action.");
        return;
      }
      onSaved();
    } catch {
      setError("Network error: could not complete the action right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form className="hl-stack" onSubmit={handleSubmit}>
        {error ? (
          <div className="hl-alert" role="alert">
            {error}
          </div>
        ) : null}
        <div className="hl-form-grid">
          <div className="hl-field">
            <label className="hl-label" htmlFor="shift-employee">
              Employee
            </label>
            <select
              id="shift-employee"
              className="hl-input"
              value={employeeId}
              onChange={(event) => setEmployeeId(event.target.value)}
            >
              <option value="">Open (unassigned)</option>
              {activeStaff.map((person) => (
                <option key={person.id} value={person.id}>
                  {staffName(person)}
                </option>
              ))}
            </select>
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="shift-location">
              Location
            </label>
            <select
              id="shift-location"
              className="hl-input"
              value={locationId}
              onChange={(event) => setLocationId(event.target.value)}
            >
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="shift-area">
              Area
            </label>
            <select
              id="shift-area"
              className="hl-input"
              value={areaId}
              onChange={(event) => setAreaId(event.target.value)}
            >
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="shift-date">
              Date
            </label>
            <input
              id="shift-date"
              className="hl-input"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="shift-start">
              Start time
            </label>
            <input
              id="shift-start"
              className="hl-input"
              type="time"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
              required
            />
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="shift-end">
              End time
            </label>
            <input
              id="shift-end"
              className="hl-input"
              type="time"
              value={endTime}
              onChange={(event) => setEndTime(event.target.value)}
              required
            />
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="shift-break">
              Unpaid break (minutes)
            </label>
            <input
              id="shift-break"
              className="hl-input"
              type="number"
              min={0}
              value={breakMinutes}
              onChange={(event) => setBreakMinutes(event.target.value)}
            />
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="shift-status">
              Status
            </label>
            <select
              id="shift-status"
              className="hl-input"
              value={status}
              onChange={(event) => setStatus(event.target.value as ShiftStatus)}
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
            </select>
          </div>
        </div>
        <div className="hl-field">
          <label className="hl-label" htmlFor="shift-notes">
            Notes
          </label>
          <textarea
            id="shift-notes"
            className="hl-input"
            rows={2}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
        <div className="hl-form-actions">
          <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
            Save shift
          </button>
          <button type="button" className="hl-btn hl-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          {mode === "edit" && shift ? (
            <>
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                disabled={busy}
                onClick={() => runAction(`/api/shifts/${shift.id}/duplicate`, "POST", {})}
              >
                Duplicate
              </button>
              {shift.status === "draft" ? (
                <button
                  type="button"
                  className="hl-btn hl-btn-mint"
                  disabled={busy}
                  onClick={() => runAction(`/api/shifts/${shift.id}/publish`, "POST", {})}
                >
                  Publish
                </button>
              ) : (
                <button
                  type="button"
                  className="hl-btn hl-btn-secondary"
                  disabled={busy}
                  onClick={() => runAction(`/api/shifts/${shift.id}/unpublish`, "POST", {})}
                >
                  Unpublish
                </button>
              )}
              <button
                type="button"
                className="hl-btn hl-btn-danger"
                disabled={busy}
                onClick={() => runAction(`/api/shifts/${shift.id}`, "DELETE")}
              >
                Delete
              </button>
            </>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}

function OfferReviewDialog({
  offer,
  onClose,
  onDone,
}: {
  offer: OfferRecord;
  onClose: () => void;
  onDone: () => void;
}) {
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function decide(action: "approve" | "decline") {
    setError(null);
    setBusy(true);
    try {
      const response = await fetch(`/api/shift-offers/${offer.id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not complete the review.");
        return;
      }
      onDone();
    } catch {
      setError("Network error: could not complete the review right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  const shift = offer.shift;
  return (
    <Modal title="Review shift offer" onClose={onClose}>
      <div className="hl-stack">
        {error ? (
          <div className="hl-alert" role="alert">
            {error}
          </div>
        ) : null}
        <div className="hl-dialog-section">
          <strong>Shift</strong>
          <span>
            {shift
              ? `${shift.employeeName ?? "Open"} · ${formatShiftDate(shift.date)} · ${formatTime12h(shift.startTime)} – ${formatTime12h(shift.endTime)}`
              : `Shift #${offer.shiftId}`}
          </span>
          {shift ? (
            <span className="hl-meta">
              {shift.areaName} · {shift.locationName}
            </span>
          ) : null}
        </div>
        <div className="hl-dialog-grid">
          <div className="hl-dialog-section">
            <strong>Original employee</strong>
            <span>{offer.originalEmployeeName}</span>
          </div>
          <div className="hl-dialog-section">
            <strong>Accepted by</strong>
            <span>{offer.acceptedByName ?? offer.targetEmployeeName ?? "—"}</span>
          </div>
        </div>
        <div className="hl-dialog-section">
          <strong>Note</strong>
          <span>{offer.note || "No note provided"}</span>
        </div>
        <div className="hl-field">
          <label className="hl-label" htmlFor="offer-review-note">
            Manager note
          </label>
          <input
            id="offer-review-note"
            className="hl-input"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        <div className="hl-form-actions">
          <button
            type="button"
            className="hl-btn hl-btn-primary"
            disabled={busy}
            onClick={() => decide("approve")}
          >
            Approve
          </button>
          <button
            type="button"
            className="hl-btn hl-btn-danger"
            disabled={busy}
            onClick={() => decide("decline")}
          >
            Decline
          </button>
          <button type="button" className="hl-btn hl-btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}

function SwapReviewDialog({
  swap,
  onClose,
  onDone,
}: {
  swap: SwapRecord;
  onClose: () => void;
  onDone: () => void;
}) {
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function decide(action: "approve" | "decline") {
    setError(null);
    setBusy(true);
    try {
      const response = await fetch(`/api/shift-swaps/${swap.id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not complete the review.");
        return;
      }
      onDone();
    } catch {
      setError("Network error: could not complete the review right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  function slot(shift: ShiftRecord | undefined, fallbackName: string) {
    if (!shift) {
      return (
        <div className="hl-dialog-section">
          <strong>{fallbackName}</strong>
          <span>Shift details unavailable</span>
        </div>
      );
    }
    return (
      <div className="hl-dialog-section">
        <strong>{shift.employeeName ?? fallbackName}</strong>
        <span>{formatShiftDate(shift.date)}</span>
        <span>
          {formatTime12h(shift.startTime)} – {formatTime12h(shift.endTime)}
        </span>
        <span>{shift.areaName}</span>
        <span>{shift.locationName}</span>
      </div>
    );
  }

  return (
    <Modal title="Review shift swap" onClose={onClose}>
      <div className="hl-stack">
        {error ? (
          <div className="hl-alert" role="alert">
            {error}
          </div>
        ) : null}
        <div className="hl-dialog-grid">
          <div data-testid="requester-slot">{slot(swap.requesterShift, swap.requesterName)}</div>
          <div data-testid="target-slot">{slot(swap.targetShift, swap.targetEmployeeName)}</div>
        </div>
        <div className="hl-dialog-section">
          <strong>Note</strong>
          <span>{swap.note || "No note provided"}</span>
        </div>
        <div className="hl-field">
          <label className="hl-label" htmlFor="swap-review-note">
            Manager note
          </label>
          <input
            id="swap-review-note"
            className="hl-input"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        <div className="hl-form-actions">
          <button
            type="button"
            className="hl-btn hl-btn-primary"
            disabled={busy}
            onClick={() => decide("approve")}
          >
            Approve
          </button>
          <button
            type="button"
            className="hl-btn hl-btn-danger"
            disabled={busy}
            onClick={() => decide("decline")}
          >
            Decline
          </button>
          <button type="button" className="hl-btn hl-btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function ScheduleClient({
  role,
  initialWeekStart,
  initialLocationId,
  initialLocations,
  initialAreas,
  initialStaff,
  timezone,
  businessName = "Workplace",
}: ScheduleClientProps) {
  const [weekStart, setWeekStart] = useState(initialWeekStart);
  const [locationId, setLocationId] = useState(initialLocationId);
  const [schedule, setSchedule] = useState<ScheduleData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = todayInTimezone(timezone);
    const bounds = weekBounds(initialWeekStart, "monday");
    return today >= bounds.startDate && today <= bounds.endDate ? today : initialWeekStart;
  });
  const [dialog, setDialog] = useState<{ mode: "add" } | { mode: "edit"; shift: ShiftRecord } | null>(
    null,
  );
  const [review, setReview] = useState<
    { kind: "offer"; offer: OfferRecord } | { kind: "swap"; swap: SwapRecord } | null
  >(null);
  const [openRequests, setOpenRequests] = useState<Record<number, OpenShiftRequestRecord[]>>({});
  const [acceptedOffers, setAcceptedOffers] = useState<OfferRecord[]>([]);
  const [acceptedSwaps, setAcceptedSwaps] = useState<SwapRecord[]>([]);
  const [assignTargets, setAssignTargets] = useState<Record<number, string>>({});
  const [busyAction, setBusyAction] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileView, setMobileView] = useState<"day" | "week">("day");
  const [monthOpen, setMonthOpen] = useState(false);
  const [monthCursor, setMonthCursor] = useState(() => initialWeekStart.slice(0, 7));
  const [pendingDates, setPendingDates] = useState<string[]>([]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    function update() {
      setIsMobile(media.matches);
    }
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const isManager = role === "manager";
  const days = useMemo(() => weekBounds(weekStart, "monday").days, [weekStart]);

  useEffect(() => {
    function toggleView() {
      setMobileView((current) => (current === "day" ? "week" : "day"));
    }
    function goTodayFromTopbar() {
      const today = todayInTimezone(timezone);
      const currentWeek = weekBounds(today, "monday").startDate;
      setWeekStart(currentWeek);
      setSelectedDate(today);
      setMonthCursor(currentWeek.slice(0, 7));
      const params = new URLSearchParams();
      params.set("weekStart", currentWeek);
      if (locationId) params.set("locationId", locationId);
      window.history.replaceState(null, "", `/schedule?${params.toString()}`);
      setMonthOpen(false);
    }
    window.addEventListener("harbourline:schedule-toggle-view", toggleView);
    window.addEventListener("harbourline:schedule-today", goTodayFromTopbar);
    return () => {
      window.removeEventListener("harbourline:schedule-toggle-view", toggleView);
      window.removeEventListener("harbourline:schedule-today", goTodayFromTopbar);
    };
  }, [timezone, locationId]);

  useEffect(() => {
    if (isManager) return;
    let cancelled = false;
    async function loadTimesheetStatus() {
      try {
        const response = await fetch("/api/timesheets");
        if (!response.ok) return;
        const data = (await response.json().catch(() => ({}))) as {
          weeks?: Array<{ entries?: Array<{ status?: string; workDate?: string }> }>;
        };
        if (cancelled) return;
        const dates = new Set<string>();
        for (const week of data.weeks ?? []) {
          for (const entry of week.entries ?? []) {
            if (entry.status === "pending" && entry.workDate) dates.add(entry.workDate);
          }
        }
        setPendingDates(Array.from(dates));
      } catch {
        // Pending badges are a visual hint only; schedule remains usable offline.
      }
    }
    void loadTimesheetStatus();
    return () => {
      cancelled = true;
    };
  }, [isManager, reloadKey]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const params = new URLSearchParams({ weekStart });
        if (locationId) params.set("locationId", locationId);
        const response = await fetch(`/api/schedule?${params.toString()}`);
        const data = (await response.json().catch(() => ({}))) as ScheduleData & { error?: string };
        if (!response.ok) {
          if (!cancelled) setLoadError(data.error ?? "Could not load the schedule.");
          return;
        }
        if (cancelled) return;
        setSchedule(data);
        setLoadError(null);
        if (isManager) {
          const [offerResponse, swapResponse] = await Promise.all([
            fetch("/api/shift-offers?status=accepted"),
            fetch("/api/shift-swaps?status=accepted"),
          ]);
          if (offerResponse.ok) {
            const offerData = (await offerResponse.json()) as { offers?: OfferRecord[] };
            if (!cancelled) setAcceptedOffers(offerData.offers ?? []);
          }
          if (swapResponse.ok) {
            const swapData = (await swapResponse.json()) as { swaps?: SwapRecord[] };
            if (!cancelled) setAcceptedSwaps(swapData.swaps ?? []);
          }
          const openList = data.openShifts ?? [];
          const entries = await Promise.all(
            openList.map(async (shift) => {
              try {
                const reqResponse = await fetch(`/api/open-shifts/${shift.id}/requests`);
                if (!reqResponse.ok) return [shift.id, []] as const;
                const reqData = (await reqResponse.json()) as {
                  requests?: OpenShiftRequestRecord[];
                };
                return [shift.id, reqData.requests ?? []] as const;
              } catch {
                return [shift.id, []] as const;
              }
            }),
          );
          if (!cancelled) setOpenRequests(Object.fromEntries(entries));
        }
      } catch {
        if (!cancelled) setLoadError("Network error: could not load the schedule right now. Check your connection.");
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [weekStart, locationId, isManager, reloadKey]);

  function syncUrl(nextWeek: string, nextLocation: string) {
    const params = new URLSearchParams();
    params.set("weekStart", nextWeek);
    if (nextLocation) params.set("locationId", nextLocation);
    window.history.replaceState(null, "", `/schedule?${params.toString()}`);
  }

  function goToWeek(nextWeek: string) {
    setWeekStart(nextWeek);
    const today = todayInTimezone(timezone);
    const bounds = weekBounds(nextWeek, "monday");
    setSelectedDate(today >= bounds.startDate && today <= bounds.endDate ? today : nextWeek);
    syncUrl(nextWeek, locationId);
  }

  function goToToday() {
    const today = todayInTimezone(timezone);
    const currentWeek = weekBounds(today, "monday").startDate;
    setWeekStart(currentWeek);
    setSelectedDate(today);
    syncUrl(currentWeek, locationId);
  }

  function changeLocation(nextLocation: string) {
    setLocationId(nextLocation);
    syncUrl(weekStart, nextLocation);
  }

  function changeSelectedDay(nextDate: string) {
    setSelectedDate(nextDate);
    if (nextDate < weekStart) {
      const nextWeek = weekBounds(nextDate, "monday").startDate;
      setWeekStart(nextWeek);
      syncUrl(nextWeek, locationId);
    } else if (nextDate > addDays(weekStart, 6)) {
      const nextWeek = weekBounds(nextDate, "monday").startDate;
      setWeekStart(nextWeek);
      syncUrl(nextWeek, locationId);
    }
  }

  async function publishAllDrafts() {
    setActionError(null);
    setBusyAction(true);
    try {
      const response = await fetch("/api/shifts/publish-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weekStart,
          ...(locationId ? { locationId: Number(locationId) } : {}),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setActionError(data.error ?? "Could not publish drafts.");
        return;
      }
      setReloadKey((key) => key + 1);
    } catch {
      setActionError("Network error: could not publish drafts right now. Check your connection.");
    } finally {
      setBusyAction(false);
    }
  }

  async function assignShift(
    shiftId: number,
    payload: { employeeId?: number; requestId?: number },
  ) {
    setActionError(null);
    setBusyAction(true);
    try {
      const response = await fetch(`/api/open-shifts/${shiftId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setActionError(data.error ?? "Could not assign the shift.");
        return;
      }
      setReloadKey((key) => key + 1);
    } catch {
      setActionError("Network error: could not assign the shift right now. Check your connection.");
    } finally {
      setBusyAction(false);
    }
  }

  const weekEnd = addDays(weekStart, 6);
  const needle = search.trim().toLowerCase();
  const filteredShifts = useMemo(() => {
    if (!schedule) return [];
    const inWeek = schedule.shifts.filter((shift) => shift.date >= weekStart && shift.date <= weekEnd);
    if (!needle) return inWeek;
    return inWeek.filter((shift) =>
      (shift.employeeName ?? "open").toLowerCase().includes(needle),
    );
  }, [schedule, needle, weekStart, weekEnd]);

  const openShifts = (schedule?.openShifts ?? []).filter(
    (shift) => shift.date >= weekStart && shift.date <= weekEnd,
  );
  const leave = schedule?.leave ?? [];
  const unavailable = schedule?.unavailable ?? [];

  const legendCounts = useMemo(() => {
    const allShifts = schedule?.shifts
      ? schedule.shifts.filter((shift) => shift.date >= weekStart && shift.date <= weekEnd)
      : [];
    const areaIds = new Set(initialAreas.map((area) => area.id));
    const occupiedCells = new Set(
      allShifts
        .filter((shift) => areaIds.has(shift.areaId))
        .map((shift) => `${shift.areaId}:${shift.date}`),
    );
    return {
      empty: Math.max(0, initialAreas.length * 7 - occupiedCells.size),
      published: allShifts.filter((shift) => shift.status === "published" && !shift.isOpen).length,
      draft: allShifts.filter((shift) => shift.status === "draft").length,
      open: openShifts.length,
      warning: allShifts.filter((shift) => shift.warnings.length > 0).length,
      leave: leave.length,
      unavailable: unavailable.length,
    };
  }, [schedule, openShifts.length, leave.length, unavailable.length, initialAreas, weekStart, weekEnd]);

  const legendItems = [
    { key: "empty", label: "Empty", colour: "#ffffff" },
    { key: "published", label: "Published", colour: "#d2f8d9" },
    { key: "draft", label: "Draft", colour: "#f3f2fb" },
    { key: "open", label: "Open", colour: "#f9eef5" },
    { key: "warning", label: "Warning", colour: "#fff5f4" },
    { key: "leave", label: "Leave", colour: "#fffaea" },
    { key: "unavailable", label: "Unavailable", colour: "#ece3ff" },
  ] as const;

  const activeStaff = initialStaff.filter((person) => person.active);
  const defaultLocationId = locationId || (initialLocations[0] ? String(initialLocations[0].id) : "");
  const defaultAreaId = initialAreas[0] ? String(initialAreas[0].id) : "";

  function renderShiftBlock(shift: ShiftRecord) {
    return (
      <div
        key={shift.id}
        className="hl-sched-block"
        data-testid="shift-block"
        data-shift-id={shift.id}
        data-date={shift.date}
        data-status={shift.status}
        data-open={shift.isOpen ? "true" : "false"}
        {...(shift.employeeId !== null ? { "data-employee-id": shift.employeeId } : {})}
        data-warning={shift.warnings.length > 0 ? "true" : "false"}
      >
        <span className="hl-sched-block-name">{shift.isOpen ? "Open" : shift.employeeName}</span>
        <span className="hl-sched-block-time">
          {formatTime12h(shift.startTime)} – {formatTime12h(shift.endTime)}
        </span>
        <span className="hl-sched-block-meta">
          {shift.areaName} · {shift.locationName}
        </span>
        {shift.warnings.length > 0 ? (
          <span className="hl-sched-warning" data-testid="shift-warning">
            Warning: {shift.warnings.map((warning) => warning.message).join("; ")}
          </span>
        ) : null}
        {isManager ? (
          <div className="hl-sched-block-actions">
            <button
              type="button"
              className="hl-btn hl-btn-secondary"
              onClick={() => setDialog({ mode: "edit", shift })}
            >
              Edit
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  function renderDayMarkers(date: string) {
    const dayLeave = leave.filter((entry) => entry.startDate <= date && entry.endDate >= date);
    const dayUnavailable = unavailable.filter((entry) => entry.date === date);
    return (
      <>
        {dayLeave.map((entry) => (
          <span
            key={`leave-${entry.id}-${date}`}
            className="hl-marker hl-marker-leave"
            data-testid="leave-marker"
            data-date={date}
            data-employee-id={entry.employeeId}
          >
            {entry.employeeName} · {LEAVE_TYPE_LABELS[entry.type] ?? entry.type}
          </span>
        ))}
        {dayUnavailable.map((entry) => (
          <span
            key={`unavail-${entry.employeeId}-${date}`}
            className="hl-marker hl-marker-unavailable"
            data-testid="unavailable-marker"
            data-date={date}
            data-employee-id={entry.employeeId}
            data-source={entry.source}
          >
            Unavailable
          </span>
        ))}
      </>
    );
  }

  function compactTime(time: string): string {
    const [hoursRaw, minutesRaw] = time.split(":").map(Number);
    const hours = Number.isFinite(hoursRaw) ? hoursRaw : 0;
    const minutes = Number.isFinite(minutesRaw) ? minutesRaw : 0;
    const suffix = hours >= 12 ? "pm" : "am";
    const hour12 = hours % 12 === 0 ? 12 : hours % 12;
    return `${hour12}:${String(minutes).padStart(2, "0")}${suffix === "am" ? "a" : "pm"}`;
  }

  function monthGrid(cursor: string): Array<{ date: string; inMonth: boolean }> {
    const [year, month] = cursor.split("-").map(Number);
    const first = new Date(Date.UTC(year, month - 1, 1));
    const leading = weekdayIndexMondayFirst(
      `${year}-${String(month).padStart(2, "0")}-01`,
    );
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const cells: Array<{ date: string; inMonth: boolean }> = [];
    for (let index = 0; index < leading; index += 1) {
      cells.push({ date: "", inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      cells.push({ date, inMonth: true });
    }
    while (cells.length % 7 !== 0) cells.push({ date: "", inMonth: false });
    void first;
    return cells;
  }

  function shiftMonth(delta: number) {
    const [year, month] = monthCursor.split("-").map(Number);
    const next = new Date(Date.UTC(year, month - 1 + delta, 1));
    setMonthCursor(
      `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`,
    );
  }

  const monthlyCells = useMemo(() => monthGrid(monthCursor), [monthCursor]);
  const todayDate = todayInTimezone(timezone);
  const selectedDayShifts = filteredShifts.filter((shift) => shift.date === selectedDate);
  const dayAreaGroups = Array.from(
    selectedDayShifts.reduce((map, shift) => {
      const list = map.get(shift.areaName) ?? [];
      list.push(shift);
      map.set(shift.areaName, list);
      return map;
    }, new Map<string, ShiftRecord[]>()),
  );
  const weekAreaGroups = Array.from(
    filteredShifts.reduce((map, shift) => {
      const list = map.get(shift.areaName) ?? [];
      list.push(shift);
      map.set(shift.areaName, list);
      return map;
    }, new Map<string, ShiftRecord[]>()),
  );
  const monthLabel = (() => {
    const [year, month] = monthCursor.split("-").map(Number);
    return new Intl.DateTimeFormat("en-AU", {
      timeZone: "UTC",
      month: "long",
      year: "numeric",
    }).format(new Date(Date.UTC(year, month - 1, 1)));
  })();
  const selectedLongDate = (() => {
    const [year, month, day] = selectedDate.split("-").map(Number);
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(new Date(Date.UTC(year, month - 1, day)));
  })();
  const selectedHeaderDate = formatShiftDate(selectedDate);
  const mobileWeekDays = days;

  function initialsOf(name: string | null): string {
    if (!name) return "OS";
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }

  function renderMonthCalendar() {
    if (!monthOpen) return null;
    return (
      <div className="hl-dep-calendar" data-testid="deputy-month-calendar">
        <div className="hl-dep-calendar-head">
          <button
            type="button"
            className="hl-dep-calendar-month"
            onClick={() => setMonthOpen(false)}
          >
            {monthLabel} <span aria-hidden="true">▾</span>
          </button>
          <div className="hl-dep-calendar-nav">
            <button type="button" aria-label="Previous month" onClick={() => shiftMonth(-1)}>
              ‹
            </button>
            <button type="button" aria-label="Next month" onClick={() => shiftMonth(1)}>
              ›
            </button>
          </div>
        </div>
        <div className="hl-dep-calendar-weekdays" aria-hidden="true">
          {["M", "T", "W", "T", "F", "S", "S"].map((label, index) => (
            <span key={`${label}-${index}`}>{label}</span>
          ))}
        </div>
        <div className="hl-dep-calendar-grid">
          {monthlyCells.map((cell, index) =>
            cell.inMonth ? (
              <button
                key={`${cell.date}-${index}`}
                type="button"
                className="hl-dep-calendar-day"
                aria-label={cell.date}
                data-date={cell.date}
                data-today={cell.date === todayDate ? "true" : undefined}
                data-selected={cell.date === selectedDate ? "true" : undefined}
                onClick={() => {
                  changeSelectedDay(cell.date);
                  setMonthCursor(cell.date.slice(0, 7));
                  setMonthOpen(false);
                }}
              >
                {Number(cell.date.slice(8))}
              </button>
            ) : (
              <span key={`blank-${index}`} className="hl-dep-calendar-blank" />
            ),
          )}
        </div>
      </div>
    );
  }

  function renderEmployeeMobile() {
    return (
      <section className="hl-dep-schedule" data-testid="mobile-schedule">
        {mobileView === "day" ? (
          <div className="hl-dep-datebar">
            <button
              type="button"
              aria-label="Previous day"
              onClick={() => changeSelectedDay(addDays(selectedDate, -1))}
            >
              ‹
            </button>
            <button
              type="button"
              className="hl-dep-datebar-label"
              onClick={() => setMonthOpen((open) => !open)}
            >
              {selectedHeaderDate}
            </button>
            <button
              type="button"
              aria-label="Next day"
              onClick={() => changeSelectedDay(addDays(selectedDate, 1))}
            >
              ›
            </button>
            <span className="hl-dep-datebar-handle" aria-hidden="true" />
          </div>
        ) : (
          <button
            type="button"
            className="hl-dep-month-handle"
            aria-label="Toggle month calendar"
            onClick={() => setMonthOpen((open) => !open)}
          />
        )}

        {renderMonthCalendar()}

        {mobileView === "day" ? (
          <div className="hl-dep-day-content">
            <h2 className="hl-dep-visually-hidden">Day list</h2>
            {dayAreaGroups.length === 0 ? (
              <div className="hl-dep-schedule-empty">
                <p>
                  There aren&apos;t any shifts at {businessName} on {selectedLongDate}.
                </p>
                <button
                  type="button"
                  className="hl-dep-link-button"
                  onClick={() => setReloadKey((key) => key + 1)}
                >
                  Refresh
                </button>
              </div>
            ) : (
              dayAreaGroups.map(([areaName, areaShifts]) => (
                <section key={areaName} className="hl-dep-area-section" aria-label={areaName}>
                  <h3 className="hl-dep-area-band">{areaName}</h3>
                  {areaShifts.map((shift) => (
                    <Link
                      key={shift.id}
                      href={`/shifts/${shift.id}`}
                      className="hl-mobile-shift hl-dep-shift-row"
                      data-testid="mobile-shift"
                      data-shift-id={shift.id}
                      data-status={shift.status}
                      data-open={shift.isOpen ? "true" : "false"}
                      {...(shift.employeeId !== null ? { "data-employee-id": shift.employeeId } : {})}
                    >
                      <span
                        className={`hl-dep-avatar ${shift.isOpen ? "hl-dep-avatar-open" : ""}`}
                        aria-hidden="true"
                      >
                        {shift.isOpen ? "👤" : initialsOf(shift.employeeName)}
                      </span>
                      <span className="hl-dep-shift-copy">
                        <strong>{shift.isOpen ? "Open Shift" : shift.employeeName}</strong>
                        <span>
                          {formatTime12h(shift.startTime)} - {formatTime12h(shift.endTime)} at{" "}
                          {areaName}
                        </span>
                      </span>
                      <span className="hl-dep-row-chevron" aria-hidden="true">
                        ›
                      </span>
                    </Link>
                  ))}
                </section>
              ))
            )}
          </div>
        ) : (
          <div className="hl-dep-weekgrid-wrap" data-testid="deputy-week-grid">
            <div className="hl-dep-week-strip" data-testid="mobile-week-strip">
              {mobileWeekDays.map((date) => {
                const [year, month] = date.split("-");
                const monthShort = new Intl.DateTimeFormat("en-AU", {
                  timeZone: "UTC",
                  month: "short",
                })
                  .format(new Date(`${year}-${month}-01T00:00:00.000Z`))
                  .toUpperCase();
                const dayName = (SHORT_DAYS[weekdayIndexMondayFirst(date)] ?? "").toUpperCase();
                return (
                  <button
                    key={date}
                    type="button"
                    className="hl-dep-week-day"
                    data-testid="mobile-day-chip"
                    data-date={date}
                    data-selected={selectedDate === date ? "true" : "false"}
                    aria-pressed={selectedDate === date}
                    onClick={() => setSelectedDate(date)}
                  >
                    <span>{dayName}</span>
                    <strong>{date.slice(8)}</strong>
                    <span>{monthShort}</span>
                  </button>
                );
              })}
            </div>
            <div className="hl-dep-weekgrid">
              {weekAreaGroups.length === 0 ? (
                <p className="hl-dep-schedule-empty">
                  There aren&apos;t any shifts at {businessName} this week.
                </p>
              ) : (
                weekAreaGroups.map(([areaName, areaShifts]) => (
                  <section key={areaName} className="hl-dep-week-area">
                    <h3 className="hl-dep-area-pill">
                      {areaName} - {areaShifts[0]?.locationName ?? businessName}
                    </h3>
                    <div className="hl-dep-week-cols">
                      {mobileWeekDays.map((date) => (
                        <div
                          key={`${areaName}-${date}`}
                          className="hl-dep-week-cell"
                          data-selected={selectedDate === date ? "true" : undefined}
                        >
                          {areaShifts
                            .filter((shift) => shift.date === date)
                            .map((shift) => (
                              <Link
                                key={shift.id}
                                href={`/shifts/${shift.id}`}
                                className="hl-dep-week-block"
                                data-testid="deputy-week-block"
                                data-shift-id={shift.id}
                              >
                                <span>{compactTime(shift.startTime)}</span>
                                <span>{compactTime(shift.endTime)}</span>
                                {shift.isOpen ? (
                                  <span className="hl-dep-block-person">👤 1</span>
                                ) : (
                                  <span className="hl-dep-block-name">
                                    {(shift.employeeName ?? "").split(" ")[0]}
                                  </span>
                                )}
                                {shift.isOpen ? (
                                  <span className="hl-dep-block-badge hl-dep-badge-open">OPEN</span>
                                ) : pendingDates.includes(shift.date) ? (
                                  <span className="hl-dep-block-badge hl-dep-badge-pending">
                                    PENDING
                                  </span>
                                ) : null}
                              </Link>
                            ))}
                        </div>
                      ))}
                    </div>
                  </section>
                ))
              )}
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="hl-stack">
      {loadError ? (
        <div className="hl-alert" role="alert">
          {loadError}
        </div>
      ) : null}
      {actionError ? (
        <div className="hl-alert" role="alert">
          {actionError}
        </div>
      ) : null}

      <div className="hl-card" data-testid="schedule-toolbar">
        <div className="hl-sched-toolbar">
          <div className="hl-field">
            <label className="hl-label" htmlFor="schedule-location">
              Location
            </label>
            <select
              id="schedule-location"
              className="hl-input"
              value={locationId}
              onChange={(event) => changeLocation(event.target.value)}
            >
              <option value="">All locations</option>
              {initialLocations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="schedule-search">
              Search employees
            </label>
            <input
              id="schedule-search"
              className="hl-input"
              type="search"
              value={search}
              placeholder="Search by employee"
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          {isManager ? (
            <>
              <button
                type="button"
                className="hl-btn hl-btn-primary"
                onClick={() => setDialog({ mode: "add" })}
              >
                Add shift
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                disabled={busyAction}
                onClick={publishAllDrafts}
              >
                Publish all drafts
              </button>
            </>
          ) : null}
        </div>
        <div className="hl-legend" data-testid="schedule-legend">
          {legendItems.map((item) => (
            <span
              key={item.key}
              className="hl-legend-item"
              data-testid="legend-item"
              data-key={item.key}
              data-count={legendCounts[item.key]}
            >
              <span
                className="hl-legend-swatch"
                style={{ backgroundColor: item.colour }}
                aria-hidden="true"
              />
              {item.label}
              <strong>{legendCounts[item.key]}</strong>
            </span>
          ))}
        </div>
      </div>

      {!isMobile ? (
      <section className="hl-sched-desktop" data-testid="week-grid" aria-label="Week by area schedule">
        <div className="hl-sched-nav">
          <button
            type="button"
            className="hl-btn hl-btn-secondary hl-btn-small"
            onClick={() => goToWeek(addDays(weekStart, -7))}
          >
            Previous week
          </button>
          <button
            type="button"
            className="hl-btn hl-btn-secondary hl-btn-small"
            onClick={() => goToWeek(addDays(weekStart, 7))}
          >
            Next week
          </button>
          <button
            type="button"
            className="hl-btn hl-btn-secondary hl-btn-small"
            onClick={goToToday}
          >
            Today
          </button>
          <span className="hl-sched-week-title">
            {formatShiftDate(days[0])} – {formatShiftDate(days[6])}
          </span>
        </div>

        <div className="hl-sched-head-row">
          <div className="hl-sched-head-spacer" aria-hidden="true" />
          {days.map((date) => (
            <div
              key={date}
              className="hl-sched-day-col"
              data-testid="day-column"
              data-date={date}
            >
              <span className="hl-sched-day-name">
                {SHORT_DAYS[weekdayIndexMondayFirst(date)] ?? WEEKDAY_NAMES[weekdayIndexMondayFirst(date)]}
              </span>
              <span className="hl-sched-day-date">{formatShiftDate(date)}</span>
              {renderDayMarkers(date)}
            </div>
          ))}
        </div>

        {initialAreas.map((area) => (
          <div
            key={area.id}
            className="hl-area-band"
            data-testid="area-band"
            data-area-id={area.id}
          >
            <div className="hl-area-label">
              <span
                className="hl-area-pill"
                style={{ backgroundColor: area.colour }}
              >
                {area.name}
              </span>
            </div>
            {days.map((date) => {
              const cellShifts = filteredShifts.filter(
                (shift) => shift.areaId === area.id && shift.date === date,
              );
              return (
                <div key={`${area.id}-${date}`} className="hl-area-cell">
                  {cellShifts.map((shift) => renderShiftBlock(shift))}
                </div>
              );
            })}
          </div>
        ))}
      </section>
      ) : null}

      {isMobile ? (
        isManager ? (
      <section className="hl-sched-mobile" data-testid="mobile-schedule">
        <div className="hl-sched-nav">
          <button
            type="button"
            className="hl-btn hl-btn-secondary hl-btn-small"
            onClick={() => changeSelectedDay(addDays(selectedDate, -1))}
          >
            Previous day
          </button>
          <button
            type="button"
            className="hl-btn hl-btn-secondary hl-btn-small"
            onClick={() => changeSelectedDay(addDays(selectedDate, 1))}
          >
            Next day
          </button>
          <button
            type="button"
            className="hl-btn hl-btn-secondary hl-btn-small"
            onClick={goToToday}
          >
            Today
          </button>
        </div>
        <div className="hl-mobile-week-strip" data-testid="mobile-week-strip">
          {days.map((date) => (
            <button
              key={date}
              type="button"
              className="hl-mobile-day-chip"
              data-testid="mobile-day-chip"
              data-date={date}
              data-selected={selectedDate === date ? "true" : "false"}
              aria-pressed={selectedDate === date}
              onClick={() => setSelectedDate(date)}
            >
              <span>{SHORT_DAYS[weekdayIndexMondayFirst(date)]}</span>
              <strong>{date.slice(8)}</strong>
            </button>
          ))}
        </div>
        <div className="hl-mobile-day-list" data-testid="mobile-day-list">
          {renderDayMarkers(selectedDate)}
          {filteredShifts
            .filter((shift) => shift.date === selectedDate)
            .map((shift) => (
              <div
                key={shift.id}
                className="hl-mobile-shift"
                data-testid="mobile-shift"
                data-shift-id={shift.id}
                data-status={shift.status}
                data-open={shift.isOpen ? "true" : "false"}
                {...(shift.employeeId !== null ? { "data-employee-id": shift.employeeId } : {})}
              >
                <strong>{shift.isOpen ? "Open" : shift.employeeName}</strong>
                <span>
                  {formatTime12h(shift.startTime)} – {formatTime12h(shift.endTime)}
                </span>
                <span className="hl-meta">
                  {shift.areaName} · {shift.locationName}
                </span>
                {shift.warnings.length > 0 ? (
                  <span className="hl-sched-warning" data-testid="shift-warning">
                    Warning: {shift.warnings.map((warning) => warning.message).join("; ")}
                  </span>
                ) : null}
                {isManager ? (
                  <button
                    type="button"
                    className="hl-btn hl-btn-secondary hl-btn-small"
                    onClick={() => setDialog({ mode: "edit", shift })}
                  >
                    Edit
                  </button>
                ) : null}
              </div>
            ))}
          {filteredShifts.filter((shift) => shift.date === selectedDate).length === 0 ? (
            <p className="hl-empty-note">No shifts for this day.</p>
          ) : null}
        </div>
      </section>
        ) : (
          renderEmployeeMobile()
        )
      ) : null}

      {isManager ? (
        <>
          <section className="hl-card" aria-labelledby="open-shifts-title">
            <h2 id="open-shifts-title" className="hl-card-title">
              Open shifts
            </h2>
            <div className="hl-open-list" data-testid="open-shifts">
              {openShifts.length === 0 ? (
                <p className="hl-empty-note">No open shifts in this week.</p>
              ) : (
                openShifts.map((shift) => {
                  const requests = openRequests[shift.id] ?? [];
                  const targetValue = assignTargets[shift.id] ?? "";
                  return (
                    <div
                      key={shift.id}
                      className="hl-open-card"
                      data-testid="open-shift"
                      data-shift-id={shift.id}
                    >
                      <div className="hl-row">
                        <span className="hl-marker hl-marker-open">Open</span>
                        <strong>{formatShiftDate(shift.date)}</strong>
                        <span>
                          {formatTime12h(shift.startTime)} – {formatTime12h(shift.endTime)}
                        </span>
                        <span className="hl-meta">
                          {shift.areaName} · {shift.locationName}
                        </span>
                      </div>
                      <div className="hl-stack" data-testid="open-shift-requests">
                        {requests.map((request) => (
                          <div
                            key={request.id}
                            className="hl-request-row"
                            data-testid="open-shift-request"
                            data-request-id={request.id}
                            data-status={request.status}
                          >
                            <span>
                              {request.employeeName ?? `Employee ${request.employeeId}`} ·{" "}
                              {request.status.replace("_", " ")}
                            </span>
                            {request.status === "pending" ? (
                              <button
                                type="button"
                                className="hl-btn hl-btn-mint hl-btn-small"
                                disabled={busyAction}
                                onClick={() => assignShift(shift.id, { requestId: request.id })}
                              >
                                Approve
                              </button>
                            ) : null}
                          </div>
                        ))}
                      </div>
                      <div className="hl-form-actions">
                        <div className="hl-field">
                          <label className="hl-label" htmlFor={`assign-employee-${shift.id}`}>
                            Assign employee
                          </label>
                          <select
                            id={`assign-employee-${shift.id}`}
                            className="hl-input"
                            value={targetValue}
                            onChange={(event) =>
                              setAssignTargets((current) => ({
                                ...current,
                                [shift.id]: event.target.value,
                              }))
                            }
                          >
                            <option value="">Select employee</option>
                            {activeStaff.map((person) => (
                              <option key={person.id} value={person.id}>
                                {staffName(person)}
                              </option>
                            ))}
                          </select>
                        </div>
                        <button
                          type="button"
                          className="hl-btn hl-btn-primary"
                          disabled={busyAction || !targetValue}
                          onClick={() =>
                            assignShift(shift.id, { employeeId: Number(targetValue) })
                          }
                        >
                          Assign
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="hl-card" aria-labelledby="review-queue-title">
            <h2 id="review-queue-title" className="hl-card-title">
              Offers and swaps
            </h2>
            <div className="hl-stack" data-testid="review-queue">
              {acceptedOffers.length === 0 && acceptedSwaps.length === 0 ? (
                <p className="hl-empty-note">No offers or swaps awaiting review.</p>
              ) : null}
              {acceptedOffers.map((offer) => (
                <div
                  key={`offer-${offer.id}`}
                  className="hl-review-item"
                  data-testid="review-item"
                  data-kind="offer"
                  data-id={offer.id}
                >
                  <div className="hl-stack">
                    <strong>Shift offer</strong>
                    <span className="hl-meta">
                      {offer.originalEmployeeName} → {offer.acceptedByName ?? offer.targetEmployeeName}
                      {offer.shift
                        ? ` · ${formatShiftDate(offer.shift.date)} ${formatTime12h(offer.shift.startTime)} – ${formatTime12h(offer.shift.endTime)}`
                        : ""}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="hl-btn hl-btn-secondary hl-btn-small"
                    onClick={() => setReview({ kind: "offer", offer })}
                  >
                    Review
                  </button>
                </div>
              ))}
              {acceptedSwaps.map((swap) => (
                <div
                  key={`swap-${swap.id}`}
                  className="hl-review-item"
                  data-testid="review-item"
                  data-kind="swap"
                  data-id={swap.id}
                >
                  <div className="hl-stack">
                    <strong>Shift swap</strong>
                    <span className="hl-meta">
                      {swap.requesterName} ↔ {swap.targetEmployeeName}
                      {swap.requesterShift && swap.targetShift
                        ? ` · ${formatShiftDate(swap.requesterShift.date)} / ${formatShiftDate(swap.targetShift.date)}`
                        : ""}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="hl-btn hl-btn-secondary hl-btn-small"
                    onClick={() => setReview({ kind: "swap", swap })}
                  >
                    Review
                  </button>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : null}

      {dialog?.mode === "add" ? (
        <ShiftDialog
          key="add"
          mode="add"
          defaults={{ date: selectedDate, locationId: defaultLocationId, areaId: defaultAreaId }}
          locations={initialLocations}
          areas={initialAreas}
          staff={initialStaff}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            setReloadKey((key) => key + 1);
          }}
        />
      ) : null}
      {dialog?.mode === "edit" ? (
        <ShiftDialog
          key={`edit-${dialog.shift.id}`}
          mode="edit"
          shift={dialog.shift}
          defaults={{ date: selectedDate, locationId: defaultLocationId, areaId: defaultAreaId }}
          locations={initialLocations}
          areas={initialAreas}
          staff={initialStaff}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            setReloadKey((key) => key + 1);
          }}
        />
      ) : null}
      {review?.kind === "offer" ? (
        <OfferReviewDialog
          key={`offer-${review.offer.id}`}
          offer={review.offer}
          onClose={() => setReview(null)}
          onDone={() => {
            setReview(null);
            setReloadKey((key) => key + 1);
          }}
        />
      ) : null}
      {review?.kind === "swap" ? (
        <SwapReviewDialog
          key={`swap-${review.swap.id}`}
          swap={review.swap}
          onClose={() => setReview(null)}
          onDone={() => {
            setReview(null);
            setReloadKey((key) => key + 1);
          }}
        />
      ) : null}
    </div>
  );
}
