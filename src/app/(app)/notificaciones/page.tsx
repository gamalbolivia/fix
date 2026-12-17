import { NotificationsScreen } from "@/components/NotificationsScreen";
import { t } from "@/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function NotificacionesPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("notifications").select("id, report_id, message, read_at").order("created_at", { ascending: false }).limit(50);
  if (error) return <main className="p-4"><p role="alert">{t("loadFailed")}</p></main>;
  const items = (data ?? []).map((n) => ({ id: n.id as string, reportId: n.report_id as string, message: n.message as string, readAt: n.read_at as string | null }));
  return (
    <main className="mx-auto max-w-xl space-y-4 p-4">
      <h1 className="text-2xl font-bold">{t("notificationsTitle")}</h1>
      <NotificationsScreen items={items} />
    </main>
  );
}
