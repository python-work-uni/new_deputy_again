"use client";

import { useEffect, useState, type FormEvent } from "react";
import { LEAVE_TYPE_LABELS } from "@/lib/rostering";
import type { LeaveRequestRecord } from "@/lib/rostering-types";

interface Balances {
  annualLeaveDays: number;
  sickLeaveDays: number;
}

function formatRequestDates(startDate: string, endDate: string): string {
  const fmt = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return new Intl.DateTimeFormat("en-AU", {
      timeZone: "UTC",
      weekday: "short",
      day: "2-digit",
      month: "short",
    })
      .format(new Date(Date.UTC(year, month - 1, day)))
      .replace(",", "");
  };
  return startDate === endDate ? fmt(startDate) : `${fmt(startDate)} - ${fmt(endDate)}`;
}

export function DeputyLeave() {
  const [balances, setBalances] = useState<Balances | null>(null);
  const [requests, setRequests] = useState<LeaveRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [leaveType, setLeaveType] = useState("annual");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const response = await fetch("/api/leave");
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        balances?: Balances;
        requests?: LeaveRequestRecord[];
      };
      if (!response.ok) {
        setError(data.error ?? "Could not load leave requests.");
        return;
      }
      if (data.balances) setBalances(data.balances);
      setRequests(data.requests ?? []);
      setError(null);
    } catch {
      setError("Network error: could not load leave requests right now. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Initial fetch; state updates happen asynchronously after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: leaveType, startDate, endDate, reason }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setFormError(data.error ?? "Could not submit the leave request.");
        return;
      }
      setStartDate("");
      setEndDate("");
      setReason("");
      setSheetOpen(false);
      await load();
    } catch {
      setFormError("Network error: could not submit the leave request. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function cancelRequest(id: number) {
    setError(null);
    setBusy(true);
    try {
      const response = await fetch(`/api/leave/${id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not cancel the leave request.");
        return;
      }
      await load();
    } catch {
      setError("Network error: could not cancel the leave request.");
    } finally {
      setBusy(false);
    }
  }

  const activeRequests = requests.filter((request) => request.status !== "cancelled");

  return (
    <div className="dep-leave" data-testid="deputy-leave">
      {error ? (
        <div className="hl-alert" role="alert">
          {error}
        </div>
      ) : null}
      {loading ? (
        <p className="dep-loading">Loading leave requests…</p>
      ) : activeRequests.length === 0 ? (
        <div className="dep-leave-empty">
          <p>You haven&apos;t requested any leave.</p>
          <p>Tap &apos;+&apos; to do so.</p>
        </div>
      ) : (
        <div className="dep-leave-list">
          {balances ? (
            <div className="dep-balance-row">
              <span className="dep-balance-chip">Annual {balances.annualLeaveDays}d</span>
              <span className="dep-balance-chip">Sick {balances.sickLeaveDays}d</span>
            </div>
          ) : null}
          {activeRequests.map((request) => (
            <article key={request.id} className="dep-card dep-leave-card" data-testid="leave-request" data-leave-id={request.id} data-status={request.status}>
              <div className="dep-leave-card-head">
                <strong>{LEAVE_TYPE_LABELS[request.type] ?? request.type} leave</strong>
                <span
                  className={`dep-status-pill ${
                    request.status === "approved"
                      ? "dep-status-approved"
                      : request.status === "declined"
                        ? "dep-status-unavailable"
                        : "dep-status-requested"
                  }`}
                >
                  ● {request.status[0].toUpperCase() + request.status.slice(1)}
                </span>
              </div>
              <span>{formatRequestDates(request.startDate, request.endDate)}</span>
              {request.reason ? <p className="dep-leave-reason">{request.reason}</p> : null}
              {request.managerNote ? (
                <p className="dep-leave-note">Manager note: {request.managerNote}</p>
              ) : null}
              {request.status === "pending" ? (
                <button
                  type="button"
                  className="dep-btn dep-btn-secondary"
                  disabled={busy}
                  onClick={() => void cancelRequest(request.id)}
                >
                  Cancel request
                </button>
              ) : null}
            </article>
          ))}
        </div>
      )}

      <button
        type="button"
        className="dep-fab"
        aria-label="New leave request"
        onClick={() => {
          setFormError(null);
          setSheetOpen(true);
        }}
      >
        +
      </button>

      {sheetOpen ? (
        <div className="dep-availability-sheet" role="dialog" aria-modal="true" aria-label="Leave request">
          <div className="dep-sheet-head">
            <button
              type="button"
              className="dep-back-btn"
              aria-label="Back"
              onClick={() => setSheetOpen(false)}
            >
              ←
            </button>
            <strong>Leave Request</strong>
          </div>
          <form className="dep-sheet-body" onSubmit={submitRequest}>
            {formError ? (
              <div className="hl-alert" role="alert">
                {formError}
              </div>
            ) : null}
            <div className="dep-field">
              <label htmlFor="dep-leave-type">Leave type</label>
              <select
                id="dep-leave-type"
                className="dep-input"
                value={leaveType}
                onChange={(event) => setLeaveType(event.target.value)}
              >
                <option value="annual">Annual</option>
                <option value="sick">Sick/Personal</option>
                <option value="unpaid">Unpaid</option>
              </select>
            </div>
            <div className="dep-field">
              <label htmlFor="dep-leave-start">Start date</label>
              <input
                id="dep-leave-start"
                className="dep-input"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                required
              />
            </div>
            <div className="dep-field">
              <label htmlFor="dep-leave-end">End date</label>
              <input
                id="dep-leave-end"
                className="dep-input"
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                required
              />
            </div>
            <div className="dep-field">
              <label htmlFor="dep-leave-reason">Reason</label>
              <textarea
                id="dep-leave-reason"
                className="dep-input"
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                required
              />
            </div>
            <button type="submit" className="dep-btn dep-btn-primary" disabled={busy}>
              Request leave
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
