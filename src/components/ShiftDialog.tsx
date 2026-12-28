"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/Modal";
import type { ShiftRecord, ShiftStatus } from "@/lib/rostering-types";

export interface ShiftDialogLocationOption {
  id: number;
  name: string;
}

export interface ShiftDialogAreaOption {
  id: number;
  name: string;
  colour: string;
}

export interface ShiftDialogStaffOption {
  id: number;
  role: string;
  active: boolean;
  firstName: string;
  lastName: string;
}

function staffName(staff: ShiftDialogStaffOption): string {
  return `${staff.firstName} ${staff.lastName}`.trim();
}

export function ShiftDialog({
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
  defaults: { date: string; locationId: string; areaId: string; employeeId?: string };
  locations: ShiftDialogLocationOption[];
  areas: ShiftDialogAreaOption[];
  staff: ShiftDialogStaffOption[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [employeeId, setEmployeeId] = useState(
    shift && shift.employeeId !== null
      ? String(shift.employeeId)
      : (defaults.employeeId ?? ""),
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
