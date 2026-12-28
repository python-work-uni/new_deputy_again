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

function parseReplacementAreaId(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === "") return undefined;
  const value = raw.trim();
  if (!/^[1-9]\d*$/.test(value)) {
    throw new ApiError(400, "Invalid replacementAreaId");
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new ApiError(400, "Invalid replacementAreaId");
  }
  return parsed;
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

export async function DELETE(request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const url = new URL(request.url);
    const replacementAreaId = parseReplacementAreaId(url.searchParams.get("replacementAreaId"));
    const result = await deleteAreaRecord(id, replacementAreaId);
    return NextResponse.json(result);
  });
}
