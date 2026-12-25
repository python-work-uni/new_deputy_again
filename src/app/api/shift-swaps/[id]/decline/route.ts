import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { declineSwap } from "@/lib/swaps-store";
import { parseOptionalNote } from "@/lib/rostering-http";
import { parseIdParam, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: IdContext) {
  return withApi(async () => {
    const user = await requireApiUser();
    const { id: rawId } = await context.params;
    const swapId = parseIdParam(rawId);
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["note"]);
    const note = parseOptionalNote(body.note, "note");
    return NextResponse.json(await declineSwap(swapId, user, note));
  });
}
