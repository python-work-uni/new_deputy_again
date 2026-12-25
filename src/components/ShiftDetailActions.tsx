"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ShiftDetailActions({
  shiftId,
  isOpen,
  initiallyRequested,
  canEdit,
}: {
  shiftId: number;
  isOpen: boolean;
  initiallyRequested: boolean;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [requested, setRequested] = useState(initiallyRequested);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function requestShift() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const response = await fetch(`/api/open-shifts/${shiftId}/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not request this shift.");
        return;
      }
      setRequested(true);
      setMessage("Shift requested.");
      router.refresh();
    } catch {
      setError("Network error: could not request the shift. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function withdrawRequest() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const response = await fetch(`/api/open-shifts/${shiftId}/requests`, {
        method: "DELETE",
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not withdraw the request.");
        return;
      }
      setRequested(false);
      setMessage("Request withdrawn.");
      router.refresh();
    } catch {
      setError("Network error: could not withdraw the request. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function cantWork() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const response = await fetch("/api/shift-offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shiftId, targetType: "location", note: "" }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not offer this shift for cover.");
        return;
      }
      setMessage("Shift offered for cover.");
      router.refresh();
    } catch {
      setError("Network error: could not offer the shift. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dep-shift-actions">
      {error ? (
        <div className="hl-alert" role="alert">
          {error}
        </div>
      ) : null}
      {message ? (
        <p className="dep-shift-action-note" role="status">
          {message}
        </p>
      ) : null}
      {isOpen ? (
        requested ? (
          <div className="dep-shift-footer">
            <p>Pending approval</p>
            <button
              type="button"
              className="dep-btn dep-btn-secondary"
              disabled={busy}
              onClick={() => void withdrawRequest()}
            >
              Withdraw request
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="dep-btn dep-btn-primary"
            disabled={busy}
            onClick={() => void requestShift()}
          >
            Request shift
          </button>
        )
      ) : canEdit ? (
        <button
          type="button"
          className="dep-btn dep-btn-secondary"
          disabled={busy}
          onClick={() => void cantWork()}
        >
          Can&apos;t work
        </button>
      ) : null}
    </div>
  );
}
