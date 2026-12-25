import { NextResponse } from "next/server";
import { requireApiManager, requireApiUser } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { asTeamValidation } from "@/lib/team-http";
import { createNewsPost, listNewsPosts } from "@/lib/team-store";
import { normalizeNewsPostInput } from "@/lib/team";
import { rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  return withApi(async () => {
    await requireApiUser();
    return NextResponse.json({ posts: await listNewsPosts() });
  });
}

export async function POST(request: Request) {
  return withApi(async () => {
    const manager = await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["title", "body"]);
    const input = asTeamValidation(() =>
      normalizeNewsPostInput({ title: body.title, body: body.body }),
    );
    const post = await createNewsPost({ ...input, authorId: manager.id });
    return NextResponse.json({ post }, { status: 201 });
  });
}
