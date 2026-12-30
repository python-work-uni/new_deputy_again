"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
  type DragEvent as ReactDragEvent,
  type FormEvent,
} from "react";
import { Modal } from "@/components/Modal";
import { ShiftDialog } from "@/components/ShiftDialog";
import { WeekTemplateDialog } from "@/components/WeekTemplateDialog";
import {
  AreaDeleteDialog,
  areaUsageCounts,
  areaUsageText,
  type AreaDeleteResult,
  type AreaOptionWithUsage,
} from "@/components/AreaManagement";
import { formatAudCents, type ScheduleCosts } from "@/lib/schedule-cost";
import { computeAssignedPaidMinutes, formatAssignedHours } from "@/lib/schedule-hours";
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
  SwapRecord,
  UnavailableEntry,
} from "@/lib/rostering-types";

interface LocationOption {
  id: number;
  name: string;
}

type AreaOption = AreaOptionWithUsage;

interface AddShiftDefaults {
  date: string;
  locationId: string;
  areaId: string;
  employeeId?: string;
}

type ScheduleDialog =
  | { mode: "add"; defaults: AddShiftDefaults }
  | { mode: "edit"; shift: ShiftRecord };

type AssignFlowState =
  | {
      stage: "choose";
      shift: ShiftRecord;
      selectedEmployeeId: string;
      error: string | null;
      busy: boolean;
    }
  | {
      stage: "reassign";
      shift: ShiftRecord;
      incoming: StaffOption;
      error: string | null;
      busy: boolean;
    };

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
  costs?: ScheduleCosts;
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
  const [areas, setAreas] = useState<AreaOption[]>(initialAreas);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = todayInTimezone(timezone);
    const bounds = weekBounds(initialWeekStart, "monday");
    return today >= bounds.startDate && today <= bounds.endDate ? today : initialWeekStart;
  });
  const [dialog, setDialog] = useState<ScheduleDialog | null>(null);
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
  const [manageOpen, setManageOpen] = useState(false);
  const [showAreaForm, setShowAreaForm] = useState(false);
  const [areaFormName, setAreaFormName] = useState("");
  const [areaFormColour, setAreaFormColour] = useState("#3d1cba");
  const [areaFormError, setAreaFormError] = useState<string | null>(null);
  const [areaActionError, setAreaActionError] = useState<string | null>(null);
  const [areaBusy, setAreaBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AreaOption | null>(null);
  const [draggingEmployeeId, setDraggingEmployeeId] = useState<number | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const [assignFlow, setAssignFlow] = useState<AssignFlowState | null>(null);
  const [assignTrigger, setAssignTrigger] = useState<HTMLElement | null>(null);
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const [weekTemplateOpen, setWeekTemplateOpen] = useState(false);
  const [weekTemplateTrigger, setWeekTemplateTrigger] = useState<HTMLElement | null>(null);
  const [copyWeekOpen, setCopyWeekOpen] = useState(false);
  const [copyWeekMode, setCopyWeekMode] = useState<"slots" | "assigned">("slots");
  const [copyWeekError, setCopyWeekError] = useState<string | null>(null);
  const [copyWeekBusy, setCopyWeekBusy] = useState(false);
  const [copyWeekTrigger, setCopyWeekTrigger] = useState<HTMLElement | null>(null);
  const [publishAllOpen, setPublishAllOpen] = useState(false);
  const [publishAllMode, setPublishAllMode] = useState<
    "assigned" | "assigned_and_delete_unassigned" | "all"
  >("assigned");
  const [publishAllError, setPublishAllError] = useState<string | null>(null);
  const [publishAllBusy, setPublishAllBusy] = useState(false);
  const [publishAllTrigger, setPublishAllTrigger] = useState<HTMLElement | null>(null);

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

  async function cloneShiftImmediately(shift: ShiftRecord) {
    setActionError(null);
    try {
      const response = await fetch(`/api/shifts/${shift.id}/clone`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setActionError(data.error ?? "Could not copy the shift.");
        return;
      }
      setReloadKey((key) => key + 1);
    } catch {
      setActionError("Network error: could not copy the shift right now. Check your connection.");
    }
  }

  async function deleteShiftImmediately(shift: ShiftRecord) {
    setActionError(null);
    try {
      const response = await fetch(`/api/shifts/${shift.id}`, { method: "DELETE" });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setActionError(data.error ?? "Could not delete the shift.");
        return;
      }
      setReloadKey((key) => key + 1);
    } catch {
      setActionError("Network error: could not delete the shift right now. Check your connection.");
    }
  }

  async function loadDefaultShiftsNow() {
    setActionError(null);
    setActionStatus(null);
    if (targetLocationId === null) {
      setActionError("Select a location before loading default shifts.");
      return;
    }
    setBusyAction(true);
    try {
      const response = await fetch("/api/schedule/load-defaults", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weekStart, locationId: targetLocationId }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        createdCount?: number;
        skippedCount?: number;
        error?: string;
      };
      if (!response.ok) {
        setActionError(data.error ?? "Could not load default shifts.");
        return;
      }
      setActionStatus(
        `Loaded default shifts: created ${Number(data.createdCount ?? 0)}, skipped ${Number(data.skippedCount ?? 0)}.`,
      );
      setReloadKey((key) => key + 1);
    } catch {
      setActionError(
        "Network error: could not load default shifts right now. Check your connection.",
      );
    } finally {
      setBusyAction(false);
    }
  }

  function openCopyWeekDialog(trigger: HTMLElement) {
    setCopyWeekTrigger(trigger);
    setCopyWeekMode("slots");
    setCopyWeekError(null);
    setCopyWeekOpen(true);
  }

  async function confirmCopyWeek() {
    setCopyWeekError(null);
    if (targetLocationId === null) {
      setCopyWeekError("Select a location before copying the previous week.");
      return;
    }
    setCopyWeekBusy(true);
    try {
      const response = await fetch("/api/schedule/copy-week", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weekStart,
          locationId: targetLocationId,
          mode: copyWeekMode,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        createdCount?: number;
        skippedExistingCount?: number;
        unassigned?: Array<{ employeeName?: string; reason?: string }>;
        error?: string;
      };
      if (!response.ok) {
        setCopyWeekError(data.error ?? "Could not copy the previous week.");
        return;
      }
      setCopyWeekOpen(false);
      setActionError(null);
      let summary = `Copied previous week: created ${Number(data.createdCount ?? 0)}, skipped ${Number(data.skippedExistingCount ?? 0)}.`;
      if (Array.isArray(data.unassigned) && data.unassigned.length > 0) {
        summary += ` Unassigned: ${data.unassigned
          .map((item) => `${item.employeeName ?? "Employee"} (${item.reason ?? "conflict"})`)
          .join(", ")}.`;
      }
      setActionStatus(summary);
      setReloadKey((key) => key + 1);
    } catch {
      setCopyWeekError(
        "Network error: could not copy the previous week right now. Check your connection.",
      );
    } finally {
      setCopyWeekBusy(false);
    }
  }

  async function submitPublishAll(
    mode: "assigned" | "assigned_and_delete_unassigned" | "all",
    fromDialog: boolean,
  ) {
    if (fromDialog) {
      setPublishAllError(null);
    } else {
      setActionError(null);
      setActionStatus(null);
    }
    setBusyAction(true);
    setPublishAllBusy(true);
    try {
      const response = await fetch("/api/shifts/publish-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weekStart,
          ...(locationId ? { locationId: Number(locationId) } : {}),
          mode,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        published?: number;
        assignedPublished?: number;
        openPublished?: number;
        unassignedDeleted?: number;
        unassignedRemaining?: number;
        error?: string;
      };
      if (!response.ok) {
        const message = data.error ?? "Could not publish drafts.";
        if (fromDialog) {
          setPublishAllError(message);
        } else {
          setActionError(message);
        }
        return;
      }
      setPublishAllOpen(false);
      setPublishAllError(null);
      setActionError(null);
      setActionStatus(
        `Published ${Number(data.published ?? 0)} drafts (${Number(data.assignedPublished ?? 0)} assigned, ${Number(data.openPublished ?? 0)} open; ${Number(data.unassignedDeleted ?? 0)} unassigned deleted, ${Number(data.unassignedRemaining ?? 0)} remaining).`,
      );
      setReloadKey((key) => key + 1);
    } catch {
      const message =
        "Network error: could not publish drafts right now. Check your connection.";
      if (fromDialog) {
        setPublishAllError(message);
      } else {
        setActionError(message);
      }
    } finally {
      setBusyAction(false);
      setPublishAllBusy(false);
    }
  }

  function handlePublishAllClick(trigger: HTMLElement) {
    setActionError(null);
    if (unassignedDrafts === 0) {
      void submitPublishAll("assigned", false);
      return;
    }
    setPublishAllTrigger(trigger);
    setPublishAllMode("assigned");
    setPublishAllError(null);
    setPublishAllOpen(true);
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
  const scheduleWeekShifts = useMemo(() => {
    if (!schedule) return [];
    return schedule.shifts.filter((shift) => shift.date >= weekStart && shift.date <= weekEnd);
  }, [schedule, weekStart, weekEnd]);
  const targetLocationId = locationId
    ? Number(locationId)
    : initialLocations[0]
      ? Number(initialLocations[0].id)
      : null;
  const targetLocationName =
    targetLocationId === null
      ? ""
      : initialLocations.find((location) => Number(location.id) === targetLocationId)?.name ?? "";
  const assignedDrafts = scheduleWeekShifts.filter(
    (shift) => shift.status === "draft" && shift.employeeId !== null,
  ).length;
  const unassignedDrafts = scheduleWeekShifts.filter(
    (shift) => shift.status === "draft" && shift.employeeId === null,
  ).length;
  const assignedDraftCount = assignedDrafts;
  const unassignedDraftCount = unassignedDrafts;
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
    const areaIds = new Set(areas.map((area) => area.id));
    const occupiedCells = new Set(
      allShifts
        .filter((shift) => areaIds.has(shift.areaId))
        .map((shift) => `${shift.areaId}:${shift.date}`),
    );
    return {
      empty: Math.max(0, areas.length * 7 - occupiedCells.size),
      published: allShifts.filter((shift) => shift.status === "published" && !shift.isOpen).length,
      draft: allShifts.filter((shift) => shift.status === "draft").length,
      open: openShifts.length,
      warning: allShifts.filter((shift) => shift.warnings.length > 0).length,
      leave: leave.length,
      unavailable: unavailable.length,
    };
  }, [schedule, openShifts.length, leave.length, unavailable.length, areas, weekStart, weekEnd]);

  const legendItems = [
    { key: "empty", label: "Empty", colour: "#ffffff" },
    { key: "published", label: "Published", colour: "#d2f8d9" },
    { key: "draft", label: "Draft", colour: "#f3f2fb" },
    { key: "open", label: "Open", colour: "#f9eef5" },
    { key: "warning", label: "Warning", colour: "#fff5f4" },
    { key: "leave", label: "Leave", colour: "#fffaea" },
    { key: "unavailable", label: "Unavailable", colour: "#ece3ff" },
  ] as const;

  const activeStaff = initialStaff
    .filter((person) => person.active)
    .sort((a, b) => a.id - b.id);
  const assignedPaidMinutes = useMemo(
    () =>
      computeAssignedPaidMinutes({
        weekStart,
        shifts: schedule?.shifts ?? [],
        locationId: locationId ? Number(locationId) : null,
      }),
    [schedule, weekStart, locationId],
  );
  const defaultLocationId = locationId || (initialLocations[0] ? String(initialLocations[0].id) : "");
  const defaultAreaId = areas[0] ? String(areas[0].id) : "";
  const weeklyCents = Number(schedule?.costs?.weeklyCents ?? 0);
  const dailyCentsFor = (date: string): number =>
    Number(schedule?.costs?.dailyCents?.[date] ?? 0);
  const selectedDayCents = dailyCentsFor(selectedDate);

  function staffById(id: number): StaffOption | null {
    return activeStaff.find((person) => person.id === id) ?? null;
  }

  async function refreshAreas(): Promise<void> {
    if (!isManager) return;
    try {
      const response = await fetch("/api/areas");
      if (!response.ok) return;
      const data = (await response.json().catch(() => ({}))) as { areas?: AreaOption[] };
      if (Array.isArray(data.areas)) {
        setAreas(
          data.areas.map((area) => ({
            id: Number(area.id),
            name: String(area.name),
            colour: String(area.colour),
            staffCount: Number(area.staffCount ?? 0),
            shiftCount: Number(area.shiftCount ?? 0),
            clockSessionCount: Number(area.clockSessionCount ?? 0),
            timesheetEntryCount: Number(area.timesheetEntryCount ?? 0),
          })),
        );
      }
    } catch {
      // Keep the current role-scoped area list when a background refresh fails.
    }
  }

  async function handleSaveArea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAreaFormError(null);
    setAreaActionError(null);
    setAreaBusy(true);
    try {
      const response = await fetch("/api/areas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: areaFormName, colour: areaFormColour }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        area?: { id: number; name: string; colour: string };
        error?: string;
      };
      if (!response.ok || !data.area) {
        setAreaFormError(data.error ?? "Could not save area.");
        return;
      }
      const created = data.area;
      setAreas((current) => [
        ...current,
        {
          id: Number(created.id),
          name: String(created.name),
          colour: String(created.colour),
          staffCount: 0,
          shiftCount: 0,
          clockSessionCount: 0,
          timesheetEntryCount: 0,
        },
      ]);
      setShowAreaForm(false);
      setAreaFormError(null);
      setAreaFormName("");
      setAreaFormColour("#3d1cba");
      void refreshAreas();
    } catch {
      setAreaFormError("Network error: could not save area right now. Check your connection.");
    } finally {
      setAreaBusy(false);
    }
  }

  function handleAreaDeleted(result: AreaDeleteResult) {
    const target = deleteTarget;
    setDeleteTarget(null);
    setAreaActionError(null);
    if (!target) {
      void refreshAreas();
      return;
    }
    const moved = areaUsageCounts(target);
    setAreas((current) =>
      current
        .filter((area) => area.id !== target.id)
        .map((area) =>
          result.replacementAreaId !== null && area.id === result.replacementAreaId
            ? {
                ...area,
                staffCount: Number(area.staffCount ?? 0) + moved.staffCount,
                shiftCount: Number(area.shiftCount ?? 0) + moved.shiftCount,
                clockSessionCount: Number(area.clockSessionCount ?? 0) + moved.clockSessionCount,
                timesheetEntryCount:
                  Number(area.timesheetEntryCount ?? 0) + moved.timesheetEntryCount,
              }
            : area,
        ),
    );
    setReloadKey((key) => key + 1);
    void refreshAreas();
  }

  function shiftPatchPayload(shift: ShiftRecord, employeeId: number) {
    return {
      employeeId,
      locationId: shift.locationId,
      areaId: shift.areaId,
      date: shift.date,
      startTime: shift.startTime,
      endTime: shift.endTime,
      breakMinutes: shift.breakMinutes,
      notes: shift.notes,
      status: shift.status,
    };
  }

  async function performAssignment(
    shift: ShiftRecord,
    employeeId: number,
  ): Promise<{ ok: true } | { ok: false; error: string }> {
    try {
      const isOpenPublished = shift.employeeId === null && shift.status === "published";
      const response = isOpenPublished
        ? await fetch(`/api/open-shifts/${shift.id}/assign`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ employeeId }),
          })
        : await fetch(`/api/shifts/${shift.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(shiftPatchPayload(shift, employeeId)),
          });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        return { ok: false, error: data.error ?? "Could not assign the shift." };
      }
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: "Network error: could not assign the shift right now. Check your connection.",
      };
    }
  }

  function openAssignChooser(shift: ShiftRecord, trigger: HTMLElement | null) {
    setAssignTrigger(trigger);
    setAssignFlow({
      stage: "choose",
      shift,
      selectedEmployeeId: "",
      error: null,
      busy: false,
    });
  }

  function openReassignConfirmation(
    shift: ShiftRecord,
    incoming: StaffOption,
    trigger: HTMLElement | null,
  ) {
    setAssignTrigger(trigger);
    setAssignFlow({
      stage: "reassign",
      shift,
      incoming,
      error: null,
      busy: false,
    });
  }

  async function submitChooser() {
    if (!assignFlow || assignFlow.stage !== "choose") return;
    if (assignFlow.selectedEmployeeId === "") return;
    const incoming = staffById(Number(assignFlow.selectedEmployeeId));
    if (!incoming) {
      setAssignFlow({
        ...assignFlow,
        error: "Select an active employee.",
      });
      return;
    }
    const shift = assignFlow.shift;
    if (shift.employeeId !== null && shift.employeeId === incoming.id) {
      setAssignFlow(null);
      return;
    }
    if (shift.employeeId !== null && shift.employeeId !== incoming.id) {
      setAssignFlow({
        stage: "reassign",
        shift,
        incoming,
        error: null,
        busy: false,
      });
      return;
    }
    setAssignFlow({ ...assignFlow, busy: true, error: null });
    const result = await performAssignment(shift, incoming.id);
    if (!result.ok) {
      setAssignFlow({ ...assignFlow, busy: false, error: result.error });
      return;
    }
    setAssignFlow(null);
    setActionError(null);
    setReloadKey((key) => key + 1);
  }

  async function confirmReassign() {
    if (!assignFlow || assignFlow.stage !== "reassign") return;
    const current = assignFlow;
    setAssignFlow({ ...current, busy: true, error: null });
    const result = await performAssignment(current.shift, current.incoming.id);
    if (!result.ok) {
      setAssignFlow({ ...current, busy: false, error: result.error });
      return;
    }
    setAssignFlow(null);
    setActionError(null);
    setReloadKey((key) => key + 1);
  }

  function draggedEmployeeIdFromEvent(event: ReactDragEvent<HTMLElement>): number | null {
    try {
      const raw = event.dataTransfer?.getData("text/plain");
      if (raw) {
        const parsed = Number(raw);
        if (Number.isInteger(parsed) && parsed > 0) return parsed;
      }
    } catch {
      // Fall back to in-memory drag state when dataTransfer reads are blocked.
    }
    return draggingEmployeeId;
  }

  function startEmployeeDrag(event: ReactDragEvent<HTMLElement>, employeeId: number) {
    event.dataTransfer.setData("text/plain", String(employeeId));
    event.dataTransfer.effectAllowed = "move";
    setDraggingEmployeeId(employeeId);
  }

  function endEmployeeDrag() {
    setDraggingEmployeeId(null);
    setDragOverKey(null);
  }

  function handleDragEnter(event: ReactDragEvent<HTMLElement>, key: string) {
    event.preventDefault();
    setDragOverKey(key);
  }

  function handleDragOver(event: ReactDragEvent<HTMLElement>, key: string) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDragOverKey(key);
  }

  function handleDragLeave(event: ReactDragEvent<HTMLElement>, key: string) {
    const related = event.relatedTarget;
    if (related instanceof Node && event.currentTarget.contains(related)) return;
    setDragOverKey((current) => (current === key ? null : current));
  }

  async function dropAssignOnShift(event: ReactDragEvent<HTMLElement>, shift: ShiftRecord) {
    event.preventDefault();
    const employeeId = draggedEmployeeIdFromEvent(event);
    setDragOverKey(null);
    setDraggingEmployeeId(null);
    if (employeeId === null) return;
    const incoming = staffById(employeeId);
    if (!incoming) return;
    if (shift.employeeId !== null && shift.employeeId === employeeId) return;
    if (shift.employeeId !== null) {
      openReassignConfirmation(shift, incoming, null);
      return;
    }
    const result = await performAssignment(shift, employeeId);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    setActionError(null);
    setReloadKey((key) => key + 1);
  }

  function dropEmployeeOnCell(
    event: ReactDragEvent<HTMLElement>,
    areaId: number,
    date: string,
  ) {
    event.preventDefault();
    const employeeId = draggedEmployeeIdFromEvent(event);
    setDragOverKey(null);
    setDraggingEmployeeId(null);
    if (employeeId === null) return;
    const incoming = staffById(employeeId);
    if (!incoming) return;
    setAreaActionError(null);
    setManageOpen(false);
    setDialog({
      mode: "add",
      defaults: {
        date,
        locationId: defaultLocationId,
        areaId: String(areaId),
        employeeId: String(employeeId),
      },
    });
  }

  function renderShiftBlock(shift: ShiftRecord) {
    const dropKey = `shift-${shift.id}`;
    const isEmptySlot = shift.employeeId === null && shift.status === "draft";
    const canQuickDelete = shift.status === "draft" && shift.hasLinkedTimesheets === false;
    return (
      <div
        key={shift.id}
        className={`hl-sched-block${isEmptySlot ? " hl-sched-block-empty" : ""}`}
        data-testid="shift-block"
        data-shift-id={shift.id}
        data-date={shift.date}
        data-status={shift.status}
        data-open={shift.employeeId === null ? "true" : "false"}
        data-empty-slot={isEmptySlot ? "true" : undefined}
        {...(shift.employeeId !== null ? { "data-employee-id": shift.employeeId } : {})}
        data-warning={shift.warnings.length > 0 ? "true" : "false"}
        data-drag-over={isManager && dragOverKey === dropKey ? "true" : undefined}
        onClick={
          isManager
            ? () => {
                setManageOpen(false);
                setDialog({ mode: "edit", shift });
              }
            : undefined
        }
        onDragEnter={isManager ? (event) => handleDragEnter(event, dropKey) : undefined}
        onDragOver={isManager ? (event) => handleDragOver(event, dropKey) : undefined}
        onDragLeave={isManager ? (event) => handleDragLeave(event, dropKey) : undefined}
        onDrop={isManager ? (event) => void dropAssignOnShift(event, shift) : undefined}
      >
        <span className="hl-sched-block-name">{shift.employeeId === null ? "Open" : shift.employeeName}</span>
        {isEmptySlot ? (
          <span className="hl-empty-slot-badge" data-testid="empty-slot-badge">
            Empty slot
          </span>
        ) : null}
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
              className="hl-shift-action"
              data-testid="copy-shift"
              aria-label="Copy"
              title="Copy"
              onClick={(event) => {
                event.stopPropagation();
                void cloneShiftImmediately(shift);
              }}
            >
              <span aria-hidden="true">⧉</span>
            </button>
            {canQuickDelete ? (
              <button
                type="button"
                className="hl-shift-action hl-shift-action-danger"
                data-testid="delete-shift"
                aria-label="Delete"
                title="Delete"
                onClick={(event) => {
                  event.stopPropagation();
                  void deleteShiftImmediately(shift);
                }}
              >
                <span aria-hidden="true">✕</span>
              </button>
            ) : null}
            <button
              type="button"
              className="hl-shift-action"
              aria-label="Edit"
              title="Edit"
              onClick={(event) => {
                event.stopPropagation();
                setManageOpen(false);
                setDialog({ mode: "edit", shift });
              }}
            >
              <span aria-hidden="true">✎</span>
            </button>
            <button
              type="button"
              className="hl-shift-action"
              data-testid="assign-shift"
              aria-label="Assign"
              title="Assign"
              onClick={(event) => {
                event.stopPropagation();
                openAssignChooser(shift, event.currentTarget);
              }}
            >
              <span aria-hidden="true">＋</span>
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

  function renderMobileShiftRow(shift: ShiftRecord) {
    const areaName = shift.areaName;
    const unassigned = shift.employeeId === null;
    const isEmptySlot = shift.employeeId === null && shift.status === "draft";
    const canQuickDelete = shift.status === "draft" && shift.hasLinkedTimesheets === false;
    const rowContent = (
      <>
        <span
          className={`hl-dep-avatar ${unassigned ? "hl-dep-avatar-open" : ""}`}
          aria-hidden="true"
        >
          {unassigned ? "👤" : initialsOf(shift.employeeName)}
        </span>
        <span className="hl-dep-shift-copy">
          <strong>{unassigned ? "Open Shift" : shift.employeeName}</strong>
          {isEmptySlot ? (
            <span className="hl-empty-slot-badge" data-testid="empty-slot-badge">
              Empty slot
            </span>
          ) : null}
          <span>
            {formatTime12h(shift.startTime)} - {formatTime12h(shift.endTime)} at {areaName}
          </span>
          {shift.warnings.length > 0 ? (
            <span className="hl-sched-warning" data-testid="shift-warning">
              Warning: {shift.warnings.map((warning) => warning.message).join("; ")}
            </span>
          ) : null}
        </span>
        <span className="hl-dep-row-chevron" aria-hidden="true">
          ›
        </span>
      </>
    );
    const rowAttrs = {
      "data-testid": "mobile-shift",
      "data-shift-id": shift.id,
      "data-status": shift.status,
      "data-open": shift.employeeId === null ? "true" : "false",
      "data-empty-slot": isEmptySlot ? "true" : undefined,
      "data-warning": shift.warnings.length > 0 ? "true" : "false",
      ...(shift.employeeId !== null ? { "data-employee-id": shift.employeeId } : {}),
    } as const;
    if (!isManager) {
      return (
        <Link
          key={shift.id}
          href={`/shifts/${shift.id}`}
          className={`hl-mobile-shift hl-dep-shift-row${isEmptySlot ? " hl-mobile-shift-empty" : ""}`}
          {...rowAttrs}
        >
          {rowContent}
        </Link>
      );
    }
    return (
      <div
        key={shift.id}
        className={`hl-mobile-shift hl-dep-shift-row hl-dep-shift-row-manager${isEmptySlot ? " hl-mobile-shift-empty" : ""}`}
        {...rowAttrs}
      >
        <Link href={`/shifts/${shift.id}`} className="hl-dep-shift-main">
          {rowContent}
        </Link>
        <div className="hl-dep-shift-actions">
          <button
            type="button"
            className="hl-dep-assign-btn hl-shift-action"
            data-testid="copy-shift"
            aria-label="Copy"
            title="Copy"
            onClick={(event) => {
              event.stopPropagation();
              void cloneShiftImmediately(shift);
            }}
          >
            Copy
          </button>
          {canQuickDelete ? (
            <button
              type="button"
              className="hl-dep-assign-btn hl-shift-action hl-shift-action-danger"
              data-testid="delete-shift"
              aria-label="Delete"
              title="Delete"
              onClick={(event) => {
                event.stopPropagation();
                void deleteShiftImmediately(shift);
              }}
            >
              Delete
            </button>
          ) : null}
          <button
            type="button"
            className="hl-dep-assign-btn hl-shift-action"
            data-testid="assign-shift"
            aria-label="Assign"
            title="Assign"
            onClick={(event) => {
              event.stopPropagation();
              openAssignChooser(shift, event.currentTarget);
            }}
          >
            Assign
          </button>
        </div>
      </div>
    );
  }

  function renderMobileWeekBlock(shift: ShiftRecord) {
    const unassigned = shift.employeeId === null;
    const isEmptySlot = shift.employeeId === null && shift.status === "draft";
    const canQuickDelete = shift.status === "draft" && shift.hasLinkedTimesheets === false;
    const content = (
      <>
        <span>{compactTime(shift.startTime)}</span>
        <span>{compactTime(shift.endTime)}</span>
        {unassigned ? (
          <span className="hl-dep-block-person">👤 1</span>
        ) : (
          <span className="hl-dep-block-name">{(shift.employeeName ?? "").split(" ")[0]}</span>
        )}
        {unassigned ? (
          <span className="hl-dep-block-badge hl-dep-badge-open">OPEN</span>
        ) : pendingDates.includes(shift.date) ? (
          <span className="hl-dep-block-badge hl-dep-badge-pending">PENDING</span>
        ) : null}
        {isEmptySlot ? (
          <span className="hl-empty-slot-badge" data-testid="empty-slot-badge">
            Empty slot
          </span>
        ) : null}
      </>
    );
    const attrs = {
      "data-testid": "deputy-week-block",
      "data-shift-id": shift.id,
      "data-status": shift.status,
      "data-open": shift.employeeId === null ? "true" : "false",
      "data-empty-slot": isEmptySlot ? "true" : undefined,
    } as const;
    if (!isManager) {
      return (
        <Link
          key={shift.id}
          href={`/shifts/${shift.id}`}
          className={`hl-dep-week-block${isEmptySlot ? " hl-week-block-empty" : ""}`}
          {...attrs}
        >
          {content}
        </Link>
      );
    }
    return (
      <div
        key={shift.id}
        className={`hl-dep-week-block hl-dep-week-block-manager${isEmptySlot ? " hl-week-block-empty" : ""}`}
        {...attrs}
      >
        <Link href={`/shifts/${shift.id}`} className="hl-dep-week-link">
          {content}
        </Link>
        <div className="hl-dep-week-actions">
          <button
            type="button"
            className="hl-dep-week-assign hl-shift-action"
            data-testid="copy-shift"
            aria-label="Copy"
            title="Copy"
            onClick={(event) => {
              event.stopPropagation();
              void cloneShiftImmediately(shift);
            }}
          >
            Copy
          </button>
          {canQuickDelete ? (
            <button
              type="button"
              className="hl-dep-week-assign hl-shift-action hl-shift-action-danger"
              data-testid="delete-shift"
              aria-label="Delete"
              title="Delete"
              onClick={(event) => {
                event.stopPropagation();
                void deleteShiftImmediately(shift);
              }}
            >
              Delete
            </button>
          ) : null}
          <button
            type="button"
            className="hl-dep-week-assign hl-shift-action"
            data-testid="assign-shift"
            aria-label="Assign"
            title="Assign"
            onClick={(event) => {
              event.stopPropagation();
              openAssignChooser(shift, event.currentTarget);
            }}
          >
            Assign
          </button>
        </div>
      </div>
    );
  }

  function renderEmployeeMobile() {
    const otherDayGroups = isManager
      ? Array.from(
          filteredShifts
            .filter((shift) => shift.date !== selectedDate)
            .reduce((map, shift) => {
              const list = map.get(shift.date) ?? [];
              list.push(shift);
              map.set(shift.date, list);
              return map;
            }, new Map<string, ShiftRecord[]>()),
        )
      : [];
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

        {isManager ? (
          <div className="hl-dep-cost-strip">
            <span className="hl-dep-cost-label">Daily cost</span>
            <strong
              data-testid="mobile-daily-cost"
              data-date={selectedDate}
              data-cents={String(selectedDayCents)}
            >
              {formatAudCents(selectedDayCents)}
            </strong>
          </div>
        ) : null}

        {mobileView === "day" ? (
          <div className="hl-dep-day-content">
            <h2 className="hl-dep-visually-hidden">Day list</h2>
            {isManager ? (
              areas.length === 0 ? (
                <div className="hl-dep-schedule-empty">
                  <p>
                    There aren&apos;t any shifts at {businessName} on {selectedLongDate}.
                  </p>
                </div>
              ) : (
                areas.map((area) => {
                  const areaShifts = selectedDayShifts.filter((shift) => shift.areaId === area.id);
                  return (
                    <section
                      key={area.id}
                      className="hl-dep-area-section"
                      aria-label={area.name}
                    >
                      <h3 className="hl-dep-area-band">{area.name}</h3>
                      {areaShifts.map((shift) => renderMobileShiftRow(shift))}
                    </section>
                  );
                })
              )
            ) : dayAreaGroups.length === 0 ? (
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
                  {areaShifts.map((shift) => renderMobileShiftRow(shift))}
                </section>
              ))
            )}
            {otherDayGroups.length > 0 ? (
              <section className="hl-dep-other-days" aria-label="Other days this week">
                <h2 className="hl-dep-visually-hidden">Other days this week</h2>
                {otherDayGroups.map(([date, dateShifts]) => (
                  <div key={date} className="hl-dep-other-day">
                    <h3 className="hl-dep-area-band">{formatShiftDate(date)}</h3>
                    {dateShifts.map((shift) => renderMobileShiftRow(shift))}
                  </div>
                ))}
              </section>
            ) : null}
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
              {isManager ? (
                areas.length === 0 ? (
                  <p className="hl-dep-schedule-empty">
                    There aren&apos;t any shifts at {businessName} this week.
                  </p>
                ) : (
                  areas.map((area) => {
                    const areaShifts = filteredShifts.filter((shift) => shift.areaId === area.id);
                    const locationLabel = areaShifts[0]?.locationName ?? businessName;
                    return (
                      <section key={area.id} className="hl-dep-week-area">
                        <h3 className="hl-dep-area-pill">
                          {area.name} - {locationLabel}
                        </h3>
                        <div className="hl-dep-week-cols">
                          {mobileWeekDays.map((date) => (
                            <div
                              key={`${area.id}-${date}`}
                              className="hl-dep-week-cell"
                              data-selected={selectedDate === date ? "true" : undefined}
                            >
                              {areaShifts
                                .filter((shift) => shift.date === date)
                                .map((shift) => renderMobileWeekBlock(shift))}
                            </div>
                          ))}
                        </div>
                      </section>
                    );
                  })
                )
              ) : weekAreaGroups.length === 0 ? (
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
                            .map((shift) => renderMobileWeekBlock(shift))}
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

  function renderManageAreasPanel() {
    if (!isManager || !manageOpen) return null;
    return (
      <section
        className="hl-manage-areas"
        data-testid="manage-areas-panel"
        aria-label="Manage shift areas"
      >
        <div className="hl-manage-areas-head">
          <h2 className="hl-card-title">Shift areas</h2>
          <div className="hl-manage-areas-actions">
            <button
              type="button"
              className="hl-btn hl-btn-secondary"
              data-testid="manage-week-template-button"
              onClick={(event) => {
                void refreshAreas();
                setWeekTemplateTrigger(event.currentTarget);
                setWeekTemplateOpen(true);
              }}
            >
              Week template
            </button>
            <button
              type="button"
              className="hl-btn hl-btn-primary"
              onClick={() => {
                setShowAreaForm(true);
                setAreaFormError(null);
                setAreaFormName("");
                setAreaFormColour("#3d1cba");
              }}
            >
              Add area
            </button>
          </div>
        </div>
        {areaActionError ? (
          <div className="hl-alert" role="alert">
            {areaActionError}
          </div>
        ) : null}
        {showAreaForm ? (
          <form
            className="hl-stack"
            data-testid="manage-area-form"
            aria-label="Add area form"
            onSubmit={handleSaveArea}
          >
            {areaFormError ? (
              <div className="hl-alert" role="alert">
                {areaFormError}
              </div>
            ) : null}
            <div className="hl-form-grid">
              <div className="hl-field">
                <label className="hl-label" htmlFor="manage-area-name">
                  Name
                </label>
                <input
                  id="manage-area-name"
                  className="hl-input"
                  value={areaFormName}
                  onChange={(event) => setAreaFormName(event.target.value)}
                />
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="manage-area-colour">
                  Colour
                </label>
                <input
                  id="manage-area-colour"
                  className="hl-input"
                  value={areaFormColour}
                  onChange={(event) => setAreaFormColour(event.target.value)}
                />
              </div>
            </div>
            <div className="hl-form-actions">
              <button type="submit" className="hl-btn hl-btn-primary" disabled={areaBusy}>
                Save area
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                onClick={() => {
                  setShowAreaForm(false);
                  setAreaFormError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}
        <div className="hl-manage-areas-list">
          {areas.map((area) => {
            const counts = areaUsageCounts(area);
            return (
              <div
                key={area.id}
                className="hl-manage-area-row"
                data-testid="manage-area-row"
                data-area-id={area.id}
                data-staff-count={counts.staffCount}
                data-shift-count={counts.shiftCount}
                data-clock-session-count={counts.clockSessionCount}
                data-timesheet-entry-count={counts.timesheetEntryCount}
              >
                <span
                  className="hl-swatch"
                  style={{ backgroundColor: area.colour }}
                  aria-hidden="true"
                />
                <div className="hl-manage-area-copy">
                  <strong>{area.name}</strong>
                  <span className="hl-meta hl-muted">{areaUsageText(area)}</span>
                </div>
                <button
                  type="button"
                  className="hl-btn hl-btn-danger hl-btn-small"
                  onClick={() => {
                    setAreaActionError(null);
                    setDeleteTarget(area);
                  }}
                >
                  Delete
                </button>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  function renderDesktopWeekGrid() {
    return (
      <section className="hl-sched-desktop" data-testid="week-grid" aria-label="Week by area schedule">
        <div className="hl-sched-sticky-head">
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
                {isManager ? (
                  <span
                    className="hl-sched-day-cost"
                    data-testid="day-cost"
                    data-date={date}
                    data-cents={String(dailyCentsFor(date))}
                  >
                    {formatAudCents(dailyCentsFor(date))}
                  </span>
                ) : null}
                {renderDayMarkers(date)}
              </div>
            ))}
          </div>
        </div>

        {areas.map((area) => (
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
              const cellKey = `cell-${area.id}-${date}`;
              const dropEnabled = isManager && cellShifts.length === 0;
              return (
                <div
                  key={`${area.id}-${date}`}
                  className="hl-area-cell"
                  data-testid="area-cell"
                  data-area-id={area.id}
                  data-date={date}
                  data-drag-over={dropEnabled && dragOverKey === cellKey ? "true" : undefined}
                  onDragEnter={dropEnabled ? (event) => handleDragEnter(event, cellKey) : undefined}
                  onDragOver={dropEnabled ? (event) => handleDragOver(event, cellKey) : undefined}
                  onDragLeave={dropEnabled ? (event) => handleDragLeave(event, cellKey) : undefined}
                  onDrop={
                    dropEnabled
                      ? (event) => dropEmployeeOnCell(event, area.id, date)
                      : undefined
                  }
                >
                  {cellShifts.map((shift) => renderShiftBlock(shift))}
                </div>
              );
            })}
          </div>
        ))}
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
        <div className="hl-alert" role="alert" data-testid="schedule-action-alert">
          {actionError}
        </div>
      ) : null}
      {actionStatus ? (
        <div className="hl-success" role="status" data-testid="schedule-action-status">
          {actionStatus}
        </div>
      ) : null}

      {isManager && schedule !== null && scheduleWeekShifts.length === 0 ? (
        <div
          className="hl-empty-week-banner"
          data-testid="empty-week-banner"
          aria-label="Empty week"
        >
          <div className="hl-empty-week-copy">
            <strong>No shifts scheduled for this week.</strong>
            <span>
              Target location:{" "}
              <span data-testid="empty-week-target-location">
                {targetLocationName || "Select a location"}
              </span>
            </span>
          </div>
          <div className="hl-form-actions">
            <button
              type="button"
              className="hl-btn hl-btn-primary"
              data-testid="empty-week-load-defaults-button"
              disabled={busyAction}
              onClick={() => void loadDefaultShiftsNow()}
            >
              Load default shifts
            </button>
            <button
              type="button"
              className="hl-btn hl-btn-secondary"
              data-testid="empty-week-copy-previous-week-button"
              onClick={(event) => openCopyWeekDialog(event.currentTarget)}
            >
              Copy previous week
            </button>
          </div>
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
                className="hl-btn hl-btn-secondary"
                data-testid="week-template-button"
                onClick={(event) => {
                  void refreshAreas();
                  setWeekTemplateTrigger(event.currentTarget);
                  setWeekTemplateOpen(true);
                }}
              >
                Week template
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                data-testid="load-default-shifts-button"
                disabled={busyAction}
                onClick={() => void loadDefaultShiftsNow()}
              >
                Load default shifts
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                data-testid="copy-previous-week-button"
                onClick={(event) => openCopyWeekDialog(event.currentTarget)}
              >
                Copy previous week
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-primary"
                onClick={() => {
                  setManageOpen(false);
                  setDialog({
                    mode: "add",
                    defaults: {
                      date: selectedDate,
                      locationId: defaultLocationId,
                      areaId: defaultAreaId,
                    },
                  });
                }}
              >
                Add shift
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                disabled={busyAction}
                onClick={(event) => handlePublishAllClick(event.currentTarget)}
              >
                Publish all drafts
              </button>
            </>
          ) : null}
        </div>
        <div className="hl-sched-summary">
          {isManager ? (
            <button
              type="button"
              className="hl-btn hl-btn-secondary"
              data-testid="manage-areas-button"
              onClick={() => {
                setAreaActionError(null);
                if (!manageOpen) void refreshAreas();
                setManageOpen((open) => !open);
              }}
            >
              Manage shift areas
            </button>
          ) : null}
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
          {isManager ? (
            <div className="hl-sched-cost-summary">
              <span className="hl-meta hl-muted">Weekly cost</span>
              <strong data-testid="weekly-cost" data-cents={String(weeklyCents)}>
                {formatAudCents(weeklyCents)}
              </strong>
            </div>
          ) : null}
        </div>
        {renderManageAreasPanel()}
      </div>

      {!isMobile ? (
        isManager ? (
          <div className="hl-sched-layout">
            <aside
              className="hl-sched-employee-list"
              data-testid="employee-list"
              aria-label="Employees"
            >
              <h2 className="hl-sched-aside-title">Employees</h2>
              <div className="hl-sched-employee-items">
                {activeStaff.map((person) => {
                  const assignedHours = formatAssignedHours(
                    assignedPaidMinutes[String(person.id)] ?? 0,
                  );
                  return (
                    <div
                      key={person.id}
                      className="hl-sched-employee-item"
                      data-testid="employee-list-item"
                      data-employee-id={person.id}
                      draggable="true"
                      onDragStart={(event) => startEmployeeDrag(event, person.id)}
                      onDragEnd={endEmployeeDrag}
                    >
                      <span className="hl-sched-employee-name">{staffName(person)}</span>
                      <span
                        className="hl-sched-employee-hours"
                        data-testid="employee-hours"
                        data-hours={assignedHours.replace(/ hrs$/, "")}
                        title={`${assignedHours} assigned in the viewed week`}
                      >
                        {assignedHours}
                      </span>
                    </div>
                  );
                })}
              </div>
            </aside>
            {renderDesktopWeekGrid()}
          </div>
        ) : (
          renderDesktopWeekGrid()
        )
      ) : null}

      {isMobile ? renderEmployeeMobile() : null}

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
          key={`add-${dialog.defaults.date}-${dialog.defaults.locationId}-${dialog.defaults.areaId}-${dialog.defaults.employeeId ?? ""}`}
          mode="add"
          defaults={dialog.defaults}
          locations={initialLocations}
          areas={areas}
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
          areas={areas}
          staff={initialStaff}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            setReloadKey((key) => key + 1);
          }}
        />
      ) : null}
      {deleteTarget ? (
        <AreaDeleteDialog
          key={`delete-area-${deleteTarget.id}`}
          area={deleteTarget}
          areas={areas}
          onClose={() => setDeleteTarget(null)}
          onDeleted={handleAreaDeleted}
        />
      ) : null}
      {assignFlow ? (
        <Modal
          key={`assign-flow-${assignFlow.shift.id}`}
          title={assignFlow.stage === "choose" ? "Assign employee" : "Reassign shift"}
          onClose={() => setAssignFlow(null)}
          returnFocusTo={assignTrigger}
        >
          {assignFlow.stage === "choose" ? (
            <div className="hl-stack">
              {assignFlow.error ? (
                <div className="hl-alert" role="alert">
                  {assignFlow.error}
                </div>
              ) : null}
              <div className="hl-field">
                <label className="hl-label" htmlFor="assign-employee-select">
                  Employee
                </label>
                <select
                  id="assign-employee-select"
                  className="hl-input"
                  value={assignFlow.selectedEmployeeId}
                  onChange={(event) =>
                    setAssignFlow((current) =>
                      current && current.stage === "choose"
                        ? { ...current, selectedEmployeeId: event.target.value, error: null }
                        : current,
                    )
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
              <div className="hl-form-actions">
                <button
                  type="button"
                  className="hl-btn hl-btn-primary"
                  disabled={assignFlow.busy || assignFlow.selectedEmployeeId === ""}
                  onClick={() => void submitChooser()}
                >
                  Assign shift
                </button>
                <button
                  type="button"
                  className="hl-btn hl-btn-secondary"
                  onClick={() => setAssignFlow(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="hl-stack">
              {assignFlow.error ? (
                <div className="hl-alert" role="alert">
                  {assignFlow.error}
                </div>
              ) : null}
              <div className="hl-dialog-grid">
                <div className="hl-dialog-section">
                  <strong>Current employee</strong>
                  <span>{assignFlow.shift.employeeName ?? "Open"}</span>
                </div>
                <div className="hl-dialog-section">
                  <strong>Incoming employee</strong>
                  <span>{staffName(assignFlow.incoming)}</span>
                </div>
              </div>
              <div className="hl-dialog-section">
                <strong>Shift</strong>
                <span>{formatShiftDate(assignFlow.shift.date)}</span>
                <span>
                  {formatTime12h(assignFlow.shift.startTime)} –{" "}
                  {formatTime12h(assignFlow.shift.endTime)}
                </span>
                <span>{assignFlow.shift.areaName}</span>
                <span className="hl-meta">{assignFlow.shift.locationName}</span>
              </div>
              <div className="hl-form-actions">
                <button
                  type="button"
                  className="hl-btn hl-btn-primary"
                  disabled={assignFlow.busy}
                  onClick={() => void confirmReassign()}
                >
                  Confirm reassign
                </button>
                <button
                  type="button"
                  className="hl-btn hl-btn-secondary"
                  onClick={() => setAssignFlow(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </Modal>
      ) : null}
      {weekTemplateOpen && isManager ? (
        <WeekTemplateDialog
          key="week-template-dialog"
          areas={areas}
          onClose={() => setWeekTemplateOpen(false)}
          returnFocusTo={weekTemplateTrigger}
        />
      ) : null}
      {copyWeekOpen && isManager ? (
        <Modal
          key="copy-week-dialog"
          title="Copy previous week"
          onClose={() => setCopyWeekOpen(false)}
          testId="copy-week-dialog"
          returnFocusTo={copyWeekTrigger}
        >
          <div className="hl-stack">
            {copyWeekError ? (
              <div className="hl-alert" role="alert">
                {copyWeekError}
              </div>
            ) : null}
            <div className="hl-dialog-section" data-testid="copy-week-target-summary">
              <strong>Target week</strong>
              <span>{targetLocationName || "Select a location"}</span>
              <span>
                {weekStart} – {weekEnd}
              </span>
            </div>
            <fieldset className="hl-week-template-days">
              <legend>Copy mode</legend>
              <label className="hl-radio-row">
                <input
                  type="radio"
                  name="copy-week-mode"
                  value="slots"
                  checked={copyWeekMode === "slots"}
                  onChange={() => setCopyWeekMode("slots")}
                />
                Slots only (Recommended)
              </label>
              <label className="hl-radio-row">
                <input
                  type="radio"
                  name="copy-week-mode"
                  value="assigned"
                  checked={copyWeekMode === "assigned"}
                  onChange={() => setCopyWeekMode("assigned")}
                />
                Include assigned staff
              </label>
            </fieldset>
            <div className="hl-form-actions">
              <button
                type="button"
                className="hl-btn hl-btn-primary"
                data-testid="confirm-copy-week"
                disabled={copyWeekBusy}
                onClick={() => void confirmCopyWeek()}
              >
                Confirm copy
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                onClick={() => setCopyWeekOpen(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
      {publishAllOpen && isManager ? (
        <Modal
          key="publish-all-dialog"
          title="Publish all drafts"
          onClose={() => setPublishAllOpen(false)}
          testId="publish-all-dialog"
          returnFocusTo={publishAllTrigger}
        >
          <div className="hl-stack">
            {publishAllError ? (
              <div className="hl-alert" role="alert">
                {publishAllError}
              </div>
            ) : null}
            <div className="hl-dialog-section" data-testid="publish-all-counts">
              {`${assignedDraftCount} assigned ${assignedDraftCount === 1 ? "draft" : "drafts"}, ${unassignedDraftCount} unassigned ${unassignedDraftCount === 1 ? "draft" : "drafts"}`}
            </div>
            <fieldset className="hl-week-template-days">
              <legend>Publish options</legend>
              <label className="hl-radio-row">
                <input
                  type="radio"
                  name="publish-all-mode"
                  value="assigned"
                  checked={publishAllMode === "assigned"}
                  onChange={() => setPublishAllMode("assigned")}
                />
                Publish assigned shifts only
              </label>
              <label className="hl-radio-row">
                <input
                  type="radio"
                  name="publish-all-mode"
                  value="assigned_and_delete_unassigned"
                  checked={publishAllMode === "assigned_and_delete_unassigned"}
                  onChange={() => setPublishAllMode("assigned_and_delete_unassigned")}
                />
                {"Publish assigned shifts & delete unassigned drafts"}
              </label>
              <label className="hl-radio-row">
                <input
                  type="radio"
                  name="publish-all-mode"
                  value="all"
                  checked={publishAllMode === "all"}
                  onChange={() => setPublishAllMode("all")}
                />
                Publish all (including unassigned as Open shifts)
              </label>
            </fieldset>
            <div className="hl-form-actions">
              <button
                type="button"
                className="hl-btn hl-btn-primary"
                data-testid="confirm-publish-all"
                disabled={publishAllBusy}
                onClick={() => void submitPublishAll(publishAllMode, true)}
              >
                Confirm publish
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                onClick={() => setPublishAllOpen(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </Modal>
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
