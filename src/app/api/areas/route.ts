import { NextResponse } from "next/server";
import { requireApiManager, requireApiUser } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { createArea, listAreas } from "@/lib/store";
import {
  expectHexColour,
  expectString,
  rejectUnknownKeys,
} from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  return withApi(async () => {
    await requireApiUser();
    return NextResponse.json({ areas: await listAreas() });
  });
}

export async function POST(request: Request) {
  return withApi(async () => {
    await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["name", "colour"]);
    const name = expectString(body.name, "name", { maxLength: 120 });
    const colour = expectHexColour(body.colour, "colour");
    const area = await createArea({ name, colour });
    return NextResponse.json({ area }, { status: 201 });
  });
}
