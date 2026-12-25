import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { deletePublicHoliday, updatePublicHoliday } from "@/lib/payroll-store";
import { expectDateString, expectString, hasOwn, parseIdParam, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["date", "name"]);
    if (!hasOwn(body, "date") && !hasOwn(body, "name")) {
      throw new ApiError(400, "At least one holiday field is required");
    }
    const input: { date?: string; name?: string } = {};
    if (hasOwn(body, "date")) input.date = expectDateString(body.date, "date");
    if (hasOwn(body, "name")) input.name = expectString(body.name, "name", { maxLength: 120 });
    const holiday = await updatePublicHoliday(id, input);
    return NextResponse.json({ holiday });
  });
}

export async function DELETE(_request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const result = await deletePublicHoliday(id);
    return NextResponse.json(result);
  });
}
