"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Modal } from "./Modal";
import type {
  EmployeeAdjustmentPreview,
  HolidayRecord,
  PayRunDetail,
  PayRunEmployee,
  PayRunSummary,
  PayrollSettingsRecord,
  TaxRulesRecord,
} from "@/lib/payroll-store";
import { todayInTimezone, weekBounds } from "@/lib/rostering";

interface Props {
  timezone: string;
  initialSettings: PayrollSettingsRecord;
  initialTaxRules: TaxRulesRecord;
  initialHolidays: HolidayRecord[];
  initialPayRuns: PayRunSummary[];
}

interface SettingsFormState {
  superRate: string;
  overtimeThreshold: string;
  overtimeMultiplier: string;
  weekdayMultiplier: string;
  saturdayMultiplier: string;
  sundayMultiplier: string;
  publicHolidayMultiplier: string;
}

interface HolidayDialogState {
  mode: "add" | "edit";
  id?: number;
  date: string;
  name: string;
}

interface AdjustmentDialogState {
  mode: "add" | "edit";
  adjustment?: EmployeeAdjustmentPreview;
  employeeId: number | "";
  type: "allowance" | "deduction";
  label: string;
  amount: string;
}

function formatScaled(value: number): string {
  return String(Number(value.toFixed(2)));
}

function settingsToForm(settings: PayrollSettingsRecord): SettingsFormState {
  return {
    superRate: formatScaled(settings.superRateBps / 100),
    overtimeThreshold: formatScaled(settings.overtimeThresholdMinutes / 60),
    overtimeMultiplier: formatScaled(settings.overtimeMultiplierBps / 10000),
    weekdayMultiplier: formatScaled(settings.weekdayMultiplierBps / 10000),
    saturdayMultiplier: formatScaled(settings.saturdayMultiplierBps / 10000),
    sundayMultiplier: formatScaled(settings.sundayMultiplierBps / 10000),
    publicHolidayMultiplier: formatScaled(settings.publicHolidayMultiplierBps / 10000),
  };
}

function parseDecimalToScaled(raw: string, scale: number): number | null {
  const text = raw.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const [wholePart, fractionPart = ""] = text.split(".");
  const fraction = fractionPart.padEnd(2, "0").slice(0, 2);
  const valueTimes100 = Number(wholePart) * 100 + Number(fraction);
  if (!Number.isFinite(valueTimes100)) return null;
  return Math.round((valueTimes100 * scale) / 100);
}

function formatMoney(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(cents));
  const whole = Math.floor(abs / 100);
  const fraction = abs % 100;
  return `${sign}$${whole}.${String(fraction).padStart(2, "0")}`;
}

function formatAmountInput(cents: number): string {
  const abs = Math.abs(Math.trunc(cents));
  const whole = Math.floor(abs / 100);
  const fraction = abs % 100;
  return `${whole}.${String(fraction).padStart(2, "0")}`;
}

function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(2);
}

function formatDayType(dayType: string): string {
  return dayType.replace(/_/g, " ");
}

function formatWholeAud(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString("en-AU")}`;
}

function formatRate(bps: number): string {
  return String(Number((bps / 100).toFixed(2)));
}

function sortHolidays(list: HolidayRecord[]): HolidayRecord[] {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return a.id - b.id;
  });
}

const TOTAL_FIELDS: Array<{ key: string; label: string; pick: (employee: PayRunEmployee) => number }> = [
  { key: "ordinaryPay", label: "Ordinary pay", pick: (employee) => employee.ordinaryPayCents },
  { key: "overtimePay", label: "Overtime pay", pick: (employee) => employee.overtimePayCents },
  { key: "allowances", label: "Allowances", pick: (employee) => employee.allowancesCents },
  { key: "deductions", label: "Deductions", pick: (employee) => employee.deductionsCents },
  { key: "gross", label: "Gross", pick: (employee) => employee.grossCents },
  { key: "super", label: "Super (estimate)", pick: (employee) => employee.superCents },
  { key: "payg", label: "PAYG (estimate)", pick: (employee) => employee.paygCents },
  { key: "net", label: "Net", pick: (employee) => employee.netCents },
];

const EMPLOYEE_TOTAL_FIELDS: Array<{
  key: string;
  label: string;
  pick: (employee: PayRunEmployee) => number;
}> = [
  { key: "gross", label: "Gross", pick: (employee) => employee.grossCents },
  { key: "super", label: "Super (estimate)", pick: (employee) => employee.superCents },
  { key: "payg", label: "PAYG (estimate)", pick: (employee) => employee.paygCents },
  { key: "deductions", label: "Deductions", pick: (employee) => employee.deductionsCents },
  { key: "net", label: "Net", pick: (employee) => employee.netCents },
];

function duplicateLocalWeek(timezone: string): { start: string; end: string; days: string[] } {
  const week = weekBounds(todayInTimezone(timezone), "monday");
  return { start: week.startDate, end: week.endDate, days: week.days };
}

export function PayrollManagerClient({
  timezone,
  initialSettings,
  initialTaxRules,
  initialHolidays,
  initialPayRuns,
}: Props) {
  const initialWeek = duplicateLocalWeek(timezone);
  const [isMobile, setIsMobile] = useState(false);
  const [settingsForm, setSettingsForm] = useState<SettingsFormState>(() =>
    settingsToForm(initialSettings),
  );
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [taxRules] = useState<TaxRulesRecord>(initialTaxRules);

  const [holidays, setHolidays] = useState<HolidayRecord[]>(() => sortHolidays(initialHolidays));
  const [holidayError, setHolidayError] = useState<string | null>(null);
  const [holidayDialog, setHolidayDialog] = useState<HolidayDialogState | null>(null);
  const [holidayDialogError, setHolidayDialogError] = useState<string | null>(null);
  const [holidayBusy, setHolidayBusy] = useState(false);

  const [periodStart, setPeriodStart] = useState(initialWeek.start);
  const [periodEnd, setPeriodEnd] = useState(initialWeek.days[6]);
  const [payRunError, setPayRunError] = useState<string | null>(null);
  const [payRuns, setPayRuns] = useState<PayRunSummary[]>(initialPayRuns);
  const [payRunDetail, setPayRunDetail] = useState<PayRunDetail | null>(null);
  const [detailBusy, setDetailBusy] = useState(false);

  const [adjustmentDialog, setAdjustmentDialog] = useState<AdjustmentDialogState | null>(null);
  const [adjustmentDialogError, setAdjustmentDialogError] = useState<string | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    function update() {
      setIsMobile(media.matches);
    }
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  function updateSettingsField(field: keyof SettingsFormState, value: string) {
    setSettingsForm((current) => ({ ...current, [field]: value }));
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSettingsError(null);
    setSettingsSaved(false);
    const superRateBps = parseDecimalToScaled(settingsForm.superRate, 100);
    const overtimeThresholdMinutes = parseDecimalToScaled(settingsForm.overtimeThreshold, 60);
    const overtimeMultiplierBps = parseDecimalToScaled(settingsForm.overtimeMultiplier, 10000);
    const weekdayMultiplierBps = parseDecimalToScaled(settingsForm.weekdayMultiplier, 10000);
    const saturdayMultiplierBps = parseDecimalToScaled(settingsForm.saturdayMultiplier, 10000);
    const sundayMultiplierBps = parseDecimalToScaled(settingsForm.sundayMultiplier, 10000);
    const publicHolidayMultiplierBps = parseDecimalToScaled(
      settingsForm.publicHolidayMultiplier,
      10000,
    );
    if (
      superRateBps === null ||
      superRateBps < 0 ||
      superRateBps > 10000 ||
      overtimeThresholdMinutes === null ||
      overtimeThresholdMinutes < 1 ||
      overtimeThresholdMinutes > 1440 ||
      overtimeMultiplierBps === null ||
      overtimeMultiplierBps < 10000 ||
      overtimeMultiplierBps > 40000 ||
      weekdayMultiplierBps === null ||
      weekdayMultiplierBps < 10000 ||
      weekdayMultiplierBps > 50000 ||
      saturdayMultiplierBps === null ||
      saturdayMultiplierBps < 10000 ||
      saturdayMultiplierBps > 50000 ||
      sundayMultiplierBps === null ||
      sundayMultiplierBps < 10000 ||
      sundayMultiplierBps > 50000 ||
      publicHolidayMultiplierBps === null ||
      publicHolidayMultiplierBps < 10000 ||
      publicHolidayMultiplierBps > 50000
    ) {
      setSettingsError(
        "Enter valid payroll settings: super 0–100%, threshold 0.02–24 hours, overtime 1–4x and day multipliers 1–5x (up to 2 decimals).",
      );
      return;
    }
    setSettingsBusy(true);
    try {
      const response = await fetch("/api/payroll/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          superRateBps,
          overtimeThresholdMinutes,
          overtimeMultiplierBps,
          weekdayMultiplierBps,
          saturdayMultiplierBps,
          sundayMultiplierBps,
          publicHolidayMultiplierBps,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        settings?: PayrollSettingsRecord;
        error?: string;
      };
      if (!response.ok || !data.settings) {
        setSettingsError(data.error ?? "Could not save payroll settings.");
        return;
      }
      setSettingsForm(settingsToForm(data.settings));
      setSettingsSaved(true);
    } catch {
      setSettingsError("Network error: could not save payroll settings right now.");
    } finally {
      setSettingsBusy(false);
    }
  }

  async function saveHoliday(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!holidayDialog) return;
    setHolidayDialogError(null);
    const date = holidayDialog.date.trim();
    const name = holidayDialog.name.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setHolidayDialogError("Enter a valid date.");
      return;
    }
    if (name.length === 0) {
      setHolidayDialogError("Name is required.");
      return;
    }
    if (name.length > 120) {
      setHolidayDialogError("Name must be 120 characters or fewer.");
      return;
    }
    setHolidayBusy(true);
    try {
      const isEdit = holidayDialog.mode === "edit" && holidayDialog.id !== undefined;
      const response = await fetch(
        isEdit ? `/api/payroll/holidays/${holidayDialog.id}` : "/api/payroll/holidays",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date, name }),
        },
      );
      const data = (await response.json().catch(() => ({}))) as {
        holiday?: HolidayRecord;
        error?: string;
      };
      if (!response.ok || !data.holiday) {
        setHolidayDialogError(data.error ?? "Could not save public holiday.");
        return;
      }
      const saved = data.holiday;
      setHolidays((current) => {
        const next = isEdit
          ? current.map((item) => (item.id === saved.id ? saved : item))
          : [...current, saved];
        return sortHolidays(next);
      });
      setHolidayDialog(null);
    } catch {
      setHolidayDialogError("Network error: could not save public holiday right now.");
    } finally {
      setHolidayBusy(false);
    }
  }

  async function removeHoliday(holiday: HolidayRecord) {
    setHolidayError(null);
    try {
      const response = await fetch(`/api/payroll/holidays/${holiday.id}`, { method: "DELETE" });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setHolidayError(data.error ?? "Could not remove public holiday.");
        return;
      }
      setHolidays((current) => current.filter((item) => item.id !== holiday.id));
    } catch {
      setHolidayError("Network error: could not remove public holiday right now.");
    }
  }

  async function refreshPayRuns() {
    try {
      const response = await fetch("/api/payroll/pay-runs");
      const data = (await response.json().catch(() => ({}))) as {
        payRuns?: PayRunSummary[];
      };
      if (response.ok && Array.isArray(data.payRuns)) {
        setPayRuns(data.payRuns);
      }
    } catch {
      // History refresh is best-effort; existing rows remain usable.
    }
  }

  async function loadPayRunDetail(runId: number) {
    setPayRunError(null);
    try {
      const response = await fetch(`/api/payroll/pay-runs/${runId}`);
      const data = (await response.json().catch(() => ({}))) as {
        payRun?: PayRunDetail;
        error?: string;
      };
      if (!response.ok || !data.payRun) {
        setPayRunError(data.error ?? "Could not load pay run.");
        return;
      }
      setPayRunDetail(data.payRun);
    } catch {
      setPayRunError("Network error: could not load pay run right now.");
    }
  }

  async function viewPayRun(runId: number) {
    await loadPayRunDetail(runId);
  }

  async function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPayRunError(null);
    setDetailBusy(true);
    try {
      const response = await fetch("/api/payroll/pay-runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ periodStart, periodEnd }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        payRun?: PayRunDetail;
        error?: string;
      };
      if (!response.ok || !data.payRun) {
        setPayRunError(data.error ?? "Could not create draft pay run.");
        return;
      }
      setPayRunDetail(data.payRun);
      await refreshPayRuns();
    } catch {
      setPayRunError("Network error: could not create draft pay run right now.");
    } finally {
      setDetailBusy(false);
    }
  }

  async function recalculateDetail() {
    if (!payRunDetail) return;
    setPayRunError(null);
    setDetailBusy(true);
    try {
      const response = await fetch(`/api/payroll/pay-runs/${payRunDetail.id}/recalculate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = (await response.json().catch(() => ({}))) as {
        payRun?: PayRunDetail;
        error?: string;
      };
      if (!response.ok || !data.payRun) {
        setPayRunError(data.error ?? "Could not recalculate pay run.");
        return;
      }
      setPayRunDetail(data.payRun);
    } catch {
      setPayRunError("Network error: could not recalculate pay run right now.");
    } finally {
      setDetailBusy(false);
    }
  }

  async function deleteDraft(runId: number) {
    setPayRunError(null);
    setDetailBusy(true);
    try {
      const response = await fetch(`/api/payroll/pay-runs/${runId}`, { method: "DELETE" });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setPayRunError(data.error ?? "Could not delete draft pay run.");
        return;
      }
      setPayRunDetail((current) => (current && current.id === runId ? null : current));
      await refreshPayRuns();
    } catch {
      setPayRunError("Network error: could not delete draft pay run right now.");
    } finally {
      setDetailBusy(false);
    }
  }

  async function finaliseDetail() {
    if (!payRunDetail) return;
    setPayRunError(null);
    setDetailBusy(true);
    try {
      const response = await fetch(`/api/payroll/pay-runs/${payRunDetail.id}/finalise`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = (await response.json().catch(() => ({}))) as {
        payRun?: PayRunDetail;
        error?: string;
      };
      if (!response.ok || !data.payRun) {
        setPayRunError(data.error ?? "Could not finalise pay run.");
        return;
      }
      setPayRunDetail(data.payRun);
      await refreshPayRuns();
    } catch {
      setPayRunError("Network error: could not finalise pay run right now.");
    } finally {
      setDetailBusy(false);
    }
  }

  function openAddAdjustment() {
    if (!payRunDetail) return;
    setAdjustmentDialogError(null);
    setAdjustmentDialog({
      mode: "add",
      employeeId: payRunDetail.employees[0]?.employeeId ?? "",
      type: "allowance",
      label: "",
      amount: "",
    });
  }

  function openEditAdjustment(adjustment: EmployeeAdjustmentPreview) {
    setAdjustmentDialogError(null);
    setAdjustmentDialog({
      mode: "edit",
      adjustment,
      employeeId: adjustment.employeeId,
      type: adjustment.type,
      label: adjustment.label,
      amount: formatAmountInput(adjustment.amountCents),
    });
  }

  async function saveAdjustment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!adjustmentDialog || !payRunDetail) return;
    setAdjustmentDialogError(null);
    const label = adjustmentDialog.label.trim();
    if (label.length === 0) {
      setAdjustmentDialogError("Label is required.");
      return;
    }
    if (label.length > 120) {
      setAdjustmentDialogError("Label must be 120 characters or fewer.");
      return;
    }
    const amountCents = parseDecimalToScaled(adjustmentDialog.amount, 100);
    if (amountCents === null || amountCents < 1) {
      setAdjustmentDialogError("Enter a positive amount in AUD (up to 2 decimals).");
      return;
    }
    const employeeId =
      adjustmentDialog.mode === "edit"
        ? adjustmentDialog.adjustment?.employeeId
        : adjustmentDialog.employeeId;
    if (employeeId === undefined || employeeId === "") {
      setAdjustmentDialogError("Select an employee.");
      return;
    }
    setDetailBusy(true);
    try {
      const isEdit = adjustmentDialog.mode === "edit" && adjustmentDialog.adjustment;
      const url = isEdit
        ? `/api/payroll/pay-runs/${payRunDetail.id}/adjustments/${adjustmentDialog.adjustment!.id}`
        : `/api/payroll/pay-runs/${payRunDetail.id}/adjustments`;
      const payload = isEdit
        ? { type: adjustmentDialog.type, label, amountCents }
        : { employeeId: Number(employeeId), type: adjustmentDialog.type, label, amountCents };
      const response = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setAdjustmentDialogError(data.error ?? "Could not save adjustment.");
        return;
      }
      setAdjustmentDialog(null);
      await loadPayRunDetail(payRunDetail.id);
    } catch {
      setAdjustmentDialogError("Network error: could not save adjustment right now.");
    } finally {
      setDetailBusy(false);
    }
  }

  async function removeAdjustment(adjustment: EmployeeAdjustmentPreview) {
    if (!payRunDetail) return;
    setPayRunError(null);
    setDetailBusy(true);
    try {
      const response = await fetch(
        `/api/payroll/pay-runs/${payRunDetail.id}/adjustments/${adjustment.id}`,
        { method: "DELETE" },
      );
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setPayRunError(data.error ?? "Could not remove adjustment.");
        return;
      }
      await loadPayRunDetail(payRunDetail.id);
    } catch {
      setPayRunError("Network error: could not remove adjustment right now.");
    } finally {
      setDetailBusy(false);
    }
  }

  const detail = payRunDetail;
  const isFinalisedDetail = detail?.status === "finalised";
  const holidayDialogTitle =
    holidayDialog?.mode === "edit" ? "Edit public holiday" : "Add public holiday";
  const adjustmentDialogTitle =
    adjustmentDialog?.mode === "edit" ? "Edit adjustment" : "Add adjustment";

  return (
    <div
      className={`hl-stack hl-payroll${isMobile ? " hl-dep-payroll" : ""}`}
      data-testid="payroll-manager"
    >
      <section className="hl-card" data-testid="payroll-settings" aria-labelledby="payroll-settings-title">
        <h2 id="payroll-settings-title" className="hl-card-title">
          Payroll settings
        </h2>
        <p className="hl-meta hl-muted">
          Applied to draft previews and future finalised pay runs. Finalised payslips keep their frozen
          snapshot.
        </p>
        <form className="hl-stack" onSubmit={saveSettings} noValidate>
          <div className="hl-payroll-settings-grid">
            <div className="hl-field">
              <label className="hl-label" htmlFor="payroll-super-rate">
                Superannuation rate (%)
              </label>
              <input
                id="payroll-super-rate"
                className="hl-input"
                type="text"
                inputMode="decimal"
                value={settingsForm.superRate}
                onChange={(event) => updateSettingsField("superRate", event.target.value)}
              />
            </div>
            <div className="hl-field">
              <label className="hl-label" htmlFor="payroll-overtime-threshold">
                Daily overtime threshold (hours)
              </label>
              <input
                id="payroll-overtime-threshold"
                className="hl-input"
                type="text"
                inputMode="decimal"
                value={settingsForm.overtimeThreshold}
                onChange={(event) => updateSettingsField("overtimeThreshold", event.target.value)}
              />
            </div>
            <div className="hl-field">
              <label className="hl-label" htmlFor="payroll-overtime-multiplier">
                Overtime multiplier
              </label>
              <input
                id="payroll-overtime-multiplier"
                className="hl-input"
                type="text"
                inputMode="decimal"
                value={settingsForm.overtimeMultiplier}
                onChange={(event) => updateSettingsField("overtimeMultiplier", event.target.value)}
              />
            </div>
            <div className="hl-field">
              <label className="hl-label" htmlFor="payroll-weekday-multiplier">
                Weekday multiplier
              </label>
              <input
                id="payroll-weekday-multiplier"
                className="hl-input"
                type="text"
                inputMode="decimal"
                value={settingsForm.weekdayMultiplier}
                onChange={(event) => updateSettingsField("weekdayMultiplier", event.target.value)}
              />
            </div>
            <div className="hl-field">
              <label className="hl-label" htmlFor="payroll-saturday-multiplier">
                Saturday multiplier
              </label>
              <input
                id="payroll-saturday-multiplier"
                className="hl-input"
                type="text"
                inputMode="decimal"
                value={settingsForm.saturdayMultiplier}
                onChange={(event) => updateSettingsField("saturdayMultiplier", event.target.value)}
              />
            </div>
            <div className="hl-field">
              <label className="hl-label" htmlFor="payroll-sunday-multiplier">
                Sunday multiplier
              </label>
              <input
                id="payroll-sunday-multiplier"
                className="hl-input"
                type="text"
                inputMode="decimal"
                value={settingsForm.sundayMultiplier}
                onChange={(event) => updateSettingsField("sundayMultiplier", event.target.value)}
              />
            </div>
            <div className="hl-field">
              <label className="hl-label" htmlFor="payroll-public-holiday-multiplier">
                Public holiday multiplier
              </label>
              <input
                id="payroll-public-holiday-multiplier"
                className="hl-input"
                type="text"
                inputMode="decimal"
                value={settingsForm.publicHolidayMultiplier}
                onChange={(event) =>
                  updateSettingsField("publicHolidayMultiplier", event.target.value)
                }
              />
            </div>
          </div>
          {settingsError ? (
            <p className="hl-alert" role="alert" data-testid="payroll-settings-error">
              {settingsError}
            </p>
          ) : null}
          {settingsSaved ? (
            <p className="hl-success" role="status">
              Payroll settings saved.
            </p>
          ) : null}
          <div className="hl-form-actions">
            <button type="submit" className="hl-btn hl-btn-primary" disabled={settingsBusy}>
              Save payroll settings
            </button>
          </div>
        </form>
      </section>

      <section className="hl-card" data-testid="payg-rules" aria-labelledby="payg-rules-title">
        <h2 id="payg-rules-title" className="hl-card-title">
          PAYG withholding rules ({taxRules.taxYear})
        </h2>
        <p className="hl-meta hl-muted">
          Resident tax brackets for {taxRules.taxYear}, plus {formatRate(taxRules.medicareLevyBps)}%
          {" "}Medicare levy. Applied to annualised taxable gross and de-annualised for the pay period.
        </p>
        <ul className="hl-payroll-brackets">
          {taxRules.brackets.map((bracket) => {
            const lower = formatWholeAud(bracket.lowerBoundCents);
            const upper =
              bracket.upperBoundCents === null ? "above" : formatWholeAud(bracket.upperBoundCents);
            return (
              <li key={`${bracket.lowerBoundCents}-${bracket.rateBps}`}>
                <span>
                  {lower} – {upper}
                </span>
                <strong>{formatRate(bracket.rateBps)}%</strong>
              </li>
            );
          })}
        </ul>
        <p className="hl-alert hl-payroll-disclaimer" data-testid="payg-disclaimer">
          {taxRules.disclaimer}
        </p>
      </section>

      <section
        className="hl-card"
        data-testid="public-holidays"
        aria-labelledby="public-holidays-title"
      >
        <div className="hl-row hl-row-between">
          <h2 id="public-holidays-title" className="hl-card-title">
            Public holidays
          </h2>
          <button
            type="button"
            className="hl-btn hl-btn-secondary"
            onClick={() => {
              setHolidayError(null);
              setHolidayDialogError(null);
              setHolidayDialog({ mode: "add", date: "", name: "" });
            }}
          >
            Add public holiday
          </button>
        </div>
        <p className="hl-meta hl-muted">
          Seeded NSW public holidays. Changes affect draft previews and future pay runs only.
        </p>
        {holidayError ? (
          <p className="hl-alert" role="alert" data-testid="payroll-holiday-error">
            {holidayError}
          </p>
        ) : null}
        {holidays.length === 0 ? (
          <p className="hl-empty-note">No public holidays configured.</p>
        ) : (
          <ul className="hl-payroll-holiday-list">
            {holidays.map((holiday) => (
              <li
                key={holiday.id}
                className="hl-payroll-holiday-row dep-card hl-dep-payroll-row"
                data-testid="holiday-row"
                data-holiday-id={holiday.id}
                data-holiday-date={holiday.date}
              >
                <span className="hl-payroll-holiday-date">{holiday.date}</span>
                <span className="hl-payroll-holiday-name">{holiday.name}</span>
                <span className="hl-payroll-holiday-actions">
                  <button
                    type="button"
                    className="hl-btn hl-btn-secondary hl-btn-small"
                    onClick={() => {
                      setHolidayError(null);
                      setHolidayDialogError(null);
                      setHolidayDialog({
                        mode: "edit",
                        id: holiday.id,
                        date: holiday.date,
                        name: holiday.name,
                      });
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="hl-btn hl-btn-danger hl-btn-small"
                    onClick={() => void removeHoliday(holiday)}
                  >
                    Remove
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        className="hl-card"
        data-testid="pay-run-builder"
        aria-labelledby="pay-run-builder-title"
      >
        <h2 id="pay-run-builder-title" className="hl-card-title">
          Pay-run builder
        </h2>
        <p className="hl-meta hl-muted">
          Create a draft for a Monday–Sunday pay period. Only approved timesheets not already included
          in a finalised run are previewed.
        </p>
        <form className="hl-stack" onSubmit={createDraft} noValidate>
          <div className="hl-form-grid">
            <div className="hl-field">
              <label className="hl-label" htmlFor="pay-run-period-start">
                Period start
              </label>
              <input
                id="pay-run-period-start"
                className="hl-input"
                type="date"
                value={periodStart}
                onChange={(event) => setPeriodStart(event.target.value)}
              />
            </div>
            <div className="hl-field">
              <label className="hl-label" htmlFor="pay-run-period-end">
                Period end
              </label>
              <input
                id="pay-run-period-end"
                className="hl-input"
                type="date"
                value={periodEnd}
                onChange={(event) => setPeriodEnd(event.target.value)}
              />
            </div>
          </div>
          {payRunError ? (
            <p className="hl-alert" role="alert" data-testid="pay-run-error">
              {payRunError}
            </p>
          ) : null}
          <div className="hl-form-actions">
            <button type="submit" className="hl-btn hl-btn-primary" disabled={detailBusy}>
              Create draft
            </button>
          </div>
        </form>
      </section>

      <section className="hl-card" aria-labelledby="pay-run-history-title">
        <h2 id="pay-run-history-title" className="hl-card-title">
          Pay-run history
        </h2>
        <div data-testid="pay-run-history" className="hl-stack">
          {payRuns.length === 0 ? (
            <p className="hl-empty-note" data-testid="pay-run-empty">
              No pay runs yet. Create a draft to preview approved timesheets.
            </p>
          ) : (
            <ul className="hl-payroll-run-list">
              {payRuns.map((run) => (
                <li
                  key={run.id}
                  className="hl-payroll-run-row dep-card hl-dep-payroll-row"
                  data-testid="pay-run-row"
                  data-pay-run-id={run.id}
                  data-status={run.status}
                >
                  <div className="hl-payroll-run-main">
                    <strong>
                      {run.periodStart} – {run.periodEnd}
                    </strong>
                    <span className="hl-meta hl-muted">
                      {run.status === "finalised" ? "Finalised" : "Draft"}
                      {run.status === "finalised" && run.runNumber !== null
                        ? ` · Run #${run.runNumber}`
                        : ""}{" "}
                      · Gross {formatMoney(run.totals.grossCents)} · Net{" "}
                      {formatMoney(run.totals.netCents)}
                    </span>
                  </div>
                  {isMobile ? (
                    <span
                      data-testid="pay-run-status-pill"
                      className={`dep-status-pill ${
                        run.status === "finalised" ? "dep-status-approved" : "dep-status-requested"
                      }`}
                    >
                      {run.status === "finalised" ? "Finalised" : "Draft"}
                    </span>
                  ) : null}
                  <div className="hl-payroll-run-actions">
                    <button
                      type="button"
                      className="hl-btn hl-btn-secondary hl-btn-small"
                      onClick={() => void viewPayRun(run.id)}
                    >
                      View
                    </button>
                    {run.status === "draft" ? (
                      <button
                        type="button"
                        className="hl-btn hl-btn-danger hl-btn-small"
                        onClick={() => void deleteDraft(run.id)}
                      >
                        Delete draft
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {detail ? (
        <section
          className="hl-card hl-payroll-detail"
          data-testid="pay-run-detail"
          data-pay-run-id={detail.id}
          data-status={detail.status}
          aria-labelledby="pay-run-detail-title"
        >
          <div className="hl-row hl-row-between">
            <div className="hl-stack hl-stack-tight">
              <h2 id="pay-run-detail-title" className="hl-card-title">
                Pay run {detail.periodStart} – {detail.periodEnd}
              </h2>
              <p className="hl-meta hl-muted">
                {detail.periodDays} days · {isFinalisedDetail ? "Finalised" : "Draft"} ·{" "}
                {detail.employees.length} employee{detail.employees.length === 1 ? "" : "s"}
              </p>
            </div>
            <div className="hl-row">
              {isMobile ? (
                <span
                  data-testid="pay-run-status-pill"
                  className={`dep-status-pill ${
                    isFinalisedDetail ? "dep-status-approved" : "dep-status-requested"
                  }`}
                >
                  {isFinalisedDetail ? "Finalised" : "Draft"}
                </span>
              ) : null}
              {isFinalisedDetail && detail.runNumber !== null ? (
                <span className="hl-pill hl-pill-approved" data-testid="pay-run-run-number">
                  Run #{detail.runNumber}
                </span>
              ) : null}
              {isFinalisedDetail ? (
                <a
                  className="hl-btn hl-btn-secondary hl-payroll-link"
                  data-testid="export-csv"
                  href={`/api/payroll/pay-runs/${detail.id}/export.csv`}
                >
                  Export CSV
                </a>
              ) : null}
            </div>
          </div>

          <div className="hl-payroll-totals" aria-label="Pay run totals">
            {TOTAL_FIELDS.map((field) => {
              const cents = Number(
                (detail.totals as unknown as Record<string, number>)[
                  `${field.key === "ordinaryPay" ? "ordinaryPayCents" : field.key === "overtimePay" ? "overtimePayCents" : `${field.key}Cents`}`
                ] ?? 0,
              );
              return (
                <div
                  key={field.key}
                  className="hl-payroll-total"
                  data-testid="pay-run-total"
                  data-total={field.key}
                  data-cents={String(cents)}
                >
                  <span className="hl-payroll-total-label">{field.label}</span>
                  <strong>{formatMoney(cents)}</strong>
                </div>
              );
            })}
          </div>

          {detail.employees.length === 0 ? (
            <p className="hl-empty-note" data-testid="pay-run-empty-preview">
              No approved timesheet entries in this period. Add approved timesheets or delete this draft.
            </p>
          ) : (
            <div className="hl-payroll-employees">
              {detail.employees.map((employee) => (
                <article
                  key={employee.employeeId}
                  className="hl-payroll-employee dep-card hl-dep-payroll-employee"
                  data-testid="pay-run-employee"
                  data-employee-id={employee.employeeId}
                >
                  <div className="hl-row hl-row-between">
                    <div className="hl-stack hl-stack-tight">
                      <h3 className="hl-payroll-employee-name">{employee.employeeName}</h3>
                      <span className="hl-meta hl-muted">{employee.email}</span>
                    </div>
                    <div className="hl-payroll-hours">
                      <span
                        data-testid="employee-hours"
                        data-hours-kind="ordinary"
                        className="hl-pill hl-pill-neutral"
                      >
                        Ordinary {formatHours(employee.ordinaryMinutes)} h
                      </span>
                      <span
                        data-testid="employee-hours"
                        data-hours-kind="overtime"
                        className="hl-pill hl-pill-neutral"
                      >
                        Overtime {formatHours(employee.overtimeMinutes)} h
                      </span>
                      <span className="hl-meta hl-muted">
                        Rate {formatMoney(employee.hourlyRateCents)}/h
                      </span>
                    </div>
                  </div>

                  {employee.days.length > 0 ? (
                    <ul className="hl-payroll-lines">
                      {employee.days.map((day) => (
                        <li
                          key={`${day.workDate}-${day.dayType}`}
                          className="hl-payroll-line"
                          data-testid="pay-line"
                          data-work-date={day.workDate}
                          data-day-type={day.dayType}
                        >
                          <span>
                            <strong>{day.workDate}</strong> · {formatDayType(day.dayType)}
                          </span>
                          <span className="hl-meta hl-muted">
                            {formatHours(day.minutes)} h · Ordinary {formatHours(day.ordinaryMinutes)} h{" "}
                            {formatMoney(day.ordinaryPayCents)} · Overtime{" "}
                            {formatHours(day.overtimeMinutes)} h {formatMoney(day.overtimePayCents)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="hl-meta hl-muted">No approved timesheet entries for this employee.</p>
                  )}

                  {employee.adjustments.length > 0 ? (
                    <ul className="hl-payroll-lines">
                      {employee.adjustments.map((adjustment) => (
                        <li
                          key={adjustment.id}
                          className="hl-payroll-line hl-payroll-adjustment dep-card hl-dep-payroll-row"
                          data-testid="adjustment-row"
                          data-adjustment-id={adjustment.id}
                          data-type={adjustment.type}
                        >
                          <span>
                            <strong>{adjustment.label}</strong> ·{" "}
                            {adjustment.type === "allowance" ? "Allowance" : "Deduction"} ·{" "}
                            {formatMoney(adjustment.amountCents)}
                          </span>
                          {!isFinalisedDetail ? (
                            <span className="hl-row">
                              <button
                                type="button"
                                className="hl-btn hl-btn-secondary hl-btn-small"
                                onClick={() => openEditAdjustment(adjustment)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="hl-btn hl-btn-danger hl-btn-small"
                                onClick={() => void removeAdjustment(adjustment)}
                              >
                                Remove
                              </button>
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="hl-payroll-employee-totals">
                    {EMPLOYEE_TOTAL_FIELDS.map((field) => {
                      const cents = field.pick(employee);
                      return (
                        <div
                          key={field.key}
                          className="hl-payroll-total dep-card hl-dep-payroll-total"
                          data-testid="employee-total"
                          data-total={field.key}
                          data-cents={String(cents)}
                        >
                          <span className="hl-payroll-total-label">{field.label}</span>
                          <strong>{formatMoney(cents)}</strong>
                        </div>
                      );
                    })}
                  </div>

                  {isFinalisedDetail && employee.payslipId !== null ? (
                    <div className="hl-form-actions">
                      <Link
                        href={`/payroll/payslips/${employee.payslipId}`}
                        className="hl-btn hl-btn-primary hl-payroll-link"
                        data-testid="view-payslip-link"
                      >
                        View payslip
                      </Link>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          )}

          {!isFinalisedDetail ? (
            <div className="hl-form-actions hl-payroll-detail-actions">
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                onClick={openAddAdjustment}
              >
                Add adjustment
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                onClick={() => void recalculateDetail()}
                disabled={detailBusy}
              >
                Recalculate
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-danger"
                onClick={() => void deleteDraft(detail.id)}
                disabled={detailBusy}
              >
                Delete draft
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-primary"
                onClick={() => void finaliseDetail()}
                disabled={detailBusy}
              >
                Finalise pay run
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      {holidayDialog ? (
        <Modal
          title={holidayDialogTitle}
          onClose={() => {
            setHolidayDialog(null);
            setHolidayDialogError(null);
          }}
        >
          <form className="hl-stack" onSubmit={saveHoliday} noValidate>
            <div className="hl-field">
              <label className="hl-label" htmlFor="holiday-date">
                Date
              </label>
              <input
                id="holiday-date"
                className="hl-input"
                type="date"
                value={holidayDialog.date}
                onChange={(event) =>
                  setHolidayDialog((current) =>
                    current ? { ...current, date: event.target.value } : current,
                  )
                }
              />
            </div>
            <div className="hl-field">
              <label className="hl-label" htmlFor="holiday-name">
                Name
              </label>
              <input
                id="holiday-name"
                className="hl-input"
                type="text"
                value={holidayDialog.name}
                onChange={(event) =>
                  setHolidayDialog((current) =>
                    current ? { ...current, name: event.target.value } : current,
                  )
                }
              />
            </div>
            {holidayDialogError ? (
              <p className="hl-alert" role="alert">
                {holidayDialogError}
              </p>
            ) : null}
            <div className="hl-form-actions">
              <button type="submit" className="hl-btn hl-btn-primary" disabled={holidayBusy}>
                Save holiday
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                onClick={() => {
                  setHolidayDialog(null);
                  setHolidayDialogError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {adjustmentDialog && detail ? (
        <Modal
          title={adjustmentDialogTitle}
          onClose={() => {
            setAdjustmentDialog(null);
            setAdjustmentDialogError(null);
          }}
        >
          <form className="hl-stack" onSubmit={saveAdjustment} noValidate>
            <div className="hl-field">
              <label className="hl-label" htmlFor="adjustment-employee">
                Employee
              </label>
              <select
                id="adjustment-employee"
                className="hl-input"
                value={adjustmentDialog.employeeId === "" ? "" : String(adjustmentDialog.employeeId)}
                disabled={adjustmentDialog.mode === "edit"}
                onChange={(event) =>
                  setAdjustmentDialog((current) =>
                    current
                      ? {
                          ...current,
                          employeeId:
                            event.target.value === "" ? "" : Number(event.target.value),
                        }
                      : current,
                  )
                }
              >
                {adjustmentDialog.mode === "add" && adjustmentDialog.employeeId === "" ? (
                  <option value="">Select employee</option>
                ) : null}
                {detail.employees.map((employee) => (
                  <option key={employee.employeeId} value={String(employee.employeeId)}>
                    {employee.employeeName}
                  </option>
                ))}
              </select>
            </div>
            <div className="hl-field">
              <label className="hl-label" htmlFor="adjustment-type">
                Type
              </label>
              <select
                id="adjustment-type"
                className="hl-input"
                value={adjustmentDialog.type}
                onChange={(event) =>
                  setAdjustmentDialog((current) =>
                    current
                      ? {
                          ...current,
                          type: event.target.value === "deduction" ? "deduction" : "allowance",
                        }
                      : current,
                  )
                }
              >
                <option value="allowance">Allowance</option>
                <option value="deduction">Deduction</option>
              </select>
            </div>
            <div className="hl-field">
              <label className="hl-label" htmlFor="adjustment-label">
                Label
              </label>
              <input
                id="adjustment-label"
                className="hl-input"
                type="text"
                value={adjustmentDialog.label}
                onChange={(event) =>
                  setAdjustmentDialog((current) =>
                    current ? { ...current, label: event.target.value } : current,
                  )
                }
              />
            </div>
            <div className="hl-field">
              <label className="hl-label" htmlFor="adjustment-amount">
                Amount (AUD)
              </label>
              <input
                id="adjustment-amount"
                className="hl-input"
                type="text"
                inputMode="decimal"
                value={adjustmentDialog.amount}
                onChange={(event) =>
                  setAdjustmentDialog((current) =>
                    current ? { ...current, amount: event.target.value } : current,
                  )
                }
              />
            </div>
            {adjustmentDialogError ? (
              <p className="hl-alert" role="alert">
                {adjustmentDialogError}
              </p>
            ) : null}
            <div className="hl-form-actions">
              <button type="submit" className="hl-btn hl-btn-primary">
                Save adjustment
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                onClick={() => {
                  setAdjustmentDialog(null);
                  setAdjustmentDialogError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
