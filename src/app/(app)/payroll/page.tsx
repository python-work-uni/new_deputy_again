import { requirePageUser } from "@/lib/auth";

export const metadata = { title: "Payroll" };

export default async function PayrollPage() {
  const user = await requirePageUser();
  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Australia payroll-ready</span>
          <h1>Payroll</h1>
          <p className="hl-subtitle">
            {user.role === "manager" ? "Draft pay runs, adjust and finalise." : "Your payslips and pay history."}
          </p>
        </div>
      </div>
      <section className="hl-card" aria-labelledby="payroll-placeholder-title">
        <h2 id="payroll-placeholder-title" className="hl-card-title">
          {user.role === "manager" ? "Pay runs" : "Payslips"}
        </h2>
        <p className="hl-meta hl-muted">
          {user.role === "manager"
            ? "Pay-run building, allowances and deductions, superannuation and CSV export arrive in Phase 4."
            : "Your issued payslips will appear here once a pay run is finalised."}
        </p>
        <p className="hl-empty-note">
          PAYG withholding is an estimate only — not ATO-certified. Superannuation and penalties follow the
          configured business rules.
        </p>
      </section>
    </div>
  );
}
