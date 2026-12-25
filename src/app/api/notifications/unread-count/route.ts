import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { withApi } from "@/lib/errors";
import { getUnreadNotificationCount } from "@/lib/notifications-store";

export const runtime = "nodejs";

export async function GET() {
  return withApi(async () => {
    const user = await requireApiUser();
    return NextResponse.json({ unreadCount: await getUnreadNotificationCount(user.id) });
  });
}
