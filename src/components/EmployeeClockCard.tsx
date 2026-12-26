"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatTime12h } from "@/lib/rostering";
import type { ShiftRecord } from "@/lib/rostering-types";
import type { ClockSessionRecord } from "@/lib/timesheet-types";

interface ClockContext {
  serverNow: string;
  activeSession: ClockSessionRecord | null;
  scheduledShifts: ShiftRecord[];
  locations: Array<{ id: number; name: string }>;
  areas: Array<{ id: number; name: string }>;
}

function formatClockNow(timezone: string): string {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(new Date())
    .toLowerCase();
}

function formatElapsed(minutes: number): string {
  const safe = Math.max(0, Math.floor(minutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${hours}h ${String(mins).padStart(2, "0")}m`;
}

function earliestScheduledShift(shifts: ShiftRecord[]): ShiftRecord | null {
  let earliest: ShiftRecord | null = null;
  for (const shift of shifts) {
    if (
      !earliest ||
      shift.startTime < earliest.startTime ||
      (shift.startTime === earliest.startTime && shift.id < earliest.id)
    ) {
      earliest = shift;
    }
  }
  return earliest;
}

const OFFLINE_ERROR = "You are offline. Clock actions require a network connection.";
const NETWORK_ERROR = "Network error: unable to reach the server. Check your connection.";

export function EmployeeClockCard({ timezone }: { timezone: string }) {
  const [context, setContext] = useState<ClockContext | null>(null);
  const [activeSession, setActiveSession] = useState<ClockSessionRecord | null>(null);
  const [elapsedDisplay, setElapsedDisplay] = useState(0);
  const baseClockRef = useRef<{ elapsed: number; loadedAt: number }>({ elapsed: 0, loadedAt: 0 });
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [selectedAreaId, setSelectedAreaId] = useState("");
  const [showUnscheduledForm, setShowUnscheduledForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [clockNow, setClockNow] = useState(() => formatClockNow(timezone));

  useEffect(() => {
    let cancelled = false;
    async function initialLoad() {
      try {
        const response = await fetch("/api/clock");
        const data = (await response.json().catch(() => ({}))) as Partial<ClockContext> & {
          error?: string;
        };
        if (cancelled) return;
        if (!response.ok) {
          setError(data.error ?? "Could not load clock status.");
          return;
        }
        const session = data.activeSession ?? null;
        setContext({
          serverNow: String(data.serverNow ?? ""),
          activeSession: session,
          scheduledShifts: Array.isArray(data.scheduledShifts) ? data.scheduledShifts : [],
          locations: Array.isArray(data.locations) ? data.locations : [],
          areas: Array.isArray(data.areas) ? data.areas : [],
        });
        setActiveSession(session);
        baseClockRef.current = {
          elapsed: session?.elapsedMinutes ?? 0,
          loadedAt: Date.now(),
        };
        setElapsedDisplay(session?.elapsedMinutes ?? 0);
      } catch {
        if (!cancelled) setError(NETWORK_ERROR);
      }
    }
    void initialLoad();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(formatClockNow(timezone)), 1000);
    return () => window.clearInterval(timer);
  }, [timezone]);

  useEffect(() => {
    if (!activeSession) return;
    const timer = window.setInterval(() => {
      const base = baseClockRef.current;
      setElapsedDisplay(base.elapsed + Math.floor((Date.now() - base.loadedAt) / 60_000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeSession]);

  function ensureOnline(): boolean {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setError(OFFLINE_ERROR);
      return false;
    }
    return true;
  }

  function applySession(session: ClockSessionRecord) {
    setActiveSession(session);
    baseClockRef.current = { elapsed: session.elapsedMinutes, loadedAt: Date.now() };
    setElapsedDisplay(session.elapsedMinutes);
  }

  async function postClockIn(body: Record<string, unknown>) {
    setBusy(true);
    try {
      const response = await fetch("/api/clock-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        session?: ClockSessionRecord;
      };
      if (!response.ok || !data.session) {
        setError(data.error ?? "Could not clock in.");
        return;
      }
      applySession(data.session);
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  async function handleScheduledClockIn() {
    setError(null);
    if (!ensureOnline()) return;
    const shift = context ? earliestScheduledShift(context.scheduledShifts) : null;
    if (!shift) {
      setError("No scheduled shift available to clock in.");
      return;
    }
    await postClockIn({ shiftId: shift.id });
  }

  async function handleUnscheduledClockIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!ensureOnline()) return;
    if (!selectedLocationId || !selectedAreaId) {
      setError("Choose a location and area before clocking in.");
      return;
    }
    await postClockIn({
      locationId: Number(selectedLocationId),
      areaId: Number(selectedAreaId),
    });
  }

  async function handleBreak(action: "start" | "end") {
    setError(null);
    if (!ensureOnline()) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/clock/breaks/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        session?: ClockSessionRecord;
      };
      if (!response.ok || !data.session) {
        setError(data.error ?? "Could not update break state.");
        return;
      }
      applySession(data.session);
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  async function handleClockOut() {
    setError(null);
    if (!ensureOnline()) return;
    setBusy(true);
    try {
      const response = await fetch("/api/clock-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not clock out.");
        return;
      }
      setActiveSession(null);
      baseClockRef.current = { elapsed: 0, loadedAt: 0 };
      setElapsedDisplay(0);
      setSelectedLocationId("");
      setSelectedAreaId("");
      setShowUnscheduledForm(false);
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  const scheduledShift = context ? earliestScheduledShift(context.scheduledShifts) : null;

  return (
    <section
      className="hl-card hl-clock-card hl-emp-clock-card"
      data-testid="clock-card"
      aria-labelledby="clock-card-title"
    >
      <div className="hl-ts-week-head">
        <div className="hl-stack hl-dep-clock-heading" style={{ gap: 2 }}>
          <span className="hl-page-kicker">Time clock</span>
          <h2 id="clock-card-title" className="hl-card-title">
            Clock in / out
          </h2>
        </div>
        <div className="hl-clock-now-wrap">
          <span className="hl-meta hl-muted hl-dep-clock-time-label">Local time</span>
          <strong data-testid="clock-now" className="hl-clock-now" suppressHydrationWarning>
            {clockNow}
          </strong>
        </div>
      </div>

      {error ? (
        <div className="hl-alert" role="alert" data-testid="clock-error">
          {error}
        </div>
      ) : null}

      {activeSession ? (
        <div
          className="hl-clock-active"
          data-testid="active-clock"
          data-on-break={activeSession.isOnBreak ? "true" : "false"}
        >
          <div className="hl-stat-row">
            <div className="hl-stat">
              <span className="hl-stat-label">Elapsed</span>
              <span className="hl-stat-value" data-testid="clock-elapsed">
                {formatElapsed(elapsedDisplay)}
              </span>
            </div>
            <div className="hl-stat">
              <span className="hl-stat-label">Status</span>
              <span className="hl-stat-value" data-testid="clock-break-state">
                {activeSession.isOnBreak ? "On break" : "Working"}
              </span>
            </div>
            <div className="hl-stat">
              <span className="hl-stat-label">Breaks</span>
              <span className="hl-stat-value" data-testid="clock-break-total">
                Break: {activeSession.breakMinutes} min
              </span>
            </div>
          </div>

          <div className="hl-form-actions">
            {activeSession.isOnBreak ? (
              <button
                type="button"
                className="hl-btn hl-btn-mint"
                disabled={busy}
                onClick={() => void handleBreak("end")}
              >
                End break
              </button>
            ) : (
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                disabled={busy}
                onClick={() => void handleBreak("start")}
              >
                Start break
              </button>
            )}
            <button
              type="button"
              className="hl-btn hl-btn-primary"
              disabled={busy}
              onClick={() => void handleClockOut()}
            >
              Clock out
            </button>
          </div>
        </div>
      ) : context ? (
        scheduledShift ? (
          <div className="hl-emp-clock-scheduled">
            <p data-testid="clock-scheduled-shift" className="hl-emp-clock-shift">
              {scheduledShift.areaName}, {formatTime12h(scheduledShift.startTime)} –{" "}
              {formatTime12h(scheduledShift.endTime)}
            </p>
            <div className="hl-form-actions hl-emp-clock-actions">
              <button
                type="button"
                className="hl-btn hl-btn-primary"
                disabled={busy}
                onClick={() => void handleScheduledClockIn()}
              >
                Clock in
              </button>
            </div>
          </div>
        ) : (
          <div className="hl-emp-clock-unscheduled">
            <p className="hl-emp-clock-empty">No scheduled shifts</p>
            {!showUnscheduledForm ? (
              <button
                type="button"
                className="hl-btn hl-btn-primary hl-dep-unscheduled-cta"
                disabled={busy}
                onClick={() => {
                  setError(null);
                  setShowUnscheduledForm(true);
                }}
              >
                Start unscheduled shift
              </button>
            ) : null}
            {showUnscheduledForm ? (
              <form className="hl-stack hl-emp-clock-form" onSubmit={handleUnscheduledClockIn} noValidate>
                <div className="hl-form-grid">
                  <div className="hl-field">
                    <label className="hl-label" htmlFor="clock-location">
                      Clock location
                    </label>
                    <select
                      id="clock-location"
                      className="hl-input"
                      value={selectedLocationId}
                      onChange={(event) => setSelectedLocationId(event.target.value)}
                    >
                      <option value="">Choose a location</option>
                      {context.locations.map((location) => (
                        <option key={location.id} value={String(location.id)}>
                          {location.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="hl-field">
                    <label className="hl-label" htmlFor="clock-area">
                      Clock area
                    </label>
                    <select
                      id="clock-area"
                      className="hl-input"
                      value={selectedAreaId}
                      onChange={(event) => setSelectedAreaId(event.target.value)}
                    >
                      <option value="">Choose an area</option>
                      {context.areas.map((area) => (
                        <option key={area.id} value={String(area.id)}>
                          {area.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="hl-form-actions">
                  <button
                    type="submit"
                    className="hl-btn hl-btn-primary"
                    disabled={busy}
                  >
                    Clock in
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        )
      ) : (
        <p className="hl-meta hl-muted">Loading clock status…</p>
      )}
    </section>
  );
}
