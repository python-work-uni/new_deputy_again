import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import {
  deleteLocationRecord,
  getLocationById,
  updateLocationRecord,
} from "@/lib/store";
import {
  expectOptionalString,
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
    const existing = await getLocationById(id);
    if (!existing) throw new ApiError(404, "Location not found");

    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["name", "address", "state"]);
    const name = hasOwn(body, "name")
      ? expectString(body.name, "name", { maxLength: 120 })
      : existing.name;
    const address = hasOwn(body, "address")
      ? expectOptionalString(body.address, "address", { maxLength: 200, allowEmpty: true })
      : existing.address;
    const state = hasOwn(body, "state")
      ? expectOptionalString(body.state, "state", { maxLength: 50, allowEmpty: true })
      : existing.state;

    const location = await updateLocationRecord(id, { name, address, state });
    return NextResponse.json({ location });
  });
}

export async function DELETE(_request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const result = await deleteLocationRecord(id);
    if (result === "not_found") throw new ApiError(404, "Location not found");
    if (result === "in_use") {
      throw new ApiError(409, "Location is in use by staff and cannot be deleted");
    }
    return NextResponse.json({ ok: true });
  });
}
