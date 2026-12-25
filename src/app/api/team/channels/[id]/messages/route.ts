import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { asTeamValidation } from "@/lib/team-http";
import { getChannelHistory, sendChannelMessage } from "@/lib/team-store";
import { normalizeMessageBody } from "@/lib/team";
import { parseIdParam, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiUser();
    const { id: rawId } = await context.params;
    const channelId = parseIdParam(rawId);
    return NextResponse.json(await getChannelHistory(channelId));
  });
}

export async function POST(request: Request, context: IdContext) {
  return withApi(async () => {
    const user = await requireApiUser();
    const { id: rawId } = await context.params;
    const channelId = parseIdParam(rawId);
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["body"]);
    const messageBody = asTeamValidation(() => normalizeMessageBody(body.body));
    const message = await sendChannelMessage(channelId, user.id, messageBody);
    return NextResponse.json({ message }, { status: 201 });
  });
}
