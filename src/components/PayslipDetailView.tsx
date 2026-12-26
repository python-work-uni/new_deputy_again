import Link from "next/link";
import type { PayslipDetailRecord } from "@/lib/payroll-store";

export const PAYSLIP_PAYG_DISCLAIMER =
  "PAYG withholding estimate only — not ATO-certified.";

function formatMoney(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(cents));
  const whole = Math.floor(abs / 100);
  const fraction = abs % 100;
  return `${sign}$${whole}.${String(fraction).padStart(2, "0")}`;
}

function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(2);
}

function formatDayType(dayType: string | null): string {
  if (!dayType) return "";
  return dayType.replace(/_/g, " ");
}

const AMOUNT_FIELDS: Array<{
  key: string;
  label: string;
  pick: (payslip: PayslipDetailRecord) => number;
}> = [
  { key: "ordinaryPay", label: "Ordinary pay", pick: (p) => p.ordinaryPayCents },
  { key: "overtimePay", label: "Overtime pay", pick: (p) => p.overtimePayCents },
  { key: "allowances", label: "Allowances", pick: (p) => p.allowancesCents },
  { key: "deductions", label: "Deductions", pick: (p) => p.deductionsCents },
  { key: "gross", label: "Gross pay", pick: (p) => p.grossCents },
  { key: "super", label: "Superannuation (estimate)", pick: (p) => p.superCents },
  { key: "payg", label: "PAYG withholding (estimate)", pick: (p) => p.paygCents },
  { key: "net", label: "Net pay", pick: (p) => p.netCents },
];

export function PayslipDetailView({
  payslip,
  backHref = "/payroll",
}: {
  payslip: PayslipDetailRecord;
  backHref?: string;
}) {
  const nonAdjustmentLines = payslip.lines.filter(
    (line) => line.lineType !== "allowance" && line.lineType !== "deduction",
  );
  return (
    <section
      className="hl-card hl-payslip hl-dep-payslip"
      data-testid="payslip-detail"
      data-payslip-id={payslip.id}
      aria-labelledby="payslip-detail-title"
    >
      <div className="hl-row hl-row-between hl-no-print">
        <div className="hl-stack hl-stack-tight">
          <span className="hl-page-kicker">Payslip</span>
          <h2 id="payslip-detail-title" className="hl-card-title">
            {payslip.employeeName}
          </h2>
        </div>
        <Link href={backHref} className="hl-btn hl-btn-secondary hl-payroll-link">
          Back to payroll
        </Link>
      </div>

      <div className="hl-payslip-meta">
        <div className="hl-payroll-total">
          <span className="hl-payroll-total-label">Pay period</span>
          <strong data-testid="payslip-period">
            {payslip.payPeriodStart} – {payslip.payPeriodEnd}
          </strong>
        </div>
        <div className="hl-payroll-total">
          <span className="hl-payroll-total-label">Run number</span>
          <strong data-testid="payslip-run-number">Run #{payslip.runNumber}</strong>
        </div>
        <div className="hl-payroll-total">
          <span className="hl-payroll-total-label">Employee</span>
          <strong data-testid="payslip-employee">{payslip.employeeName}</strong>
        </div>
        <div className="hl-payroll-total">
          <span className="hl-payroll-total-label">Hourly rate</span>
          <strong data-testid="payslip-rate">{formatMoney(payslip.hourlyRateCents)}/hour</strong>
        </div>
      </div>

      <div className="hl-payroll-hours">
        <span
          className="hl-pill hl-pill-neutral dep-status-pill"
          data-testid="payslip-hours"
          data-hours-kind="ordinary"
        >
          Ordinary {formatHours(payslip.ordinaryMinutes)} h
        </span>
        <span
          className="hl-pill hl-pill-neutral dep-status-pill"
          data-testid="payslip-hours"
          data-hours-kind="overtime"
        >
          Overtime {formatHours(payslip.overtimeMinutes)} h
        </span>
        <span className="hl-meta hl-muted">{payslip.periodDays} day pay period</span>
      </div>

      <div className="hl-payroll-totals hl-payslip-amounts" aria-label="Payslip totals">
        {AMOUNT_FIELDS.map((field) => {
          const cents = field.pick(payslip);
          return (
            <div
              key={field.key}
              className="hl-payroll-total"
              data-testid="payslip-amount"
              data-field={field.key}
              data-cents={String(cents)}
            >
              <span className="hl-payroll-total-label">{field.label}</span>
              <strong>{formatMoney(cents)}</strong>
            </div>
          );
        })}
      </div>

      <div className="hl-stack hl-stack-tight">
        <h3 className="hl-payroll-employee-name">Pay lines</h3>
        <ul className="hl-payroll-lines">
          {nonAdjustmentLines.map((line) => (
            <li
              key={line.id}
              className="hl-payroll-line"
              data-testid="payslip-line"
              data-line-type={line.lineType}
              data-day-type={line.dayType ?? ""}
            >
              <span>
                <strong>{line.description}</strong>
                {line.minutes !== null ? (
                  <span className="hl-meta hl-muted">
                    {" "}
                    · {formatHours(line.minutes)} h
                    {line.hourlyRateCents !== null
                      ? ` @ ${formatMoney(line.hourlyRateCents)}/h`
                      : ""}
                  </span>
                ) : null}
              </span>
              <span>{formatMoney(line.amountCents)}</span>
            </li>
          ))}
        </ul>
      </div>

      {payslip.adjustments.length > 0 ? (
        <div className="hl-stack hl-stack-tight">
          <h3 className="hl-payroll-employee-name">Allowances and deductions</h3>
          <ul className="hl-payroll-lines">
            {payslip.adjustments.map((adjustment, index) => (
              <li
                key={`${adjustment.type}-${adjustment.label}-${index}`}
                className="hl-payroll-line"
                data-testid="payslip-adjustment"
                data-type={adjustment.type}
              >
                <span>
                  <strong>{adjustment.label}</strong> ·{" "}
                  {adjustment.type === "allowance" ? "Allowance" : "Deduction"}
                </span>
                <span>{formatMoney(adjustment.amountCents)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {payslip.days.length > 0 ? (
        <div className="hl-stack hl-stack-tight">
          <h3 className="hl-payroll-employee-name">Daily breakdown</h3>
          <ul className="hl-payroll-lines">
            {payslip.days.map((day) => (
              <li key={`${day.workDate}-${day.dayType}`} className="hl-payroll-line">
                <span>
                  <strong>{day.workDate}</strong> · {formatDayType(day.dayType)}
                </span>
                <span className="hl-meta hl-muted">
                  Ordinary {formatHours(day.ordinaryMinutes)} h{" "}
                  {formatMoney(day.ordinaryPayCents)} · Overtime{" "}
                  {formatHours(day.overtimeMinutes)} h {formatMoney(day.overtimePayCents)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="hl-alert hl-payroll-disclaimer" data-testid="payslip-payg-disclaimer">
        {PAYSLIP_PAYG_DISCLAIMER} Superannuation and penalty rates follow the configured payroll
        rules and are estimates only — not ATO-certified.
      </p>
    </section>
  );
}
