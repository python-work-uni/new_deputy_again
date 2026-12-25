import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { createOrReuseDirectConversation, listConversationsForUser } from "@/lib/team-store";
import { CONVERSATION_FILTERS, type ConversationFilter } from "@/lib/team";
import { expectInteger, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const raw = url.searchParams.get("filter");
    const filter = raw === null ? "all" : raw;
    if (!(CONVERSATION_FILTERS as readonly string[]).includes(filter)) {
      throw new ApiError(400, "filter is invalid");
    }
    return NextResponse.json({
      conversations: await listConversationsForUser(user.id, filter as ConversationFilter),
    });
  });
}

export async function POST(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["userId"]);
    const targetUserId = expectInteger(body.userId, "userId", { min: 1 });
    const result = await createOrReuseDirectConversation(user.id, targetUserId);
    return NextResponse.json(
      { conversation: result.conversation, created: result.created },
      { status: result.created ? 201 : 200 },
    );
  });
}
