import { NextResponse, after, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { updateReport } from "@/server/panel";
import { createSupabasePanelRepo, currentStaff } from "@/server/panel-repo";
import { pushStatusChange } from "@/server/push";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const db = await createSupabaseServerClient();
  const staff = await currentStaff(db);
  if (!staff) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { body = null; }
  const { id } = await params;
  const result = await updateReport(body, id, staff, createSupabasePanelRepo(db));
  // El aviso sale después de responder: el personal no espera a los teléfonos.
  if (result.statusChanged) after(() => pushStatusChange(id, db));
  return NextResponse.json(result.body, { status: result.status });
}
