import { requireApiManager } from "@/lib/auth";
import { withApi } from "@/lib/errors";
import { buildPayRunCsv } from "@/lib/payroll-store";
import { parseIdParam } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const { runNumber, csv } = await buildPayRunCsv(id);
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="pay-run-${runNumber}.csv"`,
      },
    });
  });
}
