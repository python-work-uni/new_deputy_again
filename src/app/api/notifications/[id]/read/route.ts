import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { withApi } from "@/lib/errors";
import { markNotificationRead } from "@/lib/notifications-store";
import { parseIdParam } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: IdContext) {
  return withApi(async () => {
    const user = await requireApiUser();
    const { id: rawId } = await context.params;
    const notificationId = parseIdParam(rawId);
    return NextResponse.json(await markNotificationRead(notificationId, user.id));
  });
}
