import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(_request?: Request): Promise<Response> {
  void _request;
  try {
    const db = await getDb();
    await db.prepare("SELECT 1").first();
    return Response.json(
      { status: "ok", database: "ok" },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  } catch {
    return Response.json(
      { status: "error", database: "unavailable" },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
