import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AppSession = { userId: string; email: string | null };

export async function getSession(): Promise<AppSession | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return data.user ? { userId: data.user.id, email: data.user.email ?? null } : null;
}
