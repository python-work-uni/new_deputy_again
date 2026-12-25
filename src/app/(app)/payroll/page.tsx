import { requirePageUser } from "@/lib/auth";
import { getBusinessSettings } from "@/lib/store";
import {
  getPayrollSettingsRecord,
  getTaxRulesRecord,
  listPayRuns,
  listPublicHolidays,
  listPayslipRecords,
} from "@/lib/payroll-store";
import { PayrollManagerClient } from "@/components/PayrollManagerClient";
import { PayrollEmployeeView } from "@/components/PayrollEmployeeView";

export const metadata = { title: "Payroll" };

export default async function PayrollPage() {
  const user = await requirePageUser();
  const business = await getBusinessSettings();
  const timezone = business.timezone || "Australia/Sydney";

  if (user.role === "manager") {
    const settings = await getPayrollSettingsRecord();
    const taxRules = await getTaxRulesRecord();
    const holidays = await listPublicHolidays();
    const payRuns = await listPayRuns();
    return (
      <div className="hl-page">
        <div className="hl-page-head">
          <div className="hl-page-head-copy">
            <span className="hl-page-kicker">Australia payroll-ready</span>
            <h1>Payroll</h1>
            <p className="hl-subtitle">
              Configure pay rules, manage public holidays, build draft pay runs, adjust and finalise.
            </p>
          </div>
        </div>
        <PayrollManagerClient
          timezone={timezone}
          initialSettings={settings}
          initialTaxRules={taxRules}
          initialHolidays={holidays}
          initialPayRuns={payRuns}
        />
      </div>
    );
  }

  const payslips = await listPayslipRecords({ employeeId: user.id });
  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Australia payroll-ready</span>
          <h1>Payroll</h1>
          <p className="hl-subtitle">Your payslips and pay history.</p>
        </div>
      </div>
      <PayrollEmployeeView payslips={payslips} />
    </div>
  );
}
