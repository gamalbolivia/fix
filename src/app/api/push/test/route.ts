import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sendTestPush } from "@/server/push";

/** Aviso de prueba al teléfono que lo pide. El texto es fijo: esta ruta no sirve para mandar mensajes a otros. */
export async function POST(request: NextRequest) {
  const db = await createSupabaseServerClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { body = null; }
  return NextResponse.json({}, { status: await sendTestPush(body) });
}
