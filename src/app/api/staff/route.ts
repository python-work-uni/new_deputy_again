import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import {
  areaExists,
  createStaffRecord,
  emailBelongsToOtherUser,
  listStaff,
  locationExists,
  type StaffWriteInput,
} from "@/lib/store";
import {
  EMPLOYMENT_TYPES,
  ROLES,
  expectBoolean,
  expectDateString,
  expectEmail,
  expectEnum,
  expectInteger,
  expectOptionalString,
  expectString,
  hasOwn,
  parseOptionalQueryInt,
  rejectUnknownKeys,
} from "@/lib/validation";

export const runtime = "nodejs";

const STAFF_FIELDS = [
  "firstName",
  "lastName",
  "preferredName",
  "email",
  "phone",
  "employmentType",
  "startDate",
  "primaryLocationId",
  "areaId",
  "hourlyRateCents",
  "annualLeaveDays",
  "sickLeaveDays",
  "role",
  "active",
] as const;

export async function GET(request: Request) {
  return withApi(async () => {
    await requireApiManager();
    const url = new URL(request.url);
    const q = url.searchParams.get("q") ?? undefined;
    const locationId = parseOptionalQueryInt(url.searchParams.get("locationId"), "locationId");
    const areaId = parseOptionalQueryInt(url.searchParams.get("areaId"), "areaId");
    const statusRaw = url.searchParams.get("status");
    let status: "active" | "inactive" | undefined;
    if (statusRaw !== null && statusRaw.trim() !== "") {
      if (statusRaw !== "active" && statusRaw !== "inactive") {
        throw new ApiError(400, "status must be active or inactive");
      }
      status = statusRaw;
    }
    return NextResponse.json({ staff: await listStaff({ q, locationId, areaId, status }) });
  });
}

export async function POST(request: Request) {
  return withApi(async () => {
    await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, STAFF_FIELDS);

    const firstName = expectString(body.firstName, "firstName", { maxLength: 100 });
    const lastName = expectOptionalString(body.lastName, "lastName", {
      maxLength: 100,
      allowEmpty: true,
    });
    const preferredName = hasOwn(body, "preferredName")
      ? expectOptionalString(body.preferredName, "preferredName", { maxLength: 100, allowEmpty: true })
      : "";
    const email = expectEmail(body.email);
    const phone = hasOwn(body, "phone")
      ? expectOptionalString(body.phone, "phone", { maxLength: 40, allowEmpty: true })
      : "";
    const employmentType = expectEnum(body.employmentType, "employmentType", EMPLOYMENT_TYPES);
    const startDate = expectDateString(body.startDate, "startDate");
    const primaryLocationId = expectInteger(body.primaryLocationId, "primaryLocationId", { min: 1 });
    if (!await locationExists(primaryLocationId)) {
      throw new ApiError(400, "Primary location does not exist");
    }
    const areaId = expectInteger(body.areaId, "areaId", { min: 1 });
    if (!await areaExists(areaId)) {
      throw new ApiError(400, "Area does not exist");
    }
    const hourlyRateCents = expectInteger(body.hourlyRateCents, "hourlyRateCents", { min: 0 });
    const annualLeaveDays = expectInteger(body.annualLeaveDays, "annualLeaveDays", { min: 0 });
    const sickLeaveDays = expectInteger(body.sickLeaveDays, "sickLeaveDays", { min: 0 });
    const role = hasOwn(body, "role") ? expectEnum(body.role, "role", ROLES) : "employee";
    const active = hasOwn(body, "active") ? expectBoolean(body.active, "active") : true;

    if (await emailBelongsToOtherUser(email)) {
      throw new ApiError(409, "A staff member with this email already exists");
    }

    const input: StaffWriteInput = {
      email,
      role,
      active,
      firstName,
      lastName,
      preferredName,
      phone,
      employmentType,
      startDate,
      primaryLocationId,
      areaId,
      hourlyRateCents,
      annualLeaveDays,
      sickLeaveDays,
    };
    const staff = await createStaffRecord(input);
    return NextResponse.json({ staff }, { status: 201 });
  });
}
