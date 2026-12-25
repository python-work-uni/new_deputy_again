import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import {
  deletePayRunAdjustment,
  getPayRunDraftStatus,
  updatePayRunAdjustment,
} from "@/lib/payroll-store";
import {
  expectEnum,
  expectInteger,
  expectString,
  hasOwn,
  parseIdParam,
  rejectUnknownKeys,
} from "@/lib/validation";

export const runtime = "nodejs";

const EDITABLE_ADJUSTMENT_FIELDS = ["type", "label", "amountCents"] as const;
const ADJUSTMENT_TYPES = ["allowance", "deduction"] as const;

interface AdjustmentContext {
  params: Promise<{ id: string; adjustmentId: string }>;
}

export async function PATCH(request: Request, context: AdjustmentContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId, adjustmentId: rawAdjustmentId } = await context.params;
    const id = parseIdParam(rawId);
    const adjustmentId = parseIdParam(rawAdjustmentId, "adjustmentId");
    const status = await getPayRunDraftStatus(id);
    if (status === null) throw new ApiError(404, "Pay run not found");
    if (status === "finalised") throw new ApiError(409, "Finalised pay runs are immutable");

    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, EDITABLE_ADJUSTMENT_FIELDS);
    if (!EDITABLE_ADJUSTMENT_FIELDS.some((field) => hasOwn(body, field))) {
      throw new ApiError(400, "At least one adjustment field is required");
    }
    const input: { type?: "allowance" | "deduction"; label?: string; amountCents?: number } = {};
    if (hasOwn(body, "type")) {
      input.type = expectEnum(body.type, "type", ADJUSTMENT_TYPES);
    }
    if (hasOwn(body, "label")) {
      input.label = expectString(body.label, "label", { maxLength: 120 });
    }
    if (hasOwn(body, "amountCents")) {
      input.amountCents = expectInteger(body.amountCents, "amountCents", { min: 1 });
    }
    const adjustment = await updatePayRunAdjustment(id, adjustmentId, input);
    return NextResponse.json({ adjustment });
  });
}

export async function DELETE(_request: Request, context: AdjustmentContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId, adjustmentId: rawAdjustmentId } = await context.params;
    const id = parseIdParam(rawId);
    const adjustmentId = parseIdParam(rawAdjustmentId, "adjustmentId");
    const status = await getPayRunDraftStatus(id);
    if (status === null) throw new ApiError(404, "Pay run not found");
    if (status === "finalised") throw new ApiError(409, "Finalised pay runs are immutable");
    return NextResponse.json(await deletePayRunAdjustment(id, adjustmentId));
  });
}
