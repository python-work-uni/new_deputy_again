import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, withApi } from "@/lib/errors";
import { listPayslipRecords } from "@/lib/payroll-store";
import { getStaffById } from "@/lib/store";
import { parseOptionalQueryInt } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const employeeIdParam = parseOptionalQueryInt(
      url.searchParams.get("employeeId"),
      "employeeId",
    );

    let employeeId: number;
    if (user.role === "manager") {
      if (employeeIdParam !== undefined) {
        if (!await getStaffById(employeeIdParam)) {
          throw new ApiError(400, "Employee does not exist");
        }
        employeeId = employeeIdParam;
      } else {
        const payslips = await listPayslipRecords();
        return NextResponse.json({ payslips });
      }
    } else {
      if (employeeIdParam !== undefined && employeeIdParam !== user.id) {
        throw new ApiError(403, "You can only view your own payslips");
      }
      employeeId = user.id;
    }
    const payslips = await listPayslipRecords({ employeeId });
    return NextResponse.json({ payslips });
  });
}
