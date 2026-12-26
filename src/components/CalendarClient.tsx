"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Modal } from "@/components/Modal";
import {
  LEAVE_TYPE_LABELS,
  addDays,
  formatShiftDate,
  formatTime12h,
  todayInTimezone,
  weekBounds,
  weekdayIndexMondayFirst,
} from "@/lib/rostering";
import type {
  CoworkerOption,
  OfferRecord,
  ShiftRecord,
  SwapRecord,
} from "@/lib/rostering-types";

interface CalendarData {
  weekStart: string;
  weekEnd: string;
  shifts: ShiftRecord[];
  totals: { shiftCount: number; totalMinutes: number; totalHours: number };
  leave: Array<{
    id: number;
    type: string;
    startDate: string;
    endDate: string;
    status: string;
  }>;
  unavailable: Array<{ date: string; source: "date_block" | "weekly_unavailable" }>;
  openShifts: ShiftRecord[];
  coworkers: CoworkerOption[];
}

interface OpenShiftData {
  openShifts: ShiftRecord[];
  myRequests: Array<{ id: number; shiftId: number; status: string }>;
}

const SHORT_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function durationLabel(minutes: number): string {
  const hours = Number((minutes / 60).toFixed(2));
  return `${hours} h`;
}

function CalendarShiftCard({
  shift,
  pendingOfferId,
  pendingSwapId,
  onOffer,
  onSwap,
  onWithdrawOffer,
  onWithdrawSwap,
}: {
  shift: ShiftRecord;
  pendingOfferId: number | null;
  pendingSwapId: number | null;
  onOffer: (shift: ShiftRecord) => void;
  onSwap: (shift: ShiftRecord) => void;
  onWithdrawOffer: (offerId: number) => void;
  onWithdrawSwap: (swapId: number) => void;
}) {
  return (
    <div
      className="hl-cal-card"
      data-testid="calendar-shift"
      data-shift-id={shift.id}
      data-date={shift.date}
      data-status={shift.status}
      data-offer-pending={shift.offerPending ? "true" : "false"}
      data-swap-pending={shift.swapPending ? "true" : "false"}
    >
      <strong>
        {formatTime12h(shift.startTime)} – {formatTime12h(shift.endTime)}
      </strong>
      <span>{shift.areaName}</span>
      <span>{shift.locationName}</span>
      <span>Break: {shift.breakMinutes} min</span>
      <span>Duration: {durationLabel(shift.durationMinutes)}</span>
      <span>Published</span>
      {shift.offerPending ? <span>Offer pending</span> : null}
      {shift.swapPending ? <span>Swap pending</span> : null}
      <div className="hl-cal-card-actions">
        {shift.offerPending && pendingOfferId !== null ? (
          <button
            type="button"
            className="hl-btn hl-btn-danger"
            onClick={() => onWithdrawOffer(pendingOfferId)}
          >
            Withdraw offer
          </button>
        ) : (
          <button type="button" className="hl-btn hl-btn-secondary" onClick={() => onOffer(shift)}>
            Offer shift
          </button>
        )}
        {shift.swapPending && pendingSwapId !== null ? (
          <button
            type="button"
            className="hl-btn hl-btn-danger"
            onClick={() => onWithdrawSwap(pendingSwapId)}
          >
            Withdraw swap
          </button>
        ) : (
          <button type="button" className="hl-btn hl-btn-secondary" onClick={() => onSwap(shift)}>
            Request swap
          </button>
        )}
      </div>
    </div>
  );
}

function OfferDialog({
  shift,
  coworkers,
  onClose,
  onDone,
}: {
  shift: ShiftRecord;
  coworkers: CoworkerOption[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [target, setTarget] = useState("location");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload =
        target === "location"
          ? { shiftId: shift.id, targetType: "location", note }
          : {
              shiftId: shift.id,
              targetType: "employee",
              targetEmployeeId: Number(target.replace("employee:", "")),
              note,
            };
      const response = await fetch("/api/shift-offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not send the offer.");
        return;
      }
      onDone();
    } catch {
      setError("Network error: could not send the offer right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Offer shift" onClose={onClose}>
      <form className="hl-stack" onSubmit={submit}>
        {error ? (
          <div className="hl-alert" role="alert">
            {error}
          </div>
        ) : null}
        <div className="hl-dialog-section">
          <strong>Shift</strong>
          <span>
            {formatShiftDate(shift.date)} · {formatTime12h(shift.startTime)} –{" "}
            {formatTime12h(shift.endTime)}
          </span>
          <span className="hl-meta">
            {shift.areaName} · {shift.locationName}
          </span>
        </div>
        <div className="hl-field">
          <label className="hl-label" htmlFor="offer-target">
            Offer to
          </label>
          <select
            id="offer-target"
            className="hl-input"
            value={target}
            onChange={(event) => setTarget(event.target.value)}
          >
            <option value="location">Whole location</option>
            {coworkers.map((coworker) => (
              <option key={coworker.id} value={`employee:${coworker.id}`}>
                {coworker.name}
              </option>
            ))}
          </select>
        </div>
        <div className="hl-field">
          <label className="hl-label" htmlFor="offer-note">
            Note
          </label>
          <textarea
            id="offer-note"
            className="hl-input"
            rows={2}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        <div className="hl-form-actions">
          <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
            Send offer
          </button>
          <button type="button" className="hl-btn hl-btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

function SwapDialog({
  shift,
  targetShifts,
  onClose,
  onDone,
}: {
  shift: ShiftRecord;
  targetShifts: ShiftRecord[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [targetId, setTargetId] = useState(targetShifts[0] ? String(targetShifts[0].id) : "");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!targetId) {
      setError("Choose a shift to swap with.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/shift-swaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requesterShiftId: shift.id,
          targetShiftId: Number(targetId),
          note,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not send the swap request.");
        return;
      }
      onDone();
    } catch {
      setError("Network error: could not send the swap request right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Request swap" onClose={onClose}>
      <form className="hl-stack" onSubmit={submit}>
        {error ? (
          <div className="hl-alert" role="alert">
            {error}
          </div>
        ) : null}
        <div className="hl-dialog-section">
          <strong>Your shift</strong>
          <span>
            {formatShiftDate(shift.date)} · {formatTime12h(shift.startTime)} –{" "}
            {formatTime12h(shift.endTime)}
          </span>
          <span className="hl-meta">
            {shift.areaName} · {shift.locationName}
          </span>
        </div>
        <div className="hl-field">
          <label className="hl-label" htmlFor="swap-target">
            Swap with
          </label>
          <select
            id="swap-target"
            className="hl-input"
            value={targetId}
            onChange={(event) => setTargetId(event.target.value)}
          >
            {targetShifts.length === 0 ? (
              <option value="">No coworker shifts available</option>
            ) : null}
            {targetShifts.map((target) => (
              <option key={target.id} value={target.id}>
                {target.employeeName ?? "Employee"} — {formatShiftDate(target.date)}{" "}
                {formatTime12h(target.startTime)}–{formatTime12h(target.endTime)}
              </option>
            ))}
          </select>
        </div>
        <div className="hl-field">
          <label className="hl-label" htmlFor="swap-note">
            Note
          </label>
          <textarea
            id="swap-note"
            className="hl-input"
            rows={2}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        <div className="hl-form-actions">
          <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
            Send swap request
          </button>
          <button type="button" className="hl-btn hl-btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function CalendarClient({
  userId,
  initialWeekStart,
  timezone,
}: {
  userId: number;
  initialWeekStart: string;
  timezone: string;
}) {
  const [weekStart, setWeekStart] = useState(initialWeekStart);
  const [data, setData] = useState<CalendarData | null>(null);
  const [scheduleShifts, setScheduleShifts] = useState<ShiftRecord[]>([]);
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [swaps, setSwaps] = useState<SwapRecord[]>([]);
  const [openData, setOpenData] = useState<OpenShiftData>({ openShifts: [], myRequests: [] });
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = todayInTimezone(timezone);
    const bounds = weekBounds(initialWeekStart, "monday");
    return today >= bounds.startDate && today <= bounds.endDate ? today : initialWeekStart;
  });
  const [offerShift, setOfferShift] = useState<ShiftRecord | null>(null);
  const [swapShift, setSwapShift] = useState<ShiftRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    function update() {
      setIsMobile(media.matches);
    }
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const days = useMemo(() => weekBounds(weekStart, "monday").days, [weekStart]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [calendarRes, scheduleRes, offersRes, swapsRes, openRes] = await Promise.all([
          fetch(`/api/calendar?weekStart=${encodeURIComponent(weekStart)}`),
          fetch(`/api/schedule?weekStart=${encodeURIComponent(weekStart)}`),
          fetch("/api/shift-offers"),
          fetch("/api/shift-swaps"),
          fetch(`/api/open-shifts?weekStart=${encodeURIComponent(weekStart)}`),
        ]);
        const calendarJson = (await calendarRes.json().catch(() => ({}))) as CalendarData & {
          error?: string;
        };
        if (!calendarRes.ok) {
          if (!cancelled) setError(calendarJson.error ?? "Could not load your calendar.");
          return;
        }
        if (cancelled) return;
        setData(calendarJson);
        setError(null);
        if (scheduleRes.ok) {
          const scheduleJson = (await scheduleRes.json()) as { shifts?: ShiftRecord[] };
          if (!cancelled) setScheduleShifts(scheduleJson.shifts ?? []);
        }
        if (offersRes.ok) {
          const offersJson = (await offersRes.json()) as { offers?: OfferRecord[] };
          if (!cancelled) setOffers(offersJson.offers ?? []);
        }
        if (swapsRes.ok) {
          const swapsJson = (await swapsRes.json()) as { swaps?: SwapRecord[] };
          if (!cancelled) setSwaps(swapsJson.swaps ?? []);
        }
        if (openRes.ok) {
          const openJson = (await openRes.json()) as OpenShiftData;
          if (!cancelled) {
            setOpenData({
              openShifts: openJson.openShifts ?? [],
              myRequests: openJson.myRequests ?? [],
            });
          }
        }
      } catch {
        if (!cancelled) setError("Network error: could not load your calendar right now. Check your connection.");
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [weekStart, reloadKey]);

  function syncUrl(nextWeek: string) {
    window.history.replaceState(null, "", `/calendar?weekStart=${nextWeek}`);
  }

  function goToWeek(nextWeek: string) {
    setWeekStart(nextWeek);
    const today = todayInTimezone(timezone);
    const bounds = weekBounds(nextWeek, "monday");
    setSelectedDate(today >= bounds.startDate && today <= bounds.endDate ? today : nextWeek);
    syncUrl(nextWeek);
  }

  function goToToday() {
    const today = todayInTimezone(timezone);
    const currentWeek = weekBounds(today, "monday").startDate;
    setWeekStart(currentWeek);
    setSelectedDate(today);
    syncUrl(currentWeek);
  }

  async function postAction(url: string, body: unknown = {}) {
    setActionError(null);
    setBusy(true);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setActionError(json.error ?? "Could not complete the action.");
        return;
      }
      setReloadKey((key) => key + 1);
    } catch {
      setActionError("Network error: could not complete the action right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  const shifts = data?.shifts ?? [];
  const leave = data?.leave ?? [];
  const unavailable = data?.unavailable ?? [];
  const openShifts = openData.openShifts;
  const incomingOffers = offers.filter((offer) => offer.canAccept && offer.status === "pending");
  const incomingSwaps = swaps.filter((swap) => swap.canAccept && swap.status === "pending");
  const pendingOffersByShift = new Map<number, number>();
  for (const offer of offers) {
    if (
      offer.originalEmployeeId === userId &&
      offer.status === "pending" &&
      !pendingOffersByShift.has(offer.shiftId)
    ) {
      pendingOffersByShift.set(offer.shiftId, offer.id);
    }
  }
  const pendingSwapsByShift = new Map<number, number>();
  for (const swap of swaps) {
    if (
      swap.requesterId === userId &&
      (swap.status === "pending" || swap.status === "accepted") &&
      !pendingSwapsByShift.has(swap.requesterShiftId)
    ) {
      pendingSwapsByShift.set(swap.requesterShiftId, swap.id);
    }
  }

  const targetShifts = scheduleShifts.filter(
    (shift) =>
      shift.status === "published" &&
      shift.employeeId !== null &&
      shift.employeeId !== userId &&
      shift.id !== swapShift?.id,
  );

  function renderMarkers(date: string) {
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
          >
            Leave: {LEAVE_TYPE_LABELS[entry.type] ?? entry.type}
          </span>
        ))}
        {dayUnavailable.map((entry) => (
          <span
            key={`unavail-${entry.date}`}
            className="hl-marker hl-marker-unavailable"
            data-testid="unavailable-marker"
            data-date={entry.date}
            data-source={entry.source}
          >
            Unavailable
          </span>
        ))}
      </>
    );
  }

  function renderShiftCard(shift: ShiftRecord) {
    return (
      <CalendarShiftCard
        key={shift.id}
        shift={shift}
        pendingOfferId={pendingOffersByShift.get(shift.id) ?? null}
        pendingSwapId={pendingSwapsByShift.get(shift.id) ?? null}
        onOffer={(target) => setOfferShift(target)}
        onSwap={(target) => setSwapShift(target)}
        onWithdrawOffer={(offerId) => void postAction(`/api/shift-offers/${offerId}/withdraw`)}
        onWithdrawSwap={(swapId) => void postAction(`/api/shift-swaps/${swapId}/withdraw`)}
      />
    );
  }

  return (
    <div className="hl-stack" data-testid="deputy-calendar">
      {error ? (
        <div className="hl-alert" role="alert">
          {error}
        </div>
      ) : null}
      {actionError ? (
        <div className="hl-alert" role="alert">
          {actionError}
        </div>
      ) : null}

      <div className="hl-card">
        <div className="hl-row">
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
        <div>
          <span className="hl-totals" data-testid="calendar-totals">
            {data ? `${data.totals.shiftCount} ${data.totals.shiftCount === 1 ? "shift" : "shifts"} · ${data.totals.totalHours.toFixed(1)} hours` : "Loading…"}
          </span>
        </div>
      </div>

      {!isMobile ? (
      <section className="hl-cal-desktop" aria-label="Calendar week">
        <div className="hl-cal-week" data-testid="calendar-week">
          {days.map((date) => {
            const dayShifts = shifts.filter((shift) => shift.date === date);
            return (
              <div
                key={date}
                className="hl-cal-day"
                data-testid="calendar-day"
                data-date={date}
              >
                <span className="hl-sched-day-name">
                  {SHORT_DAYS[weekdayIndexMondayFirst(date)]}
                </span>
                <span className="hl-sched-day-date">{formatShiftDate(date)}</span>
                {renderMarkers(date)}
                {dayShifts.map((shift) => renderShiftCard(shift))}
              </div>
            );
          })}
        </div>
      </section>
      ) : null}

      {isMobile ? (
      <section className="hl-cal-mobile" data-testid="calendar-mobile">
        <div className="hl-mobile-week-strip" data-testid="calendar-week-strip">
          {days.map((date) => (
            <button
              key={date}
              type="button"
              className="hl-mobile-day-chip"
              data-testid="calendar-day-chip"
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
        <div className="hl-mobile-day-list" data-testid="calendar-day-list">
          {renderMarkers(selectedDate)}
          {shifts
            .filter((shift) => shift.date === selectedDate)
            .map((shift) => renderShiftCard(shift))}
          {shifts.filter((shift) => shift.date === selectedDate).length === 0 ? (
            <p className="hl-empty-note">No shifts for this day.</p>
          ) : null}
        </div>
      </section>
      ) : null}

      <section className="hl-card" aria-labelledby="calendar-open-title">
        <h2 id="calendar-open-title" className="hl-card-title">
          Open shifts
        </h2>
        <div className="hl-open-list" data-testid="open-shifts">
          {openShifts.length === 0 ? (
            <p className="hl-empty-note">No open shifts at your location this week.</p>
          ) : (
            openShifts.map((shift) => {
              const requested = openData.myRequests.some(
                (request) => request.shiftId === shift.id && request.status === "pending",
              );
              return (
                <div
                  key={shift.id}
                  className="hl-open-card"
                  data-testid="open-shift-card"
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
                  {requested ? (
                    <span className="hl-pill hl-pill-pending">Requested</span>
                  ) : (
                    <div>
                      <button
                        type="button"
                        className="hl-btn hl-btn-primary hl-btn-small"
                        disabled={busy}
                        onClick={() => void postAction(`/api/open-shifts/${shift.id}/requests`)}
                      >
                        Request shift
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      <section className="hl-card" aria-labelledby="calendar-incoming-offers-title">
        <h2 id="calendar-incoming-offers-title" className="hl-card-title">
          Incoming offers
        </h2>
        <div className="hl-open-list" data-testid="incoming-offers">
          {incomingOffers.length === 0 ? (
            <p className="hl-empty-note">No incoming shift offers.</p>
          ) : (
            incomingOffers.map((offer) => (
              <div
                key={offer.id}
                className="hl-open-card"
                data-testid="incoming-offer"
                data-offer-id={offer.id}
              >
                <strong>{offer.originalEmployeeName} is offering a shift</strong>
                {offer.shift ? (
                  <span className="hl-meta">
                    {formatShiftDate(offer.shift.date)} · {formatTime12h(offer.shift.startTime)} –{" "}
                    {formatTime12h(offer.shift.endTime)} · {offer.shift.areaName} ·{" "}
                    {offer.shift.locationName}
                  </span>
                ) : null}
                {offer.note ? <span>{offer.note}</span> : null}
                <div>
                  <button
                    type="button"
                    className="hl-btn hl-btn-primary hl-btn-small"
                    disabled={busy}
                    onClick={() => void postAction(`/api/shift-offers/${offer.id}/accept`)}
                  >
                    Accept offer
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="hl-card" aria-labelledby="calendar-incoming-swaps-title">
        <h2 id="calendar-incoming-swaps-title" className="hl-card-title">
          Incoming swaps
        </h2>
        <div className="hl-open-list" data-testid="incoming-swaps">
          {incomingSwaps.length === 0 ? (
            <p className="hl-empty-note">No incoming swap requests.</p>
          ) : (
            incomingSwaps.map((swap) => (
              <div
                key={swap.id}
                className="hl-open-card"
                data-testid="incoming-swap"
                data-swap-id={swap.id}
              >
                <strong>{swap.requesterName} wants to swap shifts</strong>
                {swap.requesterShift ? (
                  <span className="hl-meta">
                    Their shift: {formatShiftDate(swap.requesterShift.date)}{" "}
                    {formatTime12h(swap.requesterShift.startTime)} –{" "}
                    {formatTime12h(swap.requesterShift.endTime)} · {swap.requesterShift.areaName} ·{" "}
                    {swap.requesterShift.locationName}
                  </span>
                ) : null}
                {swap.targetShift ? (
                  <span className="hl-meta">
                    Your shift: {formatShiftDate(swap.targetShift.date)}{" "}
                    {formatTime12h(swap.targetShift.startTime)} –{" "}
                    {formatTime12h(swap.targetShift.endTime)} · {swap.targetShift.areaName} ·{" "}
                    {swap.targetShift.locationName}
                  </span>
                ) : null}
                {swap.note ? <span>{swap.note}</span> : null}
                <div className="hl-form-actions">
                  <button
                    type="button"
                    className="hl-btn hl-btn-primary hl-btn-small"
                    disabled={busy}
                    onClick={() => void postAction(`/api/shift-swaps/${swap.id}/accept`)}
                  >
                    Accept swap
                  </button>
                  <button
                    type="button"
                    className="hl-btn hl-btn-danger hl-btn-small"
                    disabled={busy}
                    onClick={() => void postAction(`/api/shift-swaps/${swap.id}/decline`)}
                  >
                    Decline swap
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {offerShift ? (
        <OfferDialog
          key={`offer-${offerShift.id}`}
          shift={offerShift}
          coworkers={data?.coworkers ?? []}
          onClose={() => setOfferShift(null)}
          onDone={() => {
            setOfferShift(null);
            setReloadKey((key) => key + 1);
          }}
        />
      ) : null}
      {swapShift ? (
        <SwapDialog
          key={`swap-${swapShift.id}`}
          shift={swapShift}
          targetShifts={targetShifts}
          onClose={() => setSwapShift(null)}
          onDone={() => {
            setSwapShift(null);
            setReloadKey((key) => key + 1);
          }}
        />
      ) : null}
    </div>
  );
}
