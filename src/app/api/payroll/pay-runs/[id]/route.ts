import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, withApi } from "@/lib/errors";
import { deleteDraftPayRun, getPayRunDetail } from "@/lib/payroll-store";
import { parseIdParam } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const payRun = await getPayRunDetail(id);
    if (!payRun) throw new ApiError(404, "Pay run not found");
    return NextResponse.json({ payRun });
  });
}

export async function DELETE(_request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    return NextResponse.json(await deleteDraftPayRun(id));
  });
}
