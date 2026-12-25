import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { asTeamValidation } from "@/lib/team-http";
import { createChannel } from "@/lib/team-store";
import { normalizeChannelName } from "@/lib/team";
import { rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withApi(async () => {
    const manager = await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["name"]);
    const name = asTeamValidation(() => normalizeChannelName(body.name));
    const channel = await createChannel(name, manager.id);
    return NextResponse.json({ channel }, { status: 201 });
  });
}
