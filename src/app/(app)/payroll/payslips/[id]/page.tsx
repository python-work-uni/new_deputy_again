import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { getPayslipDetail } from "@/lib/payroll-store";
import { PayslipDetailView } from "@/components/PayslipDetailView";

export const metadata = { title: "Payslip" };

export default async function PayslipPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id: rawId } = await params;
  if (!/^[1-9]\d*$/.test(rawId)) notFound();
  const id = Number(rawId);
  if (!Number.isSafeInteger(id)) notFound();
  const payslip = await getPayslipDetail(id);
  if (!payslip) notFound();
  if (user.role !== "manager" && payslip.employeeId !== user.id) notFound();

  return (
    <div className="hl-page">
      <div className="hl-page-head hl-no-print">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Payroll</span>
          <h1>Payslip</h1>
          <p className="hl-subtitle">
            Pay period {payslip.payPeriodStart} – {payslip.payPeriodEnd}.
          </p>
        </div>
      </div>
      <PayslipDetailView payslip={payslip} />
    </div>
  );
}
