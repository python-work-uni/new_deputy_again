import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { createSwap, listSwaps } from "@/lib/swaps-store";
import { parseOptionalText } from "@/lib/rostering-http";
import { expectEnum, expectInteger, rejectUnknownKeys } from "@/lib/validation";
import type { SwapStatus } from "@/lib/rostering-types";

export const runtime = "nodejs";

const SWAP_STATUSES = ["pending", "accepted", "declined", "withdrawn", "approved"] as const;

export async function GET(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const rawStatus = url.searchParams.get("status");
    let status: SwapStatus | undefined;
    if (rawStatus !== null && rawStatus.trim() !== "") {
      status = expectEnum(rawStatus, "status", SWAP_STATUSES) as SwapStatus;
    }
    return NextResponse.json({ swaps: await listSwaps(user, { status }) });
  });
}

export async function POST(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["requesterShiftId", "targetShiftId", "note"]);
    const requesterShiftId = expectInteger(body.requesterShiftId, "requesterShiftId", { min: 1 });
    const targetShiftId = expectInteger(body.targetShiftId, "targetShiftId", { min: 1 });
    const note = parseOptionalText(body.note, "note");
    const result = await createSwap(user, { requesterShiftId, targetShiftId, note });
    return NextResponse.json({ swap: result.swap }, { status: 201 });
  });
}
