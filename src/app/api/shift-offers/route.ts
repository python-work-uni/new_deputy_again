import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { createOffer, listOffers } from "@/lib/offers-store";
import { parseOptionalText } from "@/lib/rostering-http";
import { expectEnum, expectInteger, hasOwn, rejectUnknownKeys } from "@/lib/validation";
import type { OfferStatus } from "@/lib/rostering-types";

export const runtime = "nodejs";

const OFFER_STATUSES = ["pending", "accepted", "withdrawn", "approved", "declined"] as const;

export async function GET(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const rawStatus = url.searchParams.get("status");
    let status: OfferStatus | undefined;
    if (rawStatus !== null && rawStatus.trim() !== "") {
      status = expectEnum(rawStatus, "status", OFFER_STATUSES) as OfferStatus;
    }
    return NextResponse.json({ offers: await listOffers(user, { status }) });
  });
}

export async function POST(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["shiftId", "targetType", "targetEmployeeId", "note"]);
    const shiftId = expectInteger(body.shiftId, "shiftId", { min: 1 });
    const targetType = expectEnum(body.targetType, "targetType", ["location", "employee"] as const);
    let targetEmployeeId: number | undefined;
    if (hasOwn(body, "targetEmployeeId") && body.targetEmployeeId !== null && body.targetEmployeeId !== undefined) {
      targetEmployeeId = expectInteger(body.targetEmployeeId, "targetEmployeeId", { min: 1 });
    }
    if (targetType === "employee" && targetEmployeeId === undefined) {
      throw new ApiError(400, "targetEmployeeId is required for a named coworker offer");
    }
    if (targetType === "location" && targetEmployeeId !== undefined) {
      throw new ApiError(400, "targetEmployeeId must be omitted for a whole-location offer");
    }
    const note = parseOptionalText(body.note, "note");
    const result = await createOffer(user, { shiftId, targetType, targetEmployeeId, note });
    return NextResponse.json({ offer: result.offer }, { status: 201 });
  });
}
