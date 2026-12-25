import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import {
  createLeaveRequest,
  getLeaveBalances,
  hasEmployeeProfile,
  listLeaveRequests,
} from "@/lib/leave-store";
import {
  expectDateString,
  expectEnum,
  expectInteger,
  expectString,
  hasOwn,
  rejectUnknownKeys,
} from "@/lib/validation";
import type { LeaveStatus, LeaveType } from "@/lib/rostering-types";

export const runtime = "nodejs";

const LEAVE_TYPES = ["annual", "sick", "unpaid"] as const;
const LEAVE_STATUSES = ["pending", "approved", "declined", "cancelled"] as const;

function parseStatus(raw: string | null): LeaveStatus | undefined {
  if (raw === null || raw.trim() === "") return undefined;
  if (!(LEAVE_STATUSES as readonly string[]).includes(raw)) {
    throw new ApiError(400, "status is invalid");
  }
  return raw as LeaveStatus;
}

function parseOptionalEmployeeId(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === "") return undefined;
  if (!/^[1-9]\d*$/.test(raw.trim())) throw new ApiError(400, "Invalid employeeId");
  return Number(raw.trim());
}

export async function GET(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const employeeId = parseOptionalEmployeeId(url.searchParams.get("employeeId"));
    const status = parseStatus(url.searchParams.get("status"));

    if (user.role === "manager") {
      if (employeeId !== undefined) {
        if (!await hasEmployeeProfile(employeeId)) throw new ApiError(404, "Employee not found");
        return NextResponse.json({
          balances: await getLeaveBalances(employeeId),
          requests: await listLeaveRequests({ employeeId, status }),
        });
      }
      return NextResponse.json({ requests: await listLeaveRequests({ status }) });
    }

    if (employeeId !== undefined && employeeId !== user.id) {
      throw new ApiError(403, "You can only view your own leave requests");
    }
    return NextResponse.json({
      balances: await getLeaveBalances(user.id),
      requests: await listLeaveRequests({ employeeId: user.id, status }),
    });
  });
}

export async function POST(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["employeeId", "type", "startDate", "endDate", "reason"]);
    if (hasOwn(body, "employeeId") && body.employeeId !== null && body.employeeId !== undefined) {
      const employeeId = expectInteger(body.employeeId, "employeeId", { min: 1 });
      if (employeeId !== user.id) {
        throw new ApiError(403, "You can only request leave for yourself");
      }
    }
    const type = expectEnum(body.type, "type", LEAVE_TYPES) as LeaveType;
    const startDate = expectDateString(body.startDate, "startDate");
    const endDate = expectDateString(body.endDate, "endDate");
    if (endDate < startDate) {
      throw new ApiError(400, "endDate must be on or after startDate");
    }
    const reason = expectString(body.reason, "reason", { maxLength: 1000 });
    const result = await createLeaveRequest({ employeeId: user.id, type, startDate, endDate, reason });
    return NextResponse.json(result, { status: 201 });
  });
}
