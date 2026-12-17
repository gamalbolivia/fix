import { notFound } from "next/navigation";
import { Timeline } from "@/components/Timeline";
import { t } from "@/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function ReclamoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: report, error } = await supabase.from("reports").select("id, tracking_code, description").eq("id", id).maybeSingle();
  if (error) return <main className="p-4"><p role="alert">{t("loadFailed")}</p></main>;
  if (!report) notFound();
  const { data: events } = await supabase.from("report_events").select("to_status, created_at").eq("report_id", id).order("created_at");
  return (
    <main className="mx-auto max-w-xl space-y-4 p-4">
      <p className="text-sm">{t("trackingCodeLabel")}</p>
      <h1 className="text-2xl font-bold">{report.tracking_code as string}</h1>
      {report.description && <p>{report.description as string}</p>}
      <Timeline events={(events ?? []).map((e) => ({ status: e.to_status as never, at: e.created_at as string }))} />
    </main>
  );
}
