import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { getStaffById, updateProfileFields } from "@/lib/store";
import { expectString, hasOwn, rejectUnknownKeys } from "@/lib/validation";
import type { StaffRecord } from "@/lib/store";

export const runtime = "nodejs";

type SafeProfile = Omit<StaffRecord, "hourlyRateCents" | "payCategoryId" | "payCategoryName">;

function profileResponse(profile: StaffRecord): SafeProfile {
  const safe: Partial<StaffRecord> = { ...profile };
  delete safe.hourlyRateCents;
  delete safe.payCategoryId;
  delete safe.payCategoryName;
  return safe as SafeProfile;
}

export async function GET() {
  return withApi(async () => {
    const user = await requireApiUser();
    const profile = await getStaffById(user.id);
    if (!profile) throw new ApiError(404, "Profile not found");
    return NextResponse.json({ profile: profileResponse(profile) });
  });
}

export async function PATCH(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const url = new URL(request.url);
    if (url.searchParams.has("userId") || url.searchParams.has("id")) {
      throw new ApiError(400, "You can only edit your own profile");
    }
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["preferredName", "phone"]);

    const current = await getStaffById(user.id);
    if (!current) throw new ApiError(404, "Profile not found");

    let preferredName = current.preferredName;
    let phone = current.phone;
    if (hasOwn(body, "preferredName")) {
      preferredName = expectString(body.preferredName, "preferredName", {
        allowEmpty: true,
        maxLength: 120,
      });
    }
    if (hasOwn(body, "phone")) {
      phone = expectString(body.phone, "phone", { allowEmpty: true, maxLength: 40 });
    }

    const profile = await updateProfileFields(user.id, preferredName, phone);
    return NextResponse.json({ profile: profileResponse(profile) });
  });
}
