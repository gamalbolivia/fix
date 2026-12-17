import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { submitReport } from "@/server/reports";
import { createSupabaseReportsRepo } from "@/server/reports-repo";

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "invalid" }, { status: 400 }); }
  const result = await submitReport(body, data.user.id, createSupabaseReportsRepo(supabase));
  return NextResponse.json(result.body, { status: result.status });
}
