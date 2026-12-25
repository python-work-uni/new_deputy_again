import { NextResponse } from "next/server";
import { requireApiManager, requireApiUser } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { createLocation, listLocations } from "@/lib/store";
import {
  expectOptionalString,
  expectString,
  hasOwn,
  rejectUnknownKeys,
} from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  return withApi(async () => {
    await requireApiUser();
    return NextResponse.json({ locations: await listLocations() });
  });
}

export async function POST(request: Request) {
  return withApi(async () => {
    await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["name", "address", "state"]);
    const name = expectString(body.name, "name", { maxLength: 120 });
    const address = hasOwn(body, "address")
      ? expectOptionalString(body.address, "address", { maxLength: 200, allowEmpty: true })
      : "";
    const state = hasOwn(body, "state")
      ? expectOptionalString(body.state, "state", { maxLength: 50, allowEmpty: true })
      : "";
    const location = await createLocation({ name, address, state });
    return NextResponse.json({ location }, { status: 201 });
  });
}
