import { notFound } from "next/navigation";
import { StatusActionsClient } from "@/components/StatusActionsClient";
import { Timeline } from "@/components/Timeline";
import { t } from "@/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { currentStaff } from "@/server/panel-repo";

export default async function PanelReclamoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await createSupabaseServerClient();
  if (!(await currentStaff(db))) notFound();
  const { data: r, error } = await db.from("reports").select("id, tracking_code, status, description").eq("id", id).maybeSingle();
  if (error) return <main className="p-4"><p role="alert">{t("loadFailed")}</p></main>;
  if (!r) notFound();
  const { data: events } = await db.from("report_events").select("to_status, created_at").eq("report_id", id).order("created_at");
  return (
    <main className="mx-auto max-w-xl space-y-4 p-4">
      <h1 className="text-2xl font-bold">{r.tracking_code as string}</h1>
      {r.description && <p>{r.description as string}</p>}
      <Timeline events={(events ?? []).map((e) => ({ status: e.to_status as never, at: e.created_at as string }))} />
      <h2 className="text-lg font-semibold">{t("changeStatus")}</h2>
      <StatusActionsClient reportId={r.id as string} status={r.status as never} />
    </main>
  );
}
