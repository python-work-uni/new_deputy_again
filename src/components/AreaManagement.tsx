"use client";

import { useState } from "react";
import { Modal } from "@/components/Modal";

export interface AreaOptionWithUsage {
  id: number;
  name: string;
  colour: string;
  staffCount?: number;
  shiftCount?: number;
  clockSessionCount?: number;
  timesheetEntryCount?: number;
}

export interface AreaUsageCounts {
  staffCount: number;
  shiftCount: number;
  clockSessionCount: number;
  timesheetEntryCount: number;
}

export function areaUsageCounts(area: AreaOptionWithUsage): AreaUsageCounts {
  return {
    staffCount: Number(area.staffCount ?? 0),
    shiftCount: Number(area.shiftCount ?? 0),
    clockSessionCount: Number(area.clockSessionCount ?? 0),
    timesheetEntryCount: Number(area.timesheetEntryCount ?? 0),
  };
}

export function areaUsageText(area: AreaOptionWithUsage): string {
  const counts = areaUsageCounts(area);
  return `Staff: ${counts.staffCount} · Shifts: ${counts.shiftCount} · Clock sessions: ${counts.clockSessionCount} · Timesheets: ${counts.timesheetEntryCount}`;
}

export function areaIsInUse(area: AreaOptionWithUsage): boolean {
  const counts = areaUsageCounts(area);
  return (
    counts.staffCount + counts.shiftCount + counts.clockSessionCount + counts.timesheetEntryCount >
    0
  );
}

export interface AreaDeleteResult {
  deletedAreaId: number;
  replacementAreaId: number | null;
}

export function AreaDeleteDialog({
  area,
  areas,
  onClose,
  onDeleted,
}: {
  area: AreaOptionWithUsage;
  areas: AreaOptionWithUsage[];
  onClose: () => void;
  onDeleted: (result: AreaDeleteResult) => void;
}) {
  const [replacementId, setReplacementId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inUse = areaIsInUse(area);
  const others = areas.filter((item) => item.id !== area.id);

  async function confirmDelete() {
    if (inUse && replacementId === "") return;
    setError(null);
    setBusy(true);
    try {
      const query =
        inUse && replacementId !== ""
          ? `?replacementAreaId=${encodeURIComponent(replacementId)}`
          : "";
      const response = await fetch(`/api/areas/${area.id}${query}`, { method: "DELETE" });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not delete area.");
        return;
      }
      onDeleted({
        deletedAreaId: area.id,
        replacementAreaId: inUse && replacementId !== "" ? Number(replacementId) : null,
      });
    } catch {
      setError("Network error: could not delete area right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Delete area" onClose={onClose}>
      <div className="hl-stack">
        {error ? (
          <div className="hl-alert" role="alert">
            {error}
          </div>
        ) : null}
        <div className="hl-dialog-section">
          <strong>{area.name}</strong>
          <span>{areaUsageText(area)}</span>
        </div>
        {inUse ? (
          <div className="hl-field">
            <label className="hl-label" htmlFor="area-delete-replacement">
              Replacement area
            </label>
            <select
              id="area-delete-replacement"
              className="hl-input"
              value={replacementId}
              onChange={(event) => setReplacementId(event.target.value)}
            >
              <option value="">Select replacement area</option>
              {others.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="hl-form-actions">
          <button
            type="button"
            className="hl-btn hl-btn-danger"
            disabled={busy || (inUse && replacementId === "")}
            onClick={() => void confirmDelete()}
          >
            Confirm delete
          </button>
          <button type="button" className="hl-btn hl-btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </Modal>
  );
}
