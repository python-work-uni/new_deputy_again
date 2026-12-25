import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { addPayRunAdjustment, getPayRunDraftStatus } from "@/lib/payroll-store";
import {
  expectEnum,
  expectInteger,
  expectString,
  hasOwn,
  parseIdParam,
  rejectUnknownKeys,
} from "@/lib/validation";

export const runtime = "nodejs";

const ADJUSTMENT_FIELDS = ["employeeId", "type", "label", "amountCents"] as const;
const ADJUSTMENT_TYPES = ["allowance", "deduction"] as const;

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: IdContext) {
  return withApi(async () => {
    const manager = await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const status = await getPayRunDraftStatus(id);
    if (status === null) throw new ApiError(404, "Pay run not found");
    if (status === "finalised") throw new ApiError(409, "Finalised pay runs are immutable");

    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ADJUSTMENT_FIELDS);
    if (!ADJUSTMENT_FIELDS.every((field) => hasOwn(body, field))) {
      throw new ApiError(400, "employeeId, type, label and amountCents are required");
    }
    const employeeId = expectInteger(body.employeeId, "employeeId", { min: 1 });
    const type = expectEnum(body.type, "type", ADJUSTMENT_TYPES);
    const label = expectString(body.label, "label", { maxLength: 120 });
    const amountCents = expectInteger(body.amountCents, "amountCents", { min: 1 });
    const adjustment = await addPayRunAdjustment(id, manager.id, {
      employeeId,
      type,
      label,
      amountCents,
    });
    return NextResponse.json({ adjustment }, { status: 201 });
  });
}
