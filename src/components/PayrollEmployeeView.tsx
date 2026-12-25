import Link from "next/link";
import type { PayslipSummaryRecord } from "@/lib/payroll-store";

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

export function PayrollEmployeeView({ payslips }: { payslips: PayslipSummaryRecord[] }) {
  return (
    <div className="hl-stack hl-payroll" data-testid="payroll-employee">
      <section className="hl-card" aria-labelledby="employee-payslips-title">
        <div className="hl-stack hl-stack-tight">
          <h2 id="employee-payslips-title" className="hl-card-title">
            Your payslips
          </h2>
          <p className="hl-meta hl-muted">
            Only your own issued payslips are shown. PAYG withholding and superannuation are estimates
            only — not ATO-certified.
          </p>
        </div>
        <div className="hl-stack" data-testid="payslip-list">
          {payslips.length === 0 ? (
            <p className="hl-empty-note" data-testid="payslip-empty">
              No payslips issued yet. Your payslips appear here after a pay run is finalised.
            </p>
          ) : (
            <ul className="hl-payroll-run-list">
              {payslips.map((payslip) => (
                <li
                  key={payslip.id}
                  className="hl-payroll-run-row"
                  data-testid="payslip-row"
                  data-payslip-id={payslip.id}
                >
                  <div className="hl-payroll-run-main">
                    <strong>
                      {payslip.payPeriodStart} – {payslip.payPeriodEnd}
                    </strong>
                    <span className="hl-meta hl-muted">
                      {payslip.employeeName} · Run #{payslip.runNumber} · Ordinary{" "}
                      {formatHours(payslip.ordinaryMinutes)} h · Overtime{" "}
                      {formatHours(payslip.overtimeMinutes)} h
                    </span>
                    <span className="hl-meta">
                      Gross {formatMoney(payslip.grossCents)} · Super (estimate){" "}
                      {formatMoney(payslip.superCents)} · PAYG (estimate){" "}
                      {formatMoney(payslip.paygCents)} · Net {formatMoney(payslip.netCents)}
                    </span>
                  </div>
                  <div className="hl-payroll-run-actions">
                    <Link
                      href={`/payroll/payslips/${payslip.id}`}
                      className="hl-btn hl-btn-secondary hl-payroll-link"
                    >
                      View payslip
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
