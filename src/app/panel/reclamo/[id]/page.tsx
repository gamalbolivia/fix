import { notFound } from "next/navigation";
import { MiniMapClient } from "@/components/MiniMapClient";
import { PhotoGallery } from "@/components/PhotoGallery";
import { AreaSelectClient, StatusActionsClient } from "@/components/StatusActionsClient";
import { Timeline } from "@/components/Timeline";
import { t } from "@/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { currentStaff } from "@/server/panel-repo";
import { parsePoint, reportEvents, signedPhotos } from "@/server/report-detail";

export default async function PanelReclamoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await createSupabaseServerClient();
  const staff = await currentStaff(db);
  if (!staff) notFound();
  const { data: r, error } = await db.from("reports")
    .select("id, tracking_code, status, description, location, area_id, fix_confirmed, reopen_count, created_at, categories(label_es), report_supports(count)")
    .eq("id", id).maybeSingle();
  if (error) return <main className="p-4"><p role="alert">{t("loadFailed")}</p></main>;
  if (!r) notFound();
  const [events, photos, areasRes, contactRes] = await Promise.all([
    reportEvents(db, id), signedPhotos(db, id),
    db.from("areas").select("id, name").eq("municipality_id", staff.municipalityId).order("name"),
    db.from("report_contacts").select("email, phone").eq("report_id", id).maybeSingle(),
  ]);
  const point = parsePoint(r.location);
  const supports = (r.report_supports as unknown as { count: number }[] | null)?.[0]?.count ?? 0;
  const contact = [contactRes.data?.phone, contactRes.data?.email].filter(Boolean).join(" · ");
  const areas = (areasRes.data ?? []).map((a) => ({ id: a.id as string, label: a.name as string }));
  return (
    <main className="mx-auto max-w-4xl space-y-5 p-4">
      <a href="/panel" className="text-sm underline">← {t("panelTitle")}</a>
      <header className="space-y-1">
        <h1 className="fix-plate">{r.tracking_code as string}</h1>
        <p className="font-semibold">{(r.categories as unknown as { label_es: string } | null)?.label_es}</p>
        <p className="text-sm opacity-80">
          {t("supportsCount").replace("{n}", String(supports))}
          {contact ? ` · ${t("contactShort")}: ${contact}` : ""}
          {Number(r.reopen_count) > 0 ? ` · ${t("reopenedTimes").replace("{n}", String(r.reopen_count))}` : ""}
        </p>
      </header>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-4">
          {r.description && <p>{r.description as string}</p>}
          <PhotoGallery photos={photos} />
          {point && <MiniMapClient point={point} />}
        </div>
        <div className="space-y-5">
          <section className="fix-card space-y-3">
            <h2 className="text-lg font-semibold">{t("changeStatus")}</h2>
            <StatusActionsClient reportId={r.id as string} status={r.status as never} />
          </section>
          <section className="fix-card">
            <AreaSelectClient reportId={r.id as string} areaId={(r.area_id as string | null) ?? null} areas={areas} />
          </section>
          <Timeline events={events} />
        </div>
      </div>
    </main>
  );
}
