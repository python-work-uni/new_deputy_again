import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import {
  deletePayCategory,
  updatePayCategory,
  type PayCategoryUpdateInput,
} from "@/lib/pay-categories-store";
import {
  expectInteger,
  expectString,
  hasOwn,
  parseIdParam,
  rejectUnknownKeys,
} from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

function parseReplacementQuery(raw: string | null): number | undefined {
  if (raw === null) return undefined;
  const text = raw.trim();
  if (!/^[1-9]\d*$/.test(text)) {
    throw new ApiError(400, "Invalid replacementCategoryId");
  }
  const value = Number(text);
  if (!Number.isSafeInteger(value)) {
    throw new ApiError(400, "Invalid replacementCategoryId");
  }
  return value;
}

export async function PATCH(request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["name", "normalRateCents", "sundayRateCents", "publicHolidayRateCents"]);
    const update: PayCategoryUpdateInput = {};
    if (hasOwn(body, "name")) {
      update.name = expectString(body.name, "name", { maxLength: 120 });
    }
    if (hasOwn(body, "normalRateCents")) {
      update.normalRateCents = expectInteger(body.normalRateCents, "normalRateCents", {
        min: 0,
      });
    }
    if (hasOwn(body, "sundayRateCents")) {
      update.sundayRateCents = expectInteger(body.sundayRateCents, "sundayRateCents", {
        min: 0,
      });
    }
    if (hasOwn(body, "publicHolidayRateCents")) {
      update.publicHolidayRateCents = expectInteger(
        body.publicHolidayRateCents,
        "publicHolidayRateCents",
        { min: 0 },
      );
    }
    // The store enforces 404 for a missing id and 409 for duplicate names.
    const payCategory = await updatePayCategory(id, update);
    return NextResponse.json({ payCategory });
  });
}

export async function DELETE(request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const searchParams = new URL(request.url).searchParams;

    const replacementCategoryId = parseReplacementQuery(
      searchParams.get("replacementCategoryId"),
    );
    const unassignRaw = searchParams.get("unassignEmployees");
    let unassignEmployees = false;
    if (unassignRaw !== null) {
      if (unassignRaw === "true") {
        unassignEmployees = true;
      } else if (unassignRaw === "false") {
        unassignEmployees = false;
      } else {
        throw new ApiError(400, "unassignEmployees must be true or false");
      }
    }
    if (replacementCategoryId !== undefined && unassignEmployees) {
      throw new ApiError(
        400,
        "Provide either replacementCategoryId or unassignEmployees=true, not both",
      );
    }

    const result = await deletePayCategory(id, {
      ...(replacementCategoryId !== undefined ? { replacementCategoryId } : {}),
      ...(unassignEmployees ? { unassignEmployees: true } : {}),
    });
    return NextResponse.json({
      ok: true,
      deletedCategoryId: result.deletedCategoryId,
      replacementCategoryId: result.replacementCategoryId,
      moved: { employeeCount: result.moved.employeeCount },
    });
  });
}
