import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { exportCsv } from "@/server/panel";
import { createSupabasePanelRepo, currentStaff } from "@/server/panel-repo";

export async function GET(request: NextRequest) {
  const db = await createSupabaseServerClient();
  const staff = await currentStaff(db);
  if (!staff) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const q = request.nextUrl.searchParams;
  const result = await exportCsv(
    { from: q.get("from") ?? undefined, to: q.get("to") ?? undefined, status: q.get("status") ?? undefined },
    staff, createSupabasePanelRepo(db),
  );
  if (typeof result.body !== "string") return NextResponse.json(result.body, { status: result.status });
  return new NextResponse(result.body, {
    status: 200,
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="fix-reclamos.csv"' },
  });
}
