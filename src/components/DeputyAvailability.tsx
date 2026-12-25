"use client";

import { useEffect, useMemo, useState } from "react";
import { WEEKDAY_NAMES, addDays, todayInTimezone } from "@/lib/rostering";
import type { AvailabilityWeeklyEntry, DateBlockRecord } from "@/lib/rostering-types";

type RepeatValue = "none" | "weekly" | "2weeks" | "4weeks" | "monthly-date" | "monthly-weekday";

const REPEAT_LABELS: Record<RepeatValue, string> = {
  none: "Doesn't repeat",
  weekly: "Every Week",
  "2weeks": "Every 2 Weeks",
  "4weeks": "Every 4 Weeks",
  "monthly-date": "Monthly on the same date",
  "monthly-weekday": "Monthly on the same weekday",
};

const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function parseDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function shortDate(value: string): string {
  const date = parseDate(value);
  return `${DAY_SHORT[date.getUTCDay()]}, ${date.getUTCDate()} ${MONTH_SHORT[date.getUTCMonth()]}`;
}

function paddedShortDate(value: string): string {
  const date = parseDate(value);
  return `${DAY_SHORT[date.getUTCDay()]} ${String(date.getUTCDate()).padStart(2, "0")} ${MONTH_SHORT[date.getUTCMonth()]}`;
}

function displayTime(time: string | null): string {
  if (!time) return "";
  const [hoursRaw, minutesRaw] = time.split(":").map(Number);
  const suffix = hoursRaw >= 12 ? "pm" : "am";
  const hour12 = hoursRaw % 12 === 0 ? 12 : hoursRaw % 12;
  return minutesRaw === 0 ? `${hour12}${suffix}` : `${hour12}:${String(minutesRaw).padStart(2, "0")}${suffix}`;
}

function weekdayLabel(weekday: string): string {
  return weekday.length > 0 ? `${weekday[0].toUpperCase()}${weekday.slice(1)}` : weekday;
}

function weekdayIndex(weekday: string): number {
  return WEEKDAY_NAMES.indexOf(weekday as (typeof WEEKDAY_NAMES)[number]);
}

export function DeputyAvailability({
  initialAvailability,
  businessName,
  timezone,
}: {
  initialAvailability: {
    employeeId: number;
    weekly: AvailabilityWeeklyEntry[];
    dateBlocks: DateBlockRecord[];
  };
  businessName: string;
  timezone: string;
}) {
  const [weekly, setWeekly] = useState(initialAvailability.weekly);
  const [dateBlocks, setDateBlocks] = useState(
    [...initialAvailability.dateBlocks].sort((a, b) => a.date.localeCompare(b.date)),
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingWeekday, setEditingWeekday] = useState<string | null>(null);
  const [status, setStatus] = useState<"available" | "unavailable">("unavailable");
  const [starts, setStarts] = useState(todayInTimezone(timezone));
  const [ends, setEnds] = useState(todayInTimezone(timezone));
  const [allDay, setAllDay] = useState(true);
  const [startTime, setStartTime] = useState("19:00");
  const [endTime, setEndTime] = useState("20:00");
  const [repeat, setRepeat] = useState<RepeatValue>("none");
  const [endMode, setEndMode] = useState<"never" | "on">("never");
  const [endDate, setEndDate] = useState(todayInTimezone(timezone));
  const [comment, setComment] = useState("");
  const [openMenu, setOpenMenu] = useState<"repeat" | "end" | null>(null);
  const [datePickerTarget, setDatePickerTarget] = useState<"starts" | "endDate" | null>(null);
  const [pickerMonth, setPickerMonth] = useState(todayInTimezone(timezone).slice(0, 7));
  const [pickerSelection, setPickerSelection] = useState(todayInTimezone(timezone));

  const today = todayInTimezone(timezone);

  const orderedWeekly = WEEKDAY_NAMES.map(
    (weekday) =>
      weekly.find((entry) => entry.weekday === weekday) ?? {
        weekday,
        available: true,
        startTime: null,
        endTime: null,
      },
  );

  function openAddSheet() {
    setError(null);
    setEditingWeekday(null);
    setStatus("unavailable");
    setStarts(today);
    setEnds(today);
    setAllDay(true);
    setRepeat("none");
    setEndMode("never");
    setEndDate(today);
    setStartTime("19:00");
    setEndTime("20:00");
    setComment("");
    setOpenMenu(null);
    setSheetOpen(true);
  }

  useEffect(() => {
    function openAdd() {
      openAddSheet();
    }
    window.addEventListener("harbourline:availability-add", openAdd);
    return () => window.removeEventListener("harbourline:availability-add", openAdd);
  });

  function openEditSheet(entry: AvailabilityWeeklyEntry) {
    setError(null);
    setEditingWeekday(entry.weekday);
    setStatus(entry.available ? "available" : "unavailable");
    const offset = (weekdayIndex(entry.weekday) - new Date(`${today}T00:00:00Z`).getUTCDay() + 7) % 7;
    const nextDate = addDays(today, offset);
    setStarts(nextDate);
    setEnds(nextDate);
    setAllDay(!entry.startTime || !entry.endTime);
    setStartTime(entry.startTime ?? "19:00");
    setEndTime(entry.endTime ?? "20:00");
    setRepeat("weekly");
    setEndMode("never");
    setEndDate(nextDate);
    setComment("");
    setOpenMenu(null);
    setSheetOpen(true);
  }

  async function save() {
    setError(null);
    setBusy(true);
    try {
      if (editingWeekday) {
        const nextWeekly = orderedWeekly.map((entry) =>
          entry.weekday === editingWeekday
            ? {
                weekday: entry.weekday,
                available: status === "available",
                startTime: status === "available" && !allDay ? startTime : null,
                endTime: status === "available" && !allDay ? endTime : null,
              }
            : entry,
        );
        const response = await fetch("/api/availability/weekly", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            weekly: nextWeekly.map((entry) => ({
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
        setSheetOpen(false);
        return;
      }

      if (repeat !== "none") {
        const weekday = WEEKDAY_NAMES[parseDate(starts).getUTCDay() === 0 ? 6 : parseDate(starts).getUTCDay() - 1];
        const nextWeekly = orderedWeekly.map((entry) =>
          entry.weekday === weekday
            ? {
                weekday: entry.weekday,
                available: status === "available",
                startTime: status === "available" && !allDay ? startTime : null,
                endTime: status === "available" && !allDay ? endTime : null,
              }
            : entry,
        );
        const response = await fetch("/api/availability/weekly", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            weekly: nextWeekly.map((entry) => ({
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
        setSheetOpen(false);
        return;
      }

      const rangeStart = starts;
      const rangeEnd = ends >= starts ? ends : starts;
      const days: string[] = [];
      for (let cursor = rangeStart; cursor <= rangeEnd && days.length < 62; cursor = addDays(cursor, 1)) {
        days.push(cursor);
      }
      const created: DateBlockRecord[] = [];
      for (const date of days) {
        const response = await fetch("/api/availability/date-blocks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
          dateBlock?: DateBlockRecord;
        };
        if (!response.ok) {
          if (response.status === 409) continue;
          setError(data.error ?? "Could not save unavailability.");
          return;
        }
        if (data.dateBlock) created.push(data.dateBlock);
      }
      if (created.length > 0) {
        setDateBlocks((current) =>
          [...current, ...created].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id),
        );
      }
      setSheetOpen(false);
    } catch {
      setError("Network error: could not save availability right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function removeBlock(id: number) {
    setError(null);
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
      setError("Network error: could not remove the unavailable date.");
    } finally {
      setBusy(false);
    }
  }

  const pickerDays = useMemo(() => {
    const [year, month] = pickerMonth.split("-").map(Number);
    const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const leading = (firstWeekday + 6) % 7;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const cells: Array<{ date: string; day: number } | null> = [];
    for (let i = 0; i < leading; i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({
        date: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
        day,
      });
    }
    return cells;
  }, [pickerMonth]);

  const pickerLabel = (() => {
    const [year, month] = pickerMonth.split("-").map(Number);
    return `${MONTH_LONG[month - 1]} ${year}`;
  })();

  const selectedPickerDate = (() => {
    const date = parseDate(pickerSelection);
    return `${date.getUTCDate()} ${MONTH_SHORT[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  })();

  function openDatePicker(target: "starts" | "endDate") {
    const initial = target === "starts" ? starts : endDate;
    setDatePickerTarget(target);
    setPickerSelection(initial);
    setPickerMonth(initial.slice(0, 7));
  }

  return (
    <div className="dep-availability" data-testid="deputy-availability">
      {error ? (
        <div className="hl-alert" role="alert">
          {error}
        </div>
      ) : null}
      <section className="dep-card" aria-labelledby="dep-oneoff-title">
        <h2 id="dep-oneoff-title" className="dep-card-title">
          One off
        </h2>
        <div className="dep-card-divider" />
        {dateBlocks.length === 0 ? (
          <p className="dep-muted-row">No one-off unavailability.</p>
        ) : (
          dateBlocks.map((block) => (
            <div key={block.id} className="dep-availability-row" data-testid="unavailable-date" data-date={block.date}>
              <div className="dep-availability-copy">
                <strong>{paddedShortDate(block.date)}</strong>
                <span>All day</span>
              </div>
              <span className="dep-status-pill dep-status-unavailable">● Unavailable</span>
              <button
                type="button"
                className="dep-icon-small"
                aria-label={`Remove unavailable date ${block.date}`}
                disabled={busy}
                onClick={() => void removeBlock(block.id)}
              >
                ✕
              </button>
            </div>
          ))
        )}
      </section>

      <section className="dep-card" aria-labelledby="dep-recurring-title">
        <h2 id="dep-recurring-title" className="dep-card-title">
          Recurring
        </h2>
        <div className="dep-card-divider" />
        {orderedWeekly.map((entry, index) => (
          <button
            key={entry.weekday}
            type="button"
            className="dep-availability-row dep-availability-button"
            data-testid="availability-recurring-row"
            data-weekday={entry.weekday}
            onClick={() => openEditSheet(entry)}
          >
            <span className="dep-availability-copy">
              <strong>{weekdayLabel(entry.weekday)}</strong>
              <span>
                {entry.available && entry.startTime && entry.endTime
                  ? `${displayTime(entry.startTime)} - ${displayTime(entry.endTime)}`
                  : "All day"}
              </span>
              <span>Every week</span>
            </span>
            <span
              className={`dep-status-pill ${
                entry.available ? "dep-status-available" : "dep-status-unavailable"
              }`}
            >
              ● {entry.available ? "Available" : "Unavailable"}
            </span>
            {index < orderedWeekly.length - 1 ? <span className="dep-inserted-divider" /> : null}
          </button>
        ))}
      </section>

      <p className="dep-location-label">{businessName}</p>

      {sheetOpen ? (
        <div className="dep-availability-sheet" role="dialog" aria-modal="true" aria-label={editingWeekday ? "Edit availability" : "Add availability"}>
          <div className="dep-sheet-head">
            <button
              type="button"
              className="dep-back-btn"
              aria-label="Back"
              onClick={() => setSheetOpen(false)}
            >
              ←
            </button>
            <strong>{editingWeekday ? "Edit availability" : "Add availability"}</strong>
          </div>
          <div className="dep-sheet-body">
            <div className="dep-segmented" role="group" aria-label="Availability status">
              <button
                type="button"
                aria-pressed={status === "available"}
                className={status === "available" ? "is-active" : undefined}
                onClick={() => setStatus("available")}
              >
                Available
              </button>
              <button
                type="button"
                aria-pressed={status === "unavailable"}
                className={status === "unavailable" ? "is-active" : undefined}
                onClick={() => setStatus("unavailable")}
              >
                Unavailable
              </button>
            </div>
            <div className="dep-card-divider" />
            <div className="dep-form-row">
              <span className="dep-form-label">📅 Starts</span>
              <button type="button" className="dep-chip" onClick={() => openDatePicker("starts")}>
                {shortDate(starts)}
              </button>
            </div>
            {repeat === "none" ? (
              <div className="dep-form-row">
                <span className="dep-form-label">Ends</span>
                <button type="button" className="dep-chip" onClick={() => openDatePicker("endDate")}>
                  {shortDate(ends)}
                </button>
              </div>
            ) : null}
            <div className="dep-card-divider" />
            <div className="dep-form-row">
              <span className="dep-form-label">🕒 All day</span>
              <button
                type="button"
                role="switch"
                aria-checked={allDay}
                aria-label="All day"
                className="dep-switch"
                onClick={() => setAllDay((value) => !value)}
              >
                <span className="dep-switch-thumb" aria-hidden="true" />
              </button>
            </div>
            {!allDay ? (
              <div className="dep-time-chips">
                <button type="button" className="dep-chip" onClick={() => setStartTime(startTime)}>
                  {displayTime(startTime)}
                </button>
                <span>-</span>
                <button type="button" className="dep-chip" onClick={() => setEndTime(endTime)}>
                  {displayTime(endTime)}
                </button>
                <input
                  type="time"
                  aria-label="Start time"
                  className="dep-time-input"
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                />
                <input
                  type="time"
                  aria-label="End time"
                  className="dep-time-input"
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                />
              </div>
            ) : null}
            <div className="dep-card-divider" />
            <div className="dep-form-row dep-dropdown-anchor">
              <span className="dep-form-label">🔁 Repeat</span>
              <button
                type="button"
                className="dep-dropdown-trigger"
                aria-haspopup="listbox"
                aria-expanded={openMenu === "repeat"}
                onClick={() => setOpenMenu(openMenu === "repeat" ? null : "repeat")}
              >
                {REPEAT_LABELS[repeat]} <span aria-hidden="true">▾</span>
              </button>
              {openMenu === "repeat" ? (
                <div className="dep-dropdown-menu" role="listbox" aria-label="Repeat options">
                  {(Object.keys(REPEAT_LABELS) as RepeatValue[]).map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="option"
                      aria-selected={repeat === value}
                      className="dep-dropdown-option"
                      onClick={() => {
                        setRepeat(value);
                        setOpenMenu(null);
                      }}
                    >
                      {repeat === value ? "✓ " : ""}
                      {REPEAT_LABELS[value]}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            {repeat !== "none" ? (
              <>
                <div className="dep-form-row dep-subrow">
                  <span>
                    <strong>Repeat on days</strong>
                    <small>
                      Weekly on {weekdayLabel(
                        WEEKDAY_NAMES[parseDate(starts).getUTCDay() === 0 ? 6 : parseDate(starts).getUTCDay() - 1],
                      )}
                    </small>
                  </span>
                </div>
                <div className="dep-form-row dep-subrow dep-dropdown-anchor">
                  <span>End date</span>
                  <button
                    type="button"
                    className="dep-dropdown-trigger"
                    aria-haspopup="listbox"
                    aria-expanded={openMenu === "end"}
                    onClick={() => setOpenMenu(openMenu === "end" ? null : "end")}
                  >
                    {endMode === "never" ? "Doesn't end" : `Ends on ${shortDate(endDate)}`}{" "}
                    <span aria-hidden="true">▾</span>
                  </button>
                  {openMenu === "end" ? (
                    <div className="dep-dropdown-menu" role="listbox" aria-label="End date options">
                      <button
                        type="button"
                        role="option"
                        aria-selected={endMode === "never"}
                        className="dep-dropdown-option"
                        onClick={() => {
                          setEndMode("never");
                          setOpenMenu(null);
                        }}
                      >
                        {endMode === "never" ? "✓ " : ""}Doesn&apos;t end
                      </button>
                      <button
                        type="button"
                        role="option"
                        aria-selected={endMode === "on"}
                        className="dep-dropdown-option"
                        onClick={() => {
                          setEndMode("on");
                          setOpenMenu(null);
                          openDatePicker("endDate");
                        }}
                      >
                        {endMode === "on" ? "✓ " : ""}Ends on
                      </button>
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}
            <div className="dep-card-divider" />
            <textarea
              className="dep-comment-input"
              aria-label="Availability comment"
              placeholder="Add comment..."
              rows={2}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          </div>
          <div className="dep-sheet-footer">
            <button type="button" className="dep-btn dep-btn-primary" disabled={busy} onClick={() => void save()}>
              {status === "available" ? "Save availability" : "Save unavailability"}
            </button>
          </div>
        </div>
      ) : null}

      {datePickerTarget ? (
        <div className="dep-modal-scrim" role="dialog" aria-modal="true" aria-label="Select date">
          <div className="dep-datepicker">
            <span className="dep-datepicker-label">Select date</span>
            <strong className="dep-datepicker-selected">{selectedPickerDate}</strong>
            <div className="dep-card-divider" />
            <div className="dep-datepicker-head">
              <button
                type="button"
                className="dep-dropdown-trigger"
                onClick={() => setPickerMonth(pickerMonth)}
              >
                {pickerLabel} <span aria-hidden="true">▾</span>
              </button>
              <div className="dep-datepicker-nav">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => {
                    const [y, m] = pickerMonth.split("-").map(Number);
                    const next = new Date(Date.UTC(y, m - 2, 1));
                    setPickerMonth(`${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`);
                  }}
                >
                  ‹
                </button>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => {
                    const [y, m] = pickerMonth.split("-").map(Number);
                    const next = new Date(Date.UTC(y, m, 1));
                    setPickerMonth(`${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`);
                  }}
                >
                  ›
                </button>
              </div>
            </div>
            <div className="dep-datepicker-weekdays" aria-hidden="true">
              {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
                <span key={`${day}-${index}`}>{day}</span>
              ))}
            </div>
            <div className="dep-datepicker-grid">
              {pickerDays.map((cell, index) =>
                cell ? (
                  <button
                    key={cell.date}
                    type="button"
                    className="dep-datepicker-day"
                    aria-label={cell.date}
                    disabled={cell.date < today}
                    data-today={cell.date === today ? "true" : undefined}
                    data-selected={cell.date === pickerSelection ? "true" : undefined}
                    onClick={() => setPickerSelection(cell.date)}
                  >
                    {cell.day}
                  </button>
                ) : (
                  <span key={`blank-${index}`} />
                ),
              )}
            </div>
            <div className="dep-datepicker-actions">
              <button type="button" className="dep-link-button" onClick={() => setDatePickerTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="dep-link-button"
                onClick={() => {
                  if (datePickerTarget === "starts") {
                    setStarts(pickerSelection);
                    if (repeat === "none" && ends < pickerSelection) setEnds(pickerSelection);
                  } else {
                    setEndDate(pickerSelection);
                  }
                  setDatePickerTarget(null);
                }}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
