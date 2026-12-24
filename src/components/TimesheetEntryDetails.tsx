"use client";

import type { TimesheetEntryRecord } from "@/lib/timesheet-types";
import {
  formatEntryDate,
  formatHoursValue,
  formatLocalDateTime,
  formatLocalTime12,
  formatSignedVariance,
} from "@/lib/timesheet-display";

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

const STATUS_CLASSES: Record<string, string> = {
  pending: "hl-pill-pending",
  approved: "hl-pill-approved",
  rejected: "hl-pill-rejected",
};

export function TimesheetEntryDetails({
  entry,
  timezone,
  showEmployee = false,
}: {
  entry: TimesheetEntryRecord;
  timezone: string;
  showEmployee?: boolean;
}) {
  const linked =
    entry.shiftId !== null &&
    entry.scheduledStartAt !== null &&
    entry.scheduledEndAt !== null;
  const hasActual = entry.startedAt !== null && entry.endedAt !== null;

  return (
    <div className="hl-ts-entry-main">
      {showEmployee ? (
        <strong data-testid="entry-employee" className="hl-ts-date">
          {entry.employeeName}
        </strong>
      ) : null}
      <div className="hl-ts-entry-head">
        <span data-testid="entry-date" className="hl-ts-date">
          {formatEntryDate(entry.workDate)}
        </span>
        <span
          data-testid="entry-status"
          className={`hl-pill ${STATUS_CLASSES[entry.status] ?? "hl-pill-neutral"}`}
        >
          {STATUS_LABELS[entry.status] ?? entry.status}
        </span>
        {entry.isLate ? (
          <span data-testid="entry-late" className="hl-pill hl-pill-warning">
            Late
          </span>
        ) : null}
        {entry.isEarly ? (
          <span data-testid="entry-early" className="hl-pill hl-pill-neutral">
            Early
          </span>
        ) : null}
      </div>

      <div className="hl-ts-entry-grid">
        <span data-testid="entry-actual">
          {hasActual
            ? `Actual ${formatLocalTime12(entry.startedAt!, timezone)} – ${formatLocalTime12(
                entry.endedAt!,
                timezone,
              )}`
            : "Actual —"}
        </span>
        {linked ? (
          <span data-testid="entry-scheduled">
            Scheduled {formatLocalTime12(entry.scheduledStartAt!, timezone)} –{" "}
            {formatLocalTime12(entry.scheduledEndAt!, timezone)}
          </span>
        ) : null}
        <span data-testid="entry-break">Break: {entry.breakMinutes} min</span>
        <span
          data-testid="entry-payable"
          data-payable-minutes={String(entry.payableMinutes)}
        >
          Payable: {formatHoursValue(entry.payableMinutes)} h
        </span>
        {linked && entry.varianceMinutes !== null ? (
          <span
            data-testid="entry-variance"
            data-variance-minutes={String(entry.varianceMinutes)}
          >
            Variance: {formatSignedVariance(entry.varianceMinutes)}
          </span>
        ) : null}
      </div>

      {entry.notes ? (
        <p data-testid="entry-notes" className="hl-ts-notes">
          {entry.notes}
        </p>
      ) : null}
      {entry.status === "rejected" && entry.rejectionReason ? (
        <p data-testid="entry-rejection-reason" className="hl-ts-rejection">
          Rejected: {entry.rejectionReason}
        </p>
      ) : null}
      {entry.status === "approved" && entry.approvedAt ? (
        <p data-testid="entry-approval-meta" className="hl-meta hl-muted">
          Approved by {entry.approvedByName ?? "Manager"} ·{" "}
          <time dateTime={entry.approvedAt}>{formatLocalDateTime(entry.approvedAt, timezone)}</time>
        </p>
      ) : null}
      {entry.editedAt ? (
        <p data-testid="entry-audit-meta" className="hl-meta hl-muted">
          Edited by {entry.editedByName ?? "User"} ·{" "}
          <time dateTime={entry.editedAt}>{formatLocalDateTime(entry.editedAt, timezone)}</time>
        </p>
      ) : null}
    </div>
  );
}
