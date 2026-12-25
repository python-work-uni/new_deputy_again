import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { withApi } from "@/lib/errors";
import { markAllNotificationsRead } from "@/lib/notifications-store";

export const runtime = "nodejs";

export async function POST() {
  return withApi(async () => {
    const user = await requireApiUser();
    return NextResponse.json(await markAllNotificationsRead(user.id));
  });
}
