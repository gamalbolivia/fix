import type { SupabaseClient } from "@supabase/supabase-js";

/** "Me afecta también": suma el apoyo del ciudadano a un reclamo existente. Apoyar dos veces no es error. */
export async function supportReport(reportId: string, client: SupabaseClient): Promise<void> {
  const { data } = await client.auth.getUser();
  if (!data.user) throw new Error("unauthenticated");
  const { error } = await client.from("report_supports").insert({ report_id: reportId, user_id: data.user.id });
  if (error && error.code !== "23505") throw error;
}
