import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { withApi } from "@/lib/errors";
import { listNotifications } from "@/lib/notifications-store";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const unreadOnly = url.searchParams.get("unread") === "true";
    return NextResponse.json(await listNotifications(user.id, { unreadOnly }));
  });
}
