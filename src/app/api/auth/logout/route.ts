import { NextResponse } from "next/server";
import { getSessionToken } from "@/lib/auth";
import { withApi } from "@/lib/errors";
import { SESSION_COOKIE, clearedSessionCookieOptions, revokeSession } from "@/lib/session";

export const runtime = "nodejs";

export async function POST() {
  return withApi(async () => {
    const token = await getSessionToken();
    await revokeSession(token);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, "", clearedSessionCookieOptions());
    return response;
  });
}
