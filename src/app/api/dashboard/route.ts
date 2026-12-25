import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { withApi } from "@/lib/errors";
import { getDashboardForUser } from "@/lib/dashboard-store";

export const runtime = "nodejs";

export async function GET() {
  return withApi(async () => {
    const user = await requireApiUser();
    return NextResponse.json(
      await getDashboardForUser({ id: user.id, role: user.role }),
    );
  });
}
