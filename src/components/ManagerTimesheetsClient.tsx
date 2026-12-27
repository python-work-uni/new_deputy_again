"use client";

import { useEffect, useState, type FormEvent } from "react";
import { formatPersonName } from "@/lib/names";
import type { TimesheetEntryRecord } from "@/lib/timesheet-types";
import { localToUtc, weekBounds } from "@/lib/rostering";
import { TimesheetEntryDetails } from "./TimesheetEntryDetails";
import { TimesheetEditDialog } from "./TimesheetEditDialog";
import { Modal } from "./Modal";

interface StaffOption {
  id: number;
  firstName: string;
  lastName: string;
  active: boolean;
}

interface LocationOption {
  id: number;
  name: string;
}

interface AreaOption {
  id: number;
  name: string;
}

export function ManagerTimesheetsClient({ timezone }: { timezone: string }) {
  const [entries, setEntries] = useState<TimesheetEntryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [staff, setStaff] = useState<StaffOption[]>([]);
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [areas, setAreas] = useState<AreaOption[]>([]);

  const [weekOf, setWeekOf] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [status, setStatus] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [working, setWorking] = useState(false);
  const [editEntry, setEditEntry] = useState<TimesheetEntryRecord | null>(null);
  const [rejectEntry, setRejectEntry] = useState<TimesheetEntryRecord | null>(null);
  const [manualOpen, setManualOpen] = useState(false);

  useEffect(() => {
    function handleNewTimesheet() {
      setManualOpen(true);
    }
    window.addEventListener("harbourline:timesheets-new", handleNewTimesheet);
    return () => window.removeEventListener("harbourline:timesheets-new", handleNewTimesheet);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadMeta() {
      try {
        const [staffRes, locationsRes, areasRes] = await Promise.all([
          fetch("/api/staff"),
          fetch("/api/locations"),
          fetch("/api/areas"),
        ]);
        if (cancelled) return;
        if (staffRes.ok) {
          const data = (await staffRes.json().catch(() => ({}))) as { staff?: StaffOption[] };
          setStaff(Array.isArray(data.staff) ? data.staff : []);
        }
        if (locationsRes.ok) {
          const data = (await locationsRes.json().catch(() => ({}))) as {
            locations?: LocationOption[];
          };
          setLocations(Array.isArray(data.locations) ? data.locations : []);
        }
        if (areasRes.ok) {
          const data = (await areasRes.json().catch(() => ({}))) as { areas?: AreaOption[] };
          setAreas(Array.isArray(data.areas) ? data.areas : []);
        }
      } catch {
        // Metadata fetches are best-effort; the review list still loads.
      }
    }
    void loadMeta();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadEntries() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (weekOf && /^\d{4}-\d{2}-\d{2}$/.test(weekOf)) {
          params.set("weekStart", weekBounds(weekOf, "monday").startDate);
        }
        if (employeeId) params.set("employeeId", employeeId);
        if (locationId) params.set("locationId", locationId);
        if (status) params.set("status", status);
        const query = params.toString();
        const response = await fetch(query ? `/api/timesheets?${query}` : "/api/timesheets");
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
          entries?: TimesheetEntryRecord[];
        };
        if (cancelled) return;
        if (!response.ok) {
          setError(data.error ?? "Could not load timesheets.");
          setEntries([]);
          return;
        }
        setEntries(Array.isArray(data.entries) ? data.entries : []);
        setError(null);
      } catch {
        if (!cancelled) {
          setError("Network error: could not load timesheets. Check your connection.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadEntries();
    return () => {
      cancelled = true;
    };
  }, [weekOf, employeeId, locationId, status, reloadKey]);

  function refresh() {
    setReloadKey((value) => value + 1);
  }

  function clearSelection() {
    setSelected(new Set());
  }

  function toggleSelected(id: number, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function runAction(entry: TimesheetEntryRecord, action: "approve" | "reopen") {
    setError(null);
    setWorking(true);
    try {
      const response = await fetch(`/api/timesheets/${entry.id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not update the timesheet entry.");
        return;
      }
      clearSelection();
      refresh();
    } catch {
      setError("Network error: could not update the timesheet entry. Check your connection.");
    } finally {
      setWorking(false);
    }
  }

  async function bulkApprove() {
    if (selected.size === 0) return;
    setError(null);
    setWorking(true);
    try {
      const response = await fetch("/api/timesheets/bulk-approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [...selected] }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not approve the selected entries.");
        return;
      }
      clearSelection();
      refresh();
    } catch {
      setError("Network error: could not approve the selected entries. Check your connection.");
    } finally {
      setWorking(false);
    }
  }

  function clearFilters() {
    setWeekOf("");
    setEmployeeId("");
    setLocationId("");
    setStatus("");
    clearSelection();
  }

  const activeStaff = staff.filter((person) => person.active);

  return (
    <div className="hl-stack" data-testid="manager-timesheets">
      <div className="hl-ts-toolbar">
        <button
          type="button"
          className="hl-btn hl-btn-primary"
          onClick={() => setManualOpen(true)}
        >
          Add manual entry
        </button>
        <button
          type="button"
          className="hl-btn hl-btn-mint"
          disabled={selected.size === 0 || working}
          onClick={() => void bulkApprove()}
        >
          Approve selected
        </button>
      </div>

      {error ? (
        <div className="hl-alert" role="alert" data-testid="timesheet-error">
          {error}
        </div>
      ) : null}

      <section className="hl-card hl-ts-filters" data-testid="timesheet-filters" aria-label="Timesheet filters">
        <div className="hl-form-grid">
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-filter-week">
              Week of
            </label>
            <input
              id="ts-filter-week"
              className="hl-input"
              type="date"
              value={weekOf}
              onChange={(event) => {
                setWeekOf(event.target.value);
                clearSelection();
              }}
            />
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-filter-location">
              Location
            </label>
            <select
              id="ts-filter-location"
              className="hl-input"
              value={locationId}
              onChange={(event) => {
                setLocationId(event.target.value);
                clearSelection();
              }}
            >
              <option value="">All locations</option>
              {locations.map((location) => (
                <option key={location.id} value={String(location.id)}>
                  {location.name}
                </option>
              ))}
            </select>
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-filter-employee">
              Employee
            </label>
            <select
              id="ts-filter-employee"
              className="hl-input"
              value={employeeId}
              onChange={(event) => {
                setEmployeeId(event.target.value);
                clearSelection();
              }}
            >
              <option value="">All employees</option>
              {activeStaff.map((person) => (
                <option key={person.id} value={String(person.id)}>
                  {formatPersonName(person.firstName, person.lastName)}
                </option>
              ))}
            </select>
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-filter-status">
              Status
            </label>
            <select
              id="ts-filter-status"
              className="hl-input"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                clearSelection();
              }}
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </div>
        <div className="hl-form-actions">
          <button
            type="button"
            className="hl-btn hl-btn-secondary"
            onClick={clearFilters}
          >
            Clear filters
          </button>
        </div>
      </section>

      {loading ? (
        <p className="hl-meta hl-muted">Loading timesheets…</p>
      ) : entries.length === 0 ? (
        <section className="hl-card">
          <h2 className="hl-card-title">No timesheet entries match</h2>
          <p className="hl-meta hl-muted">
            Adjust the filters or add a manual entry for a missed shift.
          </p>
        </section>
      ) : (
        <div className="hl-ts-entries">
          {entries.map((entry) => (
            <article
              key={entry.id}
              className="hl-card hl-ts-entry"
              data-testid="manager-timesheet-entry"
              data-entry-id={String(entry.id)}
              data-status={entry.status}
              data-employee-id={String(entry.employeeId)}
            >
              <TimesheetEntryDetails entry={entry} timezone={timezone} showEmployee />
              <div className="hl-ts-entry-actions">
                {entry.status === "pending" ? (
                  <>
                    <label className="hl-ts-checkbox">
                      <input
                        type="checkbox"
                        data-testid="entry-select"
                        aria-label={`Select entry ${entry.id}`}
                        checked={selected.has(entry.id)}
                        onChange={(event) => toggleSelected(entry.id, event.target.checked)}
                      />
                    </label>
                    <button
                      type="button"
                      className="hl-btn hl-btn-secondary hl-btn-small"
                      onClick={() => setEditEntry(entry)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="hl-btn hl-btn-mint hl-btn-small"
                      disabled={working}
                      onClick={() => void runAction(entry, "approve")}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="hl-btn hl-btn-danger hl-btn-small"
                      onClick={() => setRejectEntry(entry)}
                    >
                      Reject
                    </button>
                  </>
                ) : null}
                {entry.status === "rejected" ? (
                  <button
                    type="button"
                    className="hl-btn hl-btn-secondary hl-btn-small"
                    onClick={() => setEditEntry(entry)}
                  >
                    Edit
                  </button>
                ) : null}
                {entry.status === "approved" ? (
                  <>
                    {entry.payRunId !== null ? (
                      <span data-testid="entry-locked" className="hl-meta hl-muted">
                        Locked in finalised pay run
                      </span>
                    ) : null}
                    <button
                      type="button"
                      className="hl-btn hl-btn-secondary hl-btn-small"
                      disabled={entry.payRunId !== null || working}
                      onClick={() => void runAction(entry, "reopen")}
                    >
                      Reopen
                    </button>
                  </>
                ) : null}
              </div>
            </article>
          ))}
        </div>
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
            clearSelection();
            refresh();
          }}
        />
      ) : null}

      {rejectEntry ? (
        <RejectTimesheetDialog
          key={rejectEntry.id}
          entry={rejectEntry}
          onClose={() => setRejectEntry(null)}
          onRejected={() => {
            setRejectEntry(null);
            setError(null);
            clearSelection();
            refresh();
          }}
        />
      ) : null}

      {manualOpen ? (
        <ManualEntryDialog
          timezone={timezone}
          staff={activeStaff}
          locations={locations}
          areas={areas}
          onClose={() => setManualOpen(false)}
          onSaved={() => {
            setManualOpen(false);
            setError(null);
            clearSelection();
            refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function RejectTimesheetDialog({
  entry,
  onClose,
  onRejected,
}: {
  entry: TimesheetEntryRecord;
  onClose: () => void;
  onRejected: () => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (reason.trim().length === 0) {
      setError("Rejection reason is required.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`/api/timesheets/${entry.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not reject the timesheet entry.");
        return;
      }
      onRejected();
    } catch {
      setError("Network error: could not reject the timesheet entry. Check your connection.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Reject timesheet entry" onClose={onClose}>
      <form className="hl-stack" onSubmit={handleSubmit} noValidate>
        {error ? (
          <div className="hl-alert" role="alert">
            {error}
          </div>
        ) : null}
        <div className="hl-field">
          <label className="hl-label" htmlFor="ts-reject-reason">
            Rejection reason
          </label>
          <textarea
            id="ts-reject-reason"
            className="hl-input"
            rows={3}
            maxLength={1000}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </div>
        <div className="hl-form-actions">
          <button type="submit" className="hl-btn hl-btn-danger" disabled={saving}>
            Confirm rejection
          </button>
          <button type="button" className="hl-btn hl-btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ManualEntryDialog({
  timezone,
  staff,
  locations,
  areas,
  onClose,
  onSaved,
}: {
  timezone: string;
  staff: StaffOption[];
  locations: LocationOption[];
  areas: AreaOption[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [employeeId, setEmployeeId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [areaId, setAreaId] = useState("");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endDate, setEndDate] = useState("");
  const [endTime, setEndTime] = useState("17:00");
  const [breakMinutes, setBreakMinutes] = useState("0");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!employeeId || !locationId || !areaId || !date || !endDate || !startTime || !endTime) {
      setError("Employee, location, area, date, end date, start time and end time are required.");
      return;
    }
    if (!/^\d+$/.test(breakMinutes.trim())) {
      setError("Unpaid break must be a non-negative whole number of minutes.");
      return;
    }
    const startedAt = localToUtc(date, startTime, timezone);
    const endedAt = localToUtc(endDate, endTime, timezone);
    setSaving(true);
    try {
      const response = await fetch("/api/timesheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: Number(employeeId),
          locationId: Number(locationId),
          areaId: Number(areaId),
          startedAt,
          endedAt,
          breakMinutes: Number(breakMinutes.trim()),
          notes,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not create the manual entry.");
        return;
      }
      onSaved();
    } catch {
      setError("Network error: could not create the manual entry. Check your connection.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Add manual entry" onClose={onClose}>
      <form className="hl-stack" onSubmit={handleSubmit} noValidate>
        {error ? (
          <div className="hl-alert" role="alert">
            {error}
          </div>
        ) : null}
        <div className="hl-form-grid">
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-manual-employee">
              Employee
            </label>
            <select
              id="ts-manual-employee"
              className="hl-input"
              value={employeeId}
              onChange={(event) => setEmployeeId(event.target.value)}
            >
              <option value="">Choose an employee</option>
              {staff.map((person) => (
                <option key={person.id} value={String(person.id)}>
                  {formatPersonName(person.firstName, person.lastName)}
                </option>
              ))}
            </select>
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-manual-location">
              Location
            </label>
            <select
              id="ts-manual-location"
              className="hl-input"
              value={locationId}
              onChange={(event) => setLocationId(event.target.value)}
            >
              <option value="">Choose a location</option>
              {locations.map((location) => (
                <option key={location.id} value={String(location.id)}>
                  {location.name}
                </option>
              ))}
            </select>
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-manual-area">
              Area
            </label>
            <select
              id="ts-manual-area"
              className="hl-input"
              value={areaId}
              onChange={(event) => setAreaId(event.target.value)}
            >
              <option value="">Choose an area</option>
              {areas.map((area) => (
                <option key={area.id} value={String(area.id)}>
                  {area.name}
                </option>
              ))}
            </select>
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-manual-date">
              Date
            </label>
            <input
              id="ts-manual-date"
              className="hl-input"
              type="date"
              value={date}
              onChange={(event) => {
                const nextDate = event.target.value;
                setEndDate((current) => (!current || current === date ? nextDate : current));
                setDate(nextDate);
              }}
            />
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-manual-start">
              Start time
            </label>
            <input
              id="ts-manual-start"
              className="hl-input"
              type="time"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
            />
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-manual-end-date">
              End date
            </label>
            <input
              id="ts-manual-end-date"
              className="hl-input"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-manual-end">
              End time
            </label>
            <input
              id="ts-manual-end"
              className="hl-input"
              type="time"
              value={endTime}
              onChange={(event) => setEndTime(event.target.value)}
            />
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-manual-break">
              Unpaid break (minutes)
            </label>
            <input
              id="ts-manual-break"
              className="hl-input"
              type="number"
              min={0}
              step={1}
              value={breakMinutes}
              onChange={(event) => setBreakMinutes(event.target.value)}
            />
          </div>
        </div>
        <div className="hl-field">
          <label className="hl-label" htmlFor="ts-manual-notes">
            Notes
          </label>
          <textarea
            id="ts-manual-notes"
            className="hl-input"
            rows={3}
            maxLength={1000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
        <div className="hl-form-actions">
          <button type="submit" className="hl-btn hl-btn-primary" disabled={saving}>
            Save entry
          </button>
          <button type="button" className="hl-btn hl-btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
