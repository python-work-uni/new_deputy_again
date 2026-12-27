import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { getDb } from "@/lib/db";
import { changeProfilePassword } from "@/lib/profile-security";
import { clearedSessionCookieOptions, SESSION_COOKIE } from "@/lib/session";
import { rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["currentPassword", "newPassword"]);

    const db = await getDb();
    await changeProfilePassword(db, user.id, body.currentPassword, body.newPassword);

    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, "", clearedSessionCookieOptions());
    return response;
  });
}
