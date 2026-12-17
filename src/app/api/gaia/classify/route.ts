import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { handleClassify } from "@/gaia/handler";
import { createVisionClassifier } from "@/gaia/vision";

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  let body: unknown;
  try { body = await request.json(); } catch { body = null; }

  const modelId = process.env.FIX_VISION_MODEL;
  if (!modelId) return NextResponse.json({ categoryKey: null });

  const result = await handleClassify(body, {
    classifier: createVisionClassifier(modelId),
    async loadCategories() {
      const { data: rows, error } = await supabase.from("categories").select("key, label_es");
      if (error) throw error;
      return (rows ?? []).map((r) => ({ key: r.key as string, label: r.label_es as string }));
    },
  });
  return NextResponse.json(result.body, { status: result.status });
}
