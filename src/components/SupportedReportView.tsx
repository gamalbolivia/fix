import { STATUS_COLOR } from "@/domain/nearby-view";
import { t } from "@/i18n";
import type { SupportedReport } from "@/server/report-detail";
import { MiniMapClient } from "./MiniMapClient";
import { Timeline } from "./Timeline";

/** Reclamo al que el vecino se sumó con "Me afecta también". */
export function SupportedReportView({ report }: { report: SupportedReport }) {
  return (
    <main className="mx-auto max-w-xl space-y-5 p-4">
      <header className="space-y-2">
        <p className="text-sm">{t("supportedTitle")}</p>
        <h1 className="fix-plate">{report.trackingCode}</h1>
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full border border-black" style={{ background: STATUS_COLOR[report.status] }} />
          {t(`status_${report.status}` as const)} · {report.category}
        </p>
        <p className="text-sm opacity-80">{t("supportsCount").replace("{n}", String(report.supports))}</p>
        {report.area && <p className="text-sm opacity-80">{t("responsibleArea")}: {report.area}</p>}
      </header>
      <Timeline events={report.events} />
      <MiniMapClient point={report.point} />
      <p className="text-sm opacity-80">{t("supportedPrivacy")}</p>
      <a href="/notificaciones" className="fix-btn-secondary">{t("notificationsTitle")}</a>
    </main>
  );
}
