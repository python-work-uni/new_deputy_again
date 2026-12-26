"use client";

import { useEffect, useState, type FormEvent } from "react";
import { LEAVE_TYPE_LABELS } from "@/lib/rostering";
import type { LeaveRequestRecord } from "@/lib/rostering-types";

interface Balances {
  annualLeaveDays: number;
  sickLeaveDays: number;
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  declined: "Declined",
  cancelled: "Cancelled",
};

export function LeaveClient({ role }: { role: "manager" | "employee" }) {
  const [balances, setBalances] = useState<Balances | null>(null);
  const [requests, setRequests] = useState<LeaveRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaveType, setLeaveType] = useState("annual");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [managerNotes, setManagerNotes] = useState<Record<number, string>>({});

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
    let cancelled = false;
    async function initialLoad() {
      try {
        const response = await fetch("/api/leave");
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
          balances?: Balances;
          requests?: LeaveRequestRecord[];
        };
        if (cancelled) return;
        if (!response.ok) {
          setError(data.error ?? "Could not load leave requests.");
          return;
        }
        if (data.balances) setBalances(data.balances);
        setRequests(data.requests ?? []);
        setError(null);
      } catch {
        if (!cancelled) setError("Network error: could not load leave requests right now. Check your connection.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void initialLoad();
    return () => {
      cancelled = true;
    };
  }, []);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: leaveType,
          startDate,
          endDate,
          reason,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setFormError(data.error ?? "Could not submit the leave request.");
        return;
      }
      setStartDate("");
      setEndDate("");
      setReason("");
      await load();
    } catch {
      setFormError("Network error: could not submit the leave request right now. Check your connection.");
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
      setError("Network error: could not cancel the leave request right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function decide(id: number, action: "approve" | "decline") {
    setError(null);
    setBusy(true);
    try {
      const response = await fetch(`/api/leave/${id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: managerNotes[id] ?? "" }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not complete the decision.");
        return;
      }
      setManagerNotes((current) => ({ ...current, [id]: "" }));
      await load();
    } catch {
      setError("Network error: could not complete the decision right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  const isManager = role === "manager";

  return (
    <div className="hl-stack" data-testid={isManager ? "deputy-leave-review" : undefined}>
      {error ? (
        <div className="hl-alert" role="alert">
          {error}
        </div>
      ) : null}

      {!isManager ? (
        <>
          <div className="hl-stat-row">
            <div className="hl-stat">
              <span className="hl-stat-label">Annual leave</span>
              <span className="hl-stat-value" data-testid="annual-balance">
                {balances ? `${balances.annualLeaveDays} days` : "—"}
              </span>
            </div>
            <div className="hl-stat">
              <span className="hl-stat-label">Sick/Personal leave</span>
              <span className="hl-stat-value" data-testid="sick-balance">
                {balances ? `${balances.sickLeaveDays} days` : "—"}
              </span>
            </div>
          </div>

          <section className="hl-card" aria-labelledby="leave-request-title">
            <h2 id="leave-request-title" className="hl-card-title">
              Request leave
            </h2>
            {formError ? (
              <div className="hl-alert" role="alert">
                {formError}
              </div>
            ) : null}
            <form className="hl-stack" onSubmit={submitRequest}>
              <div className="hl-form-grid">
                <div className="hl-field">
                  <label className="hl-label" htmlFor="leave-type">
                    Leave type
                  </label>
                  <select
                    id="leave-type"
                    className="hl-input"
                    value={leaveType}
                    onChange={(event) => setLeaveType(event.target.value)}
                  >
                    <option value="annual">Annual</option>
                    <option value="sick">Sick/Personal</option>
                    <option value="unpaid">Unpaid</option>
                  </select>
                </div>
                <div className="hl-field">
                  <label className="hl-label" htmlFor="leave-start">
                    Start date
                  </label>
                  <input
                    id="leave-start"
                    className="hl-input"
                    type="date"
                    value={startDate}
                    onChange={(event) => setStartDate(event.target.value)}
                    required
                  />
                </div>
                <div className="hl-field">
                  <label className="hl-label" htmlFor="leave-end">
                    End date
                  </label>
                  <input
                    id="leave-end"
                    className="hl-input"
                    type="date"
                    value={endDate}
                    onChange={(event) => setEndDate(event.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="leave-reason">
                  Reason
                </label>
                <textarea
                  id="leave-reason"
                  className="hl-input"
                  rows={2}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  required
                />
              </div>
              <div className="hl-form-actions">
                <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
                  Request leave
                </button>
              </div>
            </form>
          </section>
        </>
      ) : null}

      <section className="hl-card" aria-labelledby="leave-history-title">
        <h2 id="leave-history-title" className="hl-card-title">
          {isManager ? "All leave requests" : "Leave history"}
        </h2>
        {loading ? (
          <p className="hl-meta hl-muted">Loading leave requests…</p>
        ) : (
          <div className="hl-stack" data-testid="leave-history">
            {requests.length === 0 ? (
              <p className="hl-empty-note">No leave requests yet.</p>
            ) : (
              requests.map((request) => {
                const canCancel =
                  !isManager && (request.status === "pending" || request.status === "approved");
                return (
                  <div
                    key={request.id}
                    className={`hl-leave-row${isManager ? " dep-card hl-dep-leave-row" : ""}`}
                    data-testid="leave-request"
                    data-leave-id={request.id}
                    data-status={request.status}
                  >
                    <div className="hl-leave-row-head">
                      <div className="hl-row">
                        <strong>{LEAVE_TYPE_LABELS[request.type] ?? request.type}</strong>
                        {isManager ? <span>{request.employeeName}</span> : null}
                        <span
                          className={`hl-pill hl-pill-neutral${
                            isManager ? " dep-status-pill hl-dep-leave-pill" : ""
                          }`}
                        >
                          {STATUS_LABELS[request.status] ?? request.status}
                        </span>
                      </div>
                      <span className="hl-meta">
                        {request.startDate} – {request.endDate} · {request.days}{" "}
                        {request.days === 1 ? "day" : "days"}
                      </span>
                    </div>
                    <span>{request.reason}</span>
                    {request.managerNote ? (
                      <span className="hl-meta">Manager note: {request.managerNote}</span>
                    ) : null}
                    {canCancel ? (
                      <div className="hl-form-actions">
                        <button
                          type="button"
                          className="hl-btn hl-btn-danger hl-btn-small"
                          disabled={busy}
                          onClick={() => cancelRequest(request.id)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : null}
                    {isManager && request.status === "pending" ? (
                      <div className="hl-leave-actions">
                        <div className="hl-field">
                          <label className="hl-label" htmlFor={`manager-note-${request.id}`}>
                            Manager note
                          </label>
                          <input
                            id={`manager-note-${request.id}`}
                            className="hl-input"
                            value={managerNotes[request.id] ?? ""}
                            onChange={(event) =>
                              setManagerNotes((current) => ({
                                ...current,
                                [request.id]: event.target.value,
                              }))
                            }
                          />
                        </div>
                        <button
                          type="button"
                          className="hl-btn hl-btn-primary"
                          disabled={busy}
                          onClick={() => decide(request.id, "approve")}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="hl-btn hl-btn-danger"
                          disabled={busy}
                          onClick={() => decide(request.id, "decline")}
                        >
                          Decline
                        </button>
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>
    </div>
  );
}
