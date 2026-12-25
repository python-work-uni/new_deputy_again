import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { deleteAreaRecord, getAreaById, updateAreaRecord } from "@/lib/store";
import {
  expectHexColour,
  expectString,
  hasOwn,
  parseIdParam,
  rejectUnknownKeys,
} from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const existing = await getAreaById(id);
    if (!existing) throw new ApiError(404, "Area not found");

    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["name", "colour"]);
    const name = hasOwn(body, "name")
      ? expectString(body.name, "name", { maxLength: 120 })
      : existing.name;
    const colour = hasOwn(body, "colour")
      ? expectHexColour(body.colour, "colour")
      : existing.colour;

    const area = await updateAreaRecord(id, { name, colour });
    return NextResponse.json({ area });
  });
}

export async function DELETE(_request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const result = await deleteAreaRecord(id);
    if (result === "not_found") throw new ApiError(404, "Area not found");
    if (result === "in_use") {
      throw new ApiError(409, "Area is in use by staff and cannot be deleted");
    }
    return NextResponse.json({ ok: true });
  });
}
