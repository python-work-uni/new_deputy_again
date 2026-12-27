import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import {
  areaExists,
  countOtherActiveManagers,
  emailBelongsToOtherUser,
  getStaffById,
  locationExists,
  updateStaffRecord,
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
  parseIdParam,
  rejectUnknownKeys,
  type EmploymentTypeValue,
  type RoleValue,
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

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const staff = await getStaffById(id);
    if (!staff) throw new ApiError(404, "Staff member not found");
    return NextResponse.json({ staff });
  });
}

export async function PATCH(request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const existing = await getStaffById(id);
    if (!existing) throw new ApiError(404, "Staff member not found");

    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, STAFF_FIELDS);

    let firstName = existing.firstName;
    let lastName = existing.lastName;
    let preferredName = existing.preferredName;
    let email = existing.email;
    let phone = existing.phone;
    let employmentType: EmploymentTypeValue = existing.employmentType;
    let startDate = existing.startDate;
    let primaryLocationId = existing.primaryLocationId;
    let areaId = existing.areaId;
    let hourlyRateCents = existing.hourlyRateCents;
    let annualLeaveDays = existing.annualLeaveDays;
    let sickLeaveDays = existing.sickLeaveDays;
    let role: RoleValue = existing.role;
    let active = existing.active;

    if (hasOwn(body, "firstName")) firstName = expectString(body.firstName, "firstName", { maxLength: 100 });
    if (hasOwn(body, "lastName")) {
      lastName = expectOptionalString(body.lastName, "lastName", {
        maxLength: 100,
        allowEmpty: true,
      });
    }
    if (hasOwn(body, "preferredName")) {
      preferredName = expectOptionalString(body.preferredName, "preferredName", {
        maxLength: 100,
        allowEmpty: true,
      });
    }
    if (hasOwn(body, "email")) email = expectEmail(body.email);
    if (hasOwn(body, "phone")) {
      phone = expectOptionalString(body.phone, "phone", { maxLength: 40, allowEmpty: true });
    }
    if (hasOwn(body, "employmentType")) {
      employmentType = expectEnum(body.employmentType, "employmentType", EMPLOYMENT_TYPES);
    }
    if (hasOwn(body, "startDate")) startDate = expectDateString(body.startDate, "startDate");
    if (hasOwn(body, "primaryLocationId")) {
      primaryLocationId = expectInteger(body.primaryLocationId, "primaryLocationId", { min: 1 });
      if (!await locationExists(primaryLocationId)) throw new ApiError(400, "Primary location does not exist");
    }
    if (hasOwn(body, "areaId")) {
      areaId = expectInteger(body.areaId, "areaId", { min: 1 });
      if (!await areaExists(areaId)) throw new ApiError(400, "Area does not exist");
    }
    if (hasOwn(body, "hourlyRateCents")) {
      hourlyRateCents = expectInteger(body.hourlyRateCents, "hourlyRateCents", { min: 0 });
    }
    if (hasOwn(body, "annualLeaveDays")) {
      annualLeaveDays = expectInteger(body.annualLeaveDays, "annualLeaveDays", { min: 0 });
    }
    if (hasOwn(body, "sickLeaveDays")) {
      sickLeaveDays = expectInteger(body.sickLeaveDays, "sickLeaveDays", { min: 0 });
    }
    if (hasOwn(body, "role")) role = expectEnum(body.role, "role", ROLES);
    if (hasOwn(body, "active")) active = expectBoolean(body.active, "active");

    if (await emailBelongsToOtherUser(email, id)) {
      throw new ApiError(409, "A staff member with this email already exists");
    }

    const wasActiveManager = existing.role === "manager" && existing.active;
    const remainsActiveManager = role === "manager" && active;
    if (wasActiveManager && !remainsActiveManager && await countOtherActiveManagers(id) === 0) {
      throw new ApiError(409, "At least one active manager is required");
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
    const staff = await updateStaffRecord(id, input);
    return NextResponse.json({ staff });
  });
}
