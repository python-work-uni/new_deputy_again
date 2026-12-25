import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { withApi } from "@/lib/errors";
import { deleteDateBlock } from "@/lib/availability-store";
import { parseIdParam } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: Request, context: IdContext) {
  return withApi(async () => {
    const user = await requireApiUser();
    const { id: rawId } = await context.params;
    const blockId = parseIdParam(rawId);
    await deleteDateBlock(blockId, user.id);
    return NextResponse.json({ ok: true });
  });
}
