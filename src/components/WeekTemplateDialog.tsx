"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Modal } from "@/components/Modal";

interface TemplateAreaOption {
  id: number;
  name: string;
  colour: string;
}

interface TemplateSlot {
  id: number;
  areaId: number;
  areaName: string;
  areaColour: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  activeDays: string[];
}

const WEEKDAY_OPTIONS = [
  { value: "monday", short: "Mon", label: "Monday" },
  { value: "tuesday", short: "Tue", label: "Tuesday" },
  { value: "wednesday", short: "Wed", label: "Wednesday" },
  { value: "thursday", short: "Thu", label: "Thursday" },
  { value: "friday", short: "Fri", label: "Friday" },
  { value: "saturday", short: "Sat", label: "Saturday" },
  { value: "sunday", short: "Sun", label: "Sunday" },
] as const;

const SHORT_DAY_BY_VALUE: Record<string, string> = Object.fromEntries(
  WEEKDAY_OPTIONS.map((day) => [day.value, day.short]),
);

export function WeekTemplateDialog({
  areas,
  onClose,
  returnFocusTo,
}: {
  areas: TemplateAreaOption[];
  onClose: () => void;
  returnFocusTo?: HTMLElement | null;
}) {
  const [slots, setSlots] = useState<TemplateSlot[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [areaId, setAreaId] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [breakMinutes, setBreakMinutes] = useState("0");
  const [activeDays, setActiveDays] = useState<string[]>([]);

  async function loadSlots() {
    try {
      const response = await fetch("/api/week-template");
      const data = (await response.json().catch(() => ({}))) as {
        slots?: TemplateSlot[];
        error?: string;
      };
      if (!response.ok) {
        setListError(data.error ?? "Could not load the week template.");
        return;
      }
      setSlots(
        (data.slots ?? []).map((slot) => ({
          ...slot,
          activeDays: Array.isArray(slot.activeDays) ? slot.activeDays.map(String) : [],
        })),
      );
      setListError(null);
    } catch {
      setListError("Network error: could not load the week template right now.");
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      try {
        const response = await fetch("/api/week-template");
        const data = (await response.json().catch(() => ({}))) as {
          slots?: TemplateSlot[];
          error?: string;
        };
        if (cancelled) return;
        if (!response.ok) {
          setListError(data.error ?? "Could not load the week template.");
          return;
        }
        setSlots(
          (data.slots ?? []).map((slot) => ({
            ...slot,
            activeDays: Array.isArray(slot.activeDays) ? slot.activeDays.map(String) : [],
          })),
        );
        setListError(null);
      } catch {
        if (!cancelled) {
          setListError("Network error: could not load the week template right now.");
        }
      }
    }
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  function resetFormForAdd() {
    setEditingId(null);
    setAreaId(areas[0] ? String(areas[0].id) : "");
    setStartTime("09:00");
    setEndTime("17:00");
    setBreakMinutes("0");
    setActiveDays([]);
    setFormError(null);
    setStatus(null);
    setFormOpen(true);
  }

  function resetFormForEdit(slot: TemplateSlot) {
    setEditingId(slot.id);
    const areaStillExists = areas.some((area) => area.id === slot.areaId);
    setAreaId(areaStillExists ? String(slot.areaId) : areas[0] ? String(areas[0].id) : "");
    setStartTime(slot.startTime);
    setEndTime(slot.endTime);
    setBreakMinutes(String(slot.breakMinutes));
    setActiveDays([...slot.activeDays]);
    setFormError(null);
    setStatus(null);
    setFormOpen(true);
  }

  function toggleDay(day: string) {
    setActiveDays((current) => {
      const next = current.includes(day)
        ? current.filter((value) => value !== day)
        : [...current, day];
      return WEEKDAY_OPTIONS.map((option) => option.value).filter((value) =>
        next.includes(value),
      );
    });
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setStatus(null);
    if (areaId === "") {
      setFormError("Select an area.");
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) {
      setFormError("Enter valid start and end times (HH:MM).");
      return;
    }
    if (startTime === endTime) {
      setFormError("End time must be different from start time.");
      return;
    }
    if (endTime <= startTime) {
      setFormError("End time must be after start time.");
      return;
    }
    const breakValue = Number(breakMinutes);
    if (!Number.isInteger(breakValue) || breakValue < 0) {
      setFormError("Unpaid break must be a whole number of minutes (0 or more).");
      return;
    }
    if (activeDays.length === 0) {
      setFormError("Select at least one active day.");
      return;
    }
    setBusy(true);
    try {
      const url =
        editingId === null ? "/api/week-template" : `/api/week-template/${editingId}`;
      const response = await fetch(url, {
        method: editingId === null ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          areaId: Number(areaId),
          startTime,
          endTime,
          breakMinutes: breakValue,
          activeDays,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setFormError(data.error ?? "Could not save the template slot.");
        return;
      }
      await loadSlots();
      setFormOpen(false);
      setFormError(null);
      setStatus(editingId === null ? "Slot saved." : "Slot updated.");
    } catch {
      setFormError("Network error: could not save the template slot right now.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(slot: TemplateSlot) {
    setListError(null);
    setStatus(null);
    setBusy(true);
    try {
      const response = await fetch(`/api/week-template/${slot.id}`, { method: "DELETE" });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setListError(data.error ?? "Could not delete the template slot.");
        return;
      }
      await loadSlots();
      if (editingId === slot.id) setFormOpen(false);
      setStatus("Slot deleted.");
    } catch {
      setListError("Network error: could not delete the template slot right now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Week template"
      onClose={onClose}
      testId="week-template-dialog"
      returnFocusTo={returnFocusTo}
    >
      <div className="hl-stack hl-week-template">
        {listError ? (
          <div className="hl-alert" role="alert">
            {listError}
          </div>
        ) : null}
        {status ? (
          <div className="hl-success" role="status">
            {status}
          </div>
        ) : null}
        <div className="hl-week-template-head">
          <p className="hl-meta">
            Default shifts for the week. Slots do not create shifts until you load them.
          </p>
          <button
            type="button"
            className="hl-btn hl-btn-primary"
            data-testid="add-template-slot"
            onClick={resetFormForAdd}
          >
            Add slot
          </button>
        </div>
        <div className="hl-week-template-list" data-testid="week-template-slot-list">
          {slots.length === 0 && !listError ? (
            <p className="hl-empty-note">No template slots yet.</p>
          ) : null}
          {slots.map((slot) => (
            <div
              key={slot.id}
              className="hl-week-template-row"
              data-testid="week-template-slot"
              data-slot-id={slot.id}
              data-area-id={slot.areaId}
            >
              <div className="hl-week-template-copy">
                <strong data-testid="week-template-slot-area">{slot.areaName}</strong>
                <span data-testid="week-template-slot-time">
                  {slot.startTime}–{slot.endTime}
                </span>
                <span data-testid="week-template-slot-break">
                  {slot.breakMinutes} min break
                </span>
                <span data-testid="week-template-slot-days">
                  {slot.activeDays
                    .map((day) => SHORT_DAY_BY_VALUE[day] ?? day)
                    .join(", ")}
                </span>
              </div>
              <div className="hl-week-template-row-actions">
                <button
                  type="button"
                  className="hl-btn hl-btn-secondary hl-btn-small"
                  aria-label="Edit slot"
                  onClick={() => resetFormForEdit(slot)}
                >
                  Edit slot
                </button>
                <button
                  type="button"
                  className="hl-btn hl-btn-danger hl-btn-small"
                  aria-label="Delete slot"
                  disabled={busy}
                  onClick={() => void handleDelete(slot)}
                >
                  Delete slot
                </button>
              </div>
            </div>
          ))}
        </div>
        {formOpen ? (
          <form
            className="hl-stack hl-week-template-form"
            data-testid="week-template-form"
            aria-label={editingId === null ? "Add template slot" : "Edit template slot"}
            onSubmit={handleSave}
          >
            <h3 className="hl-card-title">
              {editingId === null ? "Add template slot" : "Edit template slot"}
            </h3>
            {formError ? (
              <div className="hl-alert" role="alert">
                {formError}
              </div>
            ) : null}
            <div className="hl-form-grid">
              <div className="hl-field">
                <label className="hl-label" htmlFor="week-template-area">
                  Area
                </label>
                <select
                  id="week-template-area"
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
                <label className="hl-label" htmlFor="week-template-start">
                  Start time
                </label>
                <input
                  id="week-template-start"
                  className="hl-input"
                  type="time"
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                />
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="week-template-end">
                  End time
                </label>
                <input
                  id="week-template-end"
                  className="hl-input"
                  type="time"
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                />
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="week-template-break">
                  Unpaid break (minutes)
                </label>
                <input
                  id="week-template-break"
                  className="hl-input"
                  type="number"
                  min="0"
                  step="1"
                  value={breakMinutes}
                  onChange={(event) => setBreakMinutes(event.target.value)}
                />
              </div>
            </div>
            <fieldset className="hl-week-template-days">
              <legend>Active days</legend>
              <div className="hl-week-template-day-grid">
                {WEEKDAY_OPTIONS.map((day) => (
                  <label key={day.value} className="hl-checkbox-row">
                    <input
                      type="checkbox"
                      checked={activeDays.includes(day.value)}
                      onChange={() => toggleDay(day.value)}
                    />
                    {day.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="hl-form-actions">
              <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
                Save slot
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                onClick={() => {
                  setFormOpen(false);
                  setFormError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}
        <div className="hl-form-actions">
          <button
            type="button"
            className="hl-btn hl-btn-secondary"
            data-testid="week-template-close"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
