import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { hashPassword, verifyPassword } from "@/lib/password";
import { getAuthUserById, updatePasswordHash } from "@/lib/store";
import { expectString, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["currentPassword", "newPassword"]);

    const currentPassword = expectString(body.currentPassword, "currentPassword", {
      trim: false,
      maxLength: 200,
    });
    const newPassword = expectString(body.newPassword, "newPassword", {
      trim: false,
      maxLength: 200,
    });
    if (newPassword.length < 8) {
      throw new ApiError(400, "New password must be at least 8 characters");
    }

    const authUser = await getAuthUserById(user.id);
    if (!authUser) throw new ApiError(404, "Profile not found");
    if (!verifyPassword(currentPassword, authUser.passwordHash)) {
      throw new ApiError(400, "Current password is incorrect");
    }

    await updatePasswordHash(user.id, hashPassword(newPassword));
    return NextResponse.json({ ok: true });
  });
}
