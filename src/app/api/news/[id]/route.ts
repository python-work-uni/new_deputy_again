import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { asTeamValidation } from "@/lib/team-http";
import { deleteNewsPost, updateNewsPost } from "@/lib/team-store";
import { normalizeNewsPostInput } from "@/lib/team";
import { hasOwn, parseIdParam, rejectUnknownKeys } from "@/lib/validation";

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
    rejectUnknownKeys(body, ["title", "body"]);
    if (!hasOwn(body, "title") && !hasOwn(body, "body")) {
      throw new ApiError(400, "At least one of title or body is required");
    }
    const validated = asTeamValidation(() =>
      normalizeNewsPostInput({
        title: hasOwn(body, "title") ? body.title : "placeholder",
        body: hasOwn(body, "body") ? body.body : "placeholder",
      }),
    );
    const fields: { title?: string; body?: string } = {};
    if (hasOwn(body, "title")) fields.title = validated.title;
    if (hasOwn(body, "body")) fields.body = validated.body;
    const post = await updateNewsPost(id, fields);
    return NextResponse.json({ post });
  });
}

export async function DELETE(_request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    await deleteNewsPost(id);
    return NextResponse.json({ deleted: true, id });
  });
}
