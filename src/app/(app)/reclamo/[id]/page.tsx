import { notFound } from "next/navigation";
import { ConfirmFixClient } from "@/components/ConfirmFixClient";
import { MiniMapClient } from "@/components/MiniMapClient";
import { PhotoGallery } from "@/components/PhotoGallery";
import { ShareCode } from "@/components/ShareCode";
import { SupportedReportView } from "@/components/SupportedReportView";
import { Timeline } from "@/components/Timeline";
import { STATUS_COLOR } from "@/domain/nearby-view";
import type { ReportStatus } from "@/domain/status";
import { t } from "@/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parsePoint, reportEvents, signedPhotos, supportedReport } from "@/server/report-detail";

export default async function ReclamoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: report, error } = await supabase.from("reports")
    .select("id, tracking_code, description, status, location, fix_confirmed, categories(label_es), areas(name)")
    .eq("id", id).maybeSingle();
  if (error) return <main className="p-4"><p role="alert">{t("loadFailed")}</p></main>;
  if (!report) {
    // No es suyo: quizá se sumó con "Me afecta también".
    const supported = await supportedReport(supabase, id).catch(() => undefined);
    if (supported === undefined) return <main className="p-4"><p role="alert">{t("loadFailed")}</p></main>;
    if (!supported) notFound();
    return <SupportedReportView report={supported} />;
  }
  const [events, photos] = await Promise.all([reportEvents(supabase, id), signedPhotos(supabase, id)]);
  const status = report.status as ReportStatus;
  const point = parsePoint(report.location);
  const category = (report.categories as unknown as { label_es: string } | null)?.label_es;
  const area = (report.areas as unknown as { name: string } | null)?.name;
  return (
    <main className="mx-auto max-w-xl space-y-5 p-4">
      <header className="space-y-2">
        <p className="text-sm">{t("trackingCodeLabel")}</p>
        <h1 className="fix-plate">{report.tracking_code as string}</h1>
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full border border-black" style={{ background: STATUS_COLOR[status] }} />
          {t(`status_${status}` as const)}{category ? ` · ${category}` : ""}
        </p>
        {area && <p className="text-sm opacity-80">{t("responsibleArea")}: {area}</p>}
      </header>
      {status === "resuelto" && <ConfirmFixClient reportId={id} answered={(report.fix_confirmed as boolean | null) ?? null} />}
      {report.description && <p>{report.description as string}</p>}
      <PhotoGallery photos={photos} />
      <Timeline events={events} />
      {point && <MiniMapClient point={point} />}
      <ShareCode code={report.tracking_code as string} />
      <a href="/mis-reclamos" className="fix-btn-secondary">{t("myReportsLink")}</a>
    </main>
  );
}
