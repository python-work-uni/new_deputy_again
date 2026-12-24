"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "./Modal";
import { localToUtc, utcToLocal } from "@/lib/rostering";
import type { TimesheetEntryRecord } from "@/lib/timesheet-types";

export function TimesheetEditDialog({
  entry,
  timezone,
  onClose,
  onSaved,
}: {
  entry: TimesheetEntryRecord;
  timezone: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const startParts = entry.startedAt ? utcToLocal(entry.startedAt, timezone) : null;
  const endParts = entry.endedAt ? utcToLocal(entry.endedAt, timezone) : null;
  const initialDate = startParts?.date ?? entry.workDate;
  const initialEndDate = endParts?.date ?? initialDate;
  const [date, setDate] = useState(initialDate);
  const [startTime, setStartTime] = useState(startParts?.time ?? "09:00");
  const [endDate, setEndDate] = useState(initialEndDate);
  const [endTime, setEndTime] = useState(endParts?.time ?? "17:00");
  const [breakMinutes, setBreakMinutes] = useState(String(entry.breakMinutes));
  const [notes, setNotes] = useState(entry.notes);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!date || !endDate || !startTime || !endTime) {
      setError("Date, end date, start time and end time are required.");
      return;
    }
    if (!/^\d+$/.test(breakMinutes.trim())) {
      setError("Unpaid break must be a non-negative whole number of minutes.");
      return;
    }
    const breakValue = Number(breakMinutes.trim());
    const startedAt = localToUtc(date, startTime, timezone);
    const endedAt = localToUtc(endDate, endTime, timezone);
    setSaving(true);
    try {
      const response = await fetch(`/api/timesheets/${entry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startedAt,
          endedAt,
          breakMinutes: breakValue,
          notes,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not save the timesheet entry.");
        return;
      }
      onSaved();
    } catch {
      setError("Network error: could not save the timesheet entry. Check your connection.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Edit timesheet entry" onClose={onClose}>
      <form className="hl-stack" onSubmit={handleSubmit} noValidate>
        {error ? (
          <div className="hl-alert" role="alert">
            {error}
          </div>
        ) : null}
        <div className="hl-form-grid">
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-edit-date">
              Date
            </label>
            <input
              id="ts-edit-date"
              className="hl-input"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-edit-start">
              Start time
            </label>
            <input
              id="ts-edit-start"
              className="hl-input"
              type="time"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
            />
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-edit-end-date">
              End date
            </label>
            <input
              id="ts-edit-end-date"
              className="hl-input"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-edit-end">
              End time
            </label>
            <input
              id="ts-edit-end"
              className="hl-input"
              type="time"
              value={endTime}
              onChange={(event) => setEndTime(event.target.value)}
            />
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="ts-edit-break">
              Unpaid break (minutes)
            </label>
            <input
              id="ts-edit-break"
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
          <label className="hl-label" htmlFor="ts-edit-notes">
            Notes
          </label>
          <textarea
            id="ts-edit-notes"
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
