"use client";

import { useEffect, useState } from "react";
import type { TimesheetEntryRecord, TimesheetWeekGroup } from "@/lib/timesheet-types";
import { formatEntryDate, formatHoursValue } from "@/lib/timesheet-display";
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
    <div className="hl-stack" data-testid="employee-timesheets">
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
        <p className="hl-meta hl-muted">Loading timesheets…</p>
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
    </div>
  );
}
