import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, withApi } from "@/lib/errors";
import { getPayslipDetail } from "@/lib/payroll-store";
import { parseIdParam } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: IdContext) {
  return withApi(async () => {
    const user = await requireApiUser();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const payslip = await getPayslipDetail(id);
    if (!payslip) throw new ApiError(404, "Payslip not found");
    if (user.role !== "manager" && payslip.employeeId !== user.id) {
      throw new ApiError(403, "You can only view your own payslips");
    }
    return NextResponse.json({ payslip });
  });
}
