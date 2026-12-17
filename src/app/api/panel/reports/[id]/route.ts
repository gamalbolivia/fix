import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { updateReport } from "@/server/panel";
import { createSupabasePanelRepo, currentStaff } from "@/server/panel-repo";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const db = await createSupabaseServerClient();
  const staff = await currentStaff(db);
  if (!staff) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { body = null; }
  const { id } = await params;
  const result = await updateReport(body, id, staff, createSupabasePanelRepo(db));
  return NextResponse.json(result.body, { status: result.status });
}
