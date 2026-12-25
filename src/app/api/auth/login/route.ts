import { NextResponse } from "next/server";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { verifyPassword } from "@/lib/password";
import { SESSION_COOKIE, createSession, sessionCookieOptions } from "@/lib/session";
import { getAuthUserByEmail, getStaffById } from "@/lib/store";

export const runtime = "nodejs";

const GENERIC_LOGIN_ERROR = "Invalid email or password";

export async function POST(request: Request) {
  return withApi(async () => {
    const body = await parseJsonBody(request);
    const email = body.email;
    const password = body.password;
    if (typeof email !== "string" || typeof password !== "string" || email.trim() === "" || password === "") {
      throw new ApiError(400, "Email and password are required");
    }

    const authUser = await getAuthUserByEmail(email.trim());
    if (!authUser) throw new ApiError(401, GENERIC_LOGIN_ERROR);

    const valid = verifyPassword(password, authUser.passwordHash);
    if (!valid || !authUser.active) throw new ApiError(401, GENERIC_LOGIN_ERROR);

    const token = await createSession(authUser.id);
    const staff = await getStaffById(authUser.id);
    const response = NextResponse.json({
      user: {
        id: authUser.id,
        email: authUser.email,
        role: authUser.role,
        active: authUser.active,
        firstName: staff?.firstName ?? "",
        lastName: staff?.lastName ?? "",
        preferredName: staff?.preferredName ?? "",
      },
    });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return response;
  });
}
