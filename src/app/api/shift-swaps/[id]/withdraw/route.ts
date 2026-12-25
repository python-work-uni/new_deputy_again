import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { withApi } from "@/lib/errors";
import { withdrawSwap } from "@/lib/swaps-store";
import { parseIdParam } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: IdContext) {
  return withApi(async () => {
    const user = await requireApiUser();
    const { id: rawId } = await context.params;
    const swapId = parseIdParam(rawId);
    return NextResponse.json(await withdrawSwap(swapId, user));
  });
}
