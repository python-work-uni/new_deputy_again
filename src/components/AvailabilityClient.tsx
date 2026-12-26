"use client";

import { useEffect, useRef, useState } from "react";
import { WEEKDAY_NAMES } from "@/lib/rostering";
import type {
  AvailabilityWeeklyEntry,
  DateBlockRecord,
} from "@/lib/rostering-types";

function weekdayLabel(weekday: string): string {
  return weekday.length > 0 ? `${weekday[0].toUpperCase()}${weekday.slice(1)}` : weekday;
}

export function AvailabilityClient({
  role,
  initialAvailability,
}: {
  role: "manager" | "employee";
  initialAvailability: {
    employeeId: number;
    weekly: AvailabilityWeeklyEntry[];
    dateBlocks: DateBlockRecord[];
  };
}) {
  const [weekly, setWeekly] = useState<AvailabilityWeeklyEntry[]>(initialAvailability.weekly);
  const [dateBlocks, setDateBlocks] = useState<DateBlockRecord[]>(initialAvailability.dateBlocks);
  const [newDate, setNewDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const unavailableDateRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    function update() {
      setIsMobile(media.matches);
    }
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    function focusUnavailableDate() {
      const control = unavailableDateRef.current;
      if (!control) return;
      control.scrollIntoView({ block: "center", behavior: "auto" });
      control.focus({ preventScroll: true });
    }
    window.addEventListener("harbourline:availability-add", focusUnavailableDate);
    return () =>
      window.removeEventListener("harbourline:availability-add", focusUnavailableDate);
  }, []);

  function updateEntry(weekday: string, patch: Partial<AvailabilityWeeklyEntry>) {
    setWeekly((current) =>
      current.map((entry) => (entry.weekday === weekday ? { ...entry, ...patch } : entry)),
    );
  }

  async function saveWeekly() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const response = await fetch("/api/availability/weekly", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weekly: weekly.map((entry) => ({
            weekday: entry.weekday,
            available: entry.available,
            startTime: entry.available ? entry.startTime || null : null,
            endTime: entry.available ? entry.endTime || null : null,
          })),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        weekly?: AvailabilityWeeklyEntry[];
        dateBlocks?: DateBlockRecord[];
      };
      if (!response.ok) {
        setError(data.error ?? "Could not save availability.");
        return;
      }
      if (data.weekly) setWeekly(data.weekly);
      if (data.dateBlocks) setDateBlocks(data.dateBlocks);
      setMessage("Availability saved.");
    } catch {
      setError("Network error: could not save availability right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function addDateBlock() {
    setError(null);
    setMessage(null);
    if (!newDate) {
      setError("Choose a date to mark unavailable.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/availability/date-blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: newDate }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        dateBlock?: DateBlockRecord;
      };
      if (!response.ok || !data.dateBlock) {
        setError(data.error ?? "Could not add the unavailable date.");
        return;
      }
      setDateBlocks((current) =>
        [...current, data.dateBlock!].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id),
      );
      setNewDate("");
    } catch {
      setError("Network error: could not add the unavailable date right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function removeDateBlock(id: number) {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const response = await fetch(`/api/availability/date-blocks/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not remove the unavailable date.");
        return;
      }
      setDateBlocks((current) => current.filter((block) => block.id !== id));
    } catch {
      setError("Network error: could not remove the unavailable date right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  const ordered = WEEKDAY_NAMES.map(
    (weekday) =>
      weekly.find((entry) => entry.weekday === weekday) ?? {
        weekday,
        available: true,
        startTime: null,
        endTime: null,
      },
  );

  return (
    <div
      className="hl-stack"
      data-testid={role === "manager" ? "deputy-manager-availability" : undefined}
    >
      {error ? (
        <div className="hl-alert" role="alert">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="hl-success" role="status">
          {message}
        </div>
      ) : null}

      <section className="hl-card" aria-labelledby="weekly-availability-title">
        <h2 id="weekly-availability-title" className="hl-card-title">
          Weekly availability
        </h2>
        <p className="hl-meta hl-muted">
          {role === "manager"
            ? "Set your own regular availability. Managers can review employee availability on the schedule and shift warnings."
            : "Set when you are usually available. Leave times blank to be available all day."}
        </p>
        <div data-testid="weekly-availability">
          {ordered.map((entry) => {
            const label = weekdayLabel(entry.weekday);
            return (
              <div
                key={entry.weekday}
                className="hl-avail-row"
                data-testid="availability-day-row"
                data-weekday={entry.weekday}
              >
                <div className="hl-avail-day">
                  <strong>{label}</strong>
                  <label className="hl-checkbox-row" htmlFor={`available-${entry.weekday}`}>
                    <input
                      id={`available-${entry.weekday}`}
                      type="checkbox"
                      checked={entry.available}
                      onChange={(event) =>
                        updateEntry(entry.weekday, {
                          available: event.target.checked,
                          startTime: event.target.checked ? entry.startTime : null,
                          endTime: event.target.checked ? entry.endTime : null,
                        })
                      }
                    />
                    <span>Available on {label}</span>
                  </label>
                </div>
                <div className="hl-avail-time">
                  <label htmlFor={`start-${entry.weekday}`}>{label} start</label>
                  <input
                    id={`start-${entry.weekday}`}
                    className="hl-input"
                    type="time"
                    value={entry.startTime ?? ""}
                    onChange={(event) =>
                      updateEntry(entry.weekday, { startTime: event.target.value || null })
                    }
                  />
                </div>
                <div className="hl-avail-time">
                  <label htmlFor={`end-${entry.weekday}`}>{label} end</label>
                  <input
                    id={`end-${entry.weekday}`}
                    className="hl-input"
                    type="time"
                    value={entry.endTime ?? ""}
                    onChange={(event) =>
                      updateEntry(entry.weekday, { endTime: event.target.value || null })
                    }
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div className="hl-form-actions">
          <button
            type="button"
            className="hl-btn hl-btn-primary"
            disabled={busy}
            onClick={saveWeekly}
          >
            Save availability
          </button>
        </div>
      </section>

      <section className="hl-card" aria-labelledby="date-blocks-title">
        <h2 id="date-blocks-title" className="hl-card-title">
          Unavailable dates
        </h2>
        <p className="hl-meta hl-muted">
          Mark specific dates you cannot work. These appear as warnings on the roster.
        </p>
        <div className="hl-form-actions">
          <div className="hl-field">
            <label className="hl-label" htmlFor="unavailable-date">
              Unavailable date
            </label>
            <input
              ref={unavailableDateRef}
              id="unavailable-date"
              className="hl-input"
              type="date"
              value={newDate}
              onChange={(event) => setNewDate(event.target.value)}
            />
          </div>
          <button
            type="button"
            className="hl-btn hl-btn-primary"
            disabled={busy}
            onClick={addDateBlock}
          >
            Add unavailable date
          </button>
        </div>
        <div className="hl-stack" data-testid="date-blocks">
          {dateBlocks.length === 0 ? (
            <p className="hl-empty-note">No unavailable dates saved.</p>
          ) : (
            dateBlocks.map((block) => (
              <div
                key={block.id}
                className="hl-date-block-row"
                data-testid="unavailable-date"
                data-date={block.date}
              >
                <strong>{block.date}</strong>
                {role === "manager" && isMobile ? (
                  <span className="dep-status-pill dep-status-unavailable">
                    Unavailable
                  </span>
                ) : null}
                <button
                  type="button"
                  className="hl-btn hl-btn-danger hl-btn-small"
                  disabled={busy}
                  onClick={() => removeDateBlock(block.id)}
                >
                  Remove
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
