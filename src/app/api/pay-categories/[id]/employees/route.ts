import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { assignPayCategoryEmployees } from "@/lib/pay-categories-store";
import { parseIdParam, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["employeeIds"]);
    if (!Array.isArray(body.employeeIds)) {
      throw new ApiError(400, "employeeIds must be an array");
    }
    // The store validates every id (400 for invalid/unknown ids) and returns
    // 404 when the target category is missing, all before any write.
    const result = await assignPayCategoryEmployees(id, body.employeeIds);
    return NextResponse.json(result);
  });
}
