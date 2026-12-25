"use client";

import { useEffect, useMemo, useState } from "react";
import type { TimesheetEntryRecord, TimesheetWeekGroup } from "@/lib/timesheet-types";
import { formatEntryDate, formatHoursValue } from "@/lib/timesheet-display";
import { addDays, localToUtc, todayInTimezone } from "@/lib/rostering";
import { TimesheetEntryDetails } from "./TimesheetEntryDetails";
import { TimesheetEditDialog } from "./TimesheetEditDialog";

export function EmployeeTimesheetsClient({ timezone }: { timezone: string }) {
  const [weeks, setWeeks] = useState<TimesheetWeekGroup[]>([]);
  const [totalPayableMinutes, setTotalPayableMinutes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editEntry, setEditEntry] = useState<TimesheetEntryRecord | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [newOpen, setNewOpen] = useState(false);
  const [locations, setLocations] = useState<Array<{ id: number; name: string }>>([]);
  const [areas, setAreas] = useState<Array<{ id: number; name: string }>>([]);
  const [newLocationId, setNewLocationId] = useState("");
  const [newAreaId, setNewAreaId] = useState("");
  const [newDate, setNewDate] = useState(() => todayInTimezone(timezone));
  const [newStart, setNewStart] = useState("09:00");
  const [newEnd, setNewEnd] = useState("17:00");
  const [newBreak, setNewBreak] = useState("30");
  const [newNotes, setNewNotes] = useState("");
  const [newError, setNewError] = useState<string | null>(null);
  const [savingNew, setSavingNew] = useState(false);

  useEffect(() => {
    function openNew() {
      setNewError(null);
      setNewOpen(true);
    }
    window.addEventListener("harbourline:timesheets-new", openNew);
    return () => window.removeEventListener("harbourline:timesheets-new", openNew);
  }, []);

  useEffect(() => {
    if (!newOpen) return;
    let cancelled = false;
    async function loadOptions() {
      try {
        const [locRes, areaRes] = await Promise.all([fetch("/api/locations"), fetch("/api/areas")]);
        const locData = (await locRes.json().catch(() => ({}))) as {
          locations?: Array<{ id: number; name: string }>;
        };
        const areaData = (await areaRes.json().catch(() => ({}))) as {
          areas?: Array<{ id: number; name: string }>;
        };
        if (cancelled) return;
        const locs = locData.locations ?? [];
        const ars = areaData.areas ?? [];
        setLocations(locs);
        setAreas(ars);
        setNewLocationId((current) => current || (locs[0] ? String(locs[0].id) : ""));
        setNewAreaId((current) => current || (ars[0] ? String(ars[0].id) : ""));
      } catch {
        // The form still renders and validation reports missing options.
      }
    }
    void loadOptions();
    return () => {
      cancelled = true;
    };
  }, [newOpen]);

  const newTotalMinutes = useMemo(() => {
    if (!newStart || !newEnd) return 0;
    const [sh, sm] = newStart.split(":").map(Number);
    const [eh, em] = newEnd.split(":").map(Number);
    const start = sh * 60 + sm;
    let end = eh * 60 + em;
    if (end <= start) end += 24 * 60;
    const breakMinutes = Number(newBreak || "0");
    return Math.max(0, end - start - (Number.isFinite(breakMinutes) ? breakMinutes : 0));
  }, [newStart, newEnd, newBreak]);

  function totalText(minutes: number): string {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${h} hrs ${m} mins`;
  }

  async function saveNewTimesheet() {
    setNewError(null);
    if (!newLocationId || !newAreaId || !newDate || !newStart || !newEnd) {
      setNewError("Choose an area, date, start time and finish time.");
      return;
    }
    if (!/^\d+$/.test(newBreak.trim())) {
      setNewError("Break must be a whole number of minutes.");
      return;
    }
    const startedAt = localToUtc(newDate, newStart, timezone);
    const endDate = newEnd <= newStart ? addDays(newDate, 1) : newDate;
    const endedAt = localToUtc(endDate, newEnd, timezone);
    setSavingNew(true);
    try {
      const response = await fetch("/api/timesheets/self", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId: Number(newLocationId),
          areaId: Number(newAreaId),
          startedAt,
          endedAt,
          breakMinutes: Number(newBreak || "0"),
          notes: newNotes,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setNewError(data.error ?? "Could not save the timesheet.");
        return;
      }
      setNewOpen(false);
      setNewNotes("");
      setReloadKey((value) => value + 1);
    } catch {
      setNewError("Network error: could not save the timesheet. Check your connection.");
    } finally {
      setSavingNew(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/timesheets");
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
          weeks?: TimesheetWeekGroup[];
          totalPayableMinutes?: number;
        };
        if (cancelled) return;
        if (!response.ok) {
          setError(data.error ?? "Could not load your timesheets.");
          return;
        }
        setWeeks(Array.isArray(data.weeks) ? data.weeks : []);
        setTotalPayableMinutes(Number(data.totalPayableMinutes ?? 0));
        setError(null);
      } catch {
        if (!cancelled) {
          setError("Network error: could not load your timesheets. Check your connection.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  async function resubmit(entry: TimesheetEntryRecord) {
    setError(null);
    setBusyId(entry.id);
    try {
      const response = await fetch(`/api/timesheets/${entry.id}/resubmit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not resubmit the timesheet entry.");
        return;
      }
      setReloadKey((value) => value + 1);
    } catch {
      setError("Network error: could not resubmit the timesheet entry. Check your connection.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="hl-stack dep-timesheets" data-testid="employee-timesheets">
      <div className="hl-stat-row">
        <div className="hl-stat">
          <span className="hl-stat-label">Total payable</span>
          <span className="hl-stat-value" data-testid="timesheet-total">
            {formatHoursValue(totalPayableMinutes)} h
          </span>
        </div>
        <div className="hl-stat">
          <span className="hl-stat-label">Weeks shown</span>
          <span className="hl-stat-value">{weeks.length}</span>
        </div>
      </div>

      {error ? (
        <div className="hl-alert" role="alert" data-testid="timesheet-error">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="dep-timesheets-loading" role="status">
          <span className="dep-spinner" aria-hidden="true" />
          <span className="hl-dep-visually-hidden">Loading timesheets…</span>
        </div>
      ) : weeks.length === 0 ? (
        <section className="hl-card">
          <h2 className="hl-card-title">No timesheets yet</h2>
          <p className="hl-meta hl-muted">
            Clock in from Home to create your first pending timesheet entry.
          </p>
        </section>
      ) : (
        weeks.map((week) => (
          <section
            key={week.weekStart}
            className="hl-card hl-ts-week"
            data-testid="timesheet-week"
            data-week-start={week.weekStart}
            data-total-payable-minutes={String(week.totalPayableMinutes)}
            aria-labelledby={`week-${week.weekStart}-title`}
          >
            <div className="hl-ts-week-head">
              <div className="hl-stack hl-ts-week-label">
                <h2 id={`week-${week.weekStart}-title`} className="hl-card-title">
                  Week of {formatEntryDate(week.weekStart)}
                </h2>
                <span className="hl-meta hl-muted">
                  {formatEntryDate(week.weekStart)} – {formatEntryDate(week.weekEnd)}
                </span>
              </div>
              <span className="hl-ts-week-total" data-testid="timesheet-week-total">
                {formatHoursValue(week.totalPayableMinutes)} h
              </span>
            </div>

            <div className="hl-ts-entries">
              {week.entries.map((entry) => (
                <article
                  key={entry.id}
                  className="hl-ts-entry"
                  data-testid="timesheet-entry"
                  data-entry-id={String(entry.id)}
                  data-status={entry.status}
                  data-work-date={entry.workDate}
                >
                  <TimesheetEntryDetails entry={entry} timezone={timezone} />
                  {entry.status === "pending" || entry.status === "rejected" ? (
                    <div className="hl-ts-entry-actions">
                      <button
                        type="button"
                        className="hl-btn hl-btn-secondary hl-btn-small"
                        onClick={() => setEditEntry(entry)}
                      >
                        Edit
                      </button>
                      {entry.status === "rejected" ? (
                        <button
                          type="button"
                          className="hl-btn hl-btn-mint hl-btn-small"
                          disabled={busyId === entry.id}
                          onClick={() => void resubmit(entry)}
                        >
                          Resubmit
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        ))
      )}

      {editEntry ? (
        <TimesheetEditDialog
          key={editEntry.id}
          entry={editEntry}
          timezone={timezone}
          onClose={() => setEditEntry(null)}
          onSaved={() => {
            setEditEntry(null);
            setError(null);
            setReloadKey((value) => value + 1);
          }}
        />
      ) : null}

      {newOpen ? (
        <div className="dep-availability-sheet" role="dialog" aria-modal="true" aria-label="New timesheet">
          <div className="dep-sheet-head">
            <button
              type="button"
              className="dep-back-btn"
              aria-label="Back"
              onClick={() => setNewOpen(false)}
            >
              ←
            </button>
            <strong>New Timesheet</strong>
            <button
              type="button"
              className="dep-save-check"
              aria-label="Save timesheet"
              disabled={savingNew}
              onClick={() => void saveNewTimesheet()}
            >
              ✓
            </button>
          </div>
          <div className="dep-sheet-body dep-ts-form">
            {newError ? (
              <div className="hl-alert" role="alert">
                {newError}
              </div>
            ) : null}
            <div className="dep-card">
              <div className="dep-form-row">
                <label htmlFor="dep-ts-location">Location</label>
                <select
                  id="dep-ts-location"
                  className="dep-input dep-input-inline"
                  value={newLocationId}
                  onChange={(event) => setNewLocationId(event.target.value)}
                >
                  {locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dep-form-row">
                <label htmlFor="dep-ts-area">Area</label>
                <select
                  id="dep-ts-area"
                  className="dep-input dep-input-inline"
                  value={newAreaId}
                  onChange={(event) => setNewAreaId(event.target.value)}
                >
                  {areas.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="dep-ts-fieldgrid">
              <div className="dep-field">
                <label htmlFor="dep-ts-date">Date</label>
                <input
                  id="dep-ts-date"
                  className="dep-input"
                  type="date"
                  value={newDate}
                  onChange={(event) => setNewDate(event.target.value)}
                />
              </div>
              <div className="dep-field">
                <label htmlFor="dep-ts-start">Start</label>
                <input
                  id="dep-ts-start"
                  className="dep-input"
                  type="time"
                  value={newStart}
                  onChange={(event) => setNewStart(event.target.value)}
                />
              </div>
              <div className="dep-field">
                <label htmlFor="dep-ts-end">Finish</label>
                <input
                  id="dep-ts-end"
                  className="dep-input"
                  type="time"
                  value={newEnd}
                  onChange={(event) => setNewEnd(event.target.value)}
                />
              </div>
              <div className="dep-field">
                <label htmlFor="dep-ts-break">Breaks Taken (mins)</label>
                <input
                  id="dep-ts-break"
                  className="dep-input"
                  type="number"
                  min={0}
                  value={newBreak}
                  onChange={(event) => setNewBreak(event.target.value)}
                />
              </div>
            </div>
            <div className="dep-card dep-ts-total">
              <span>Total time</span>
              <strong>{totalText(newTotalMinutes)}</strong>
            </div>
            <div className="dep-field">
              <label htmlFor="dep-ts-comments">Comments</label>
              <textarea
                id="dep-ts-comments"
                className="dep-input"
                rows={2}
                placeholder="Add a comment..."
                value={newNotes}
                onChange={(event) => setNewNotes(event.target.value)}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
