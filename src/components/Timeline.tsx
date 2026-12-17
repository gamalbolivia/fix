import { t } from "@/i18n";
import type { ReportStatus } from "@/domain/status";

export type TimelineEvent = { status: ReportStatus; at: string };

const fmt = (iso: string) => new Date(iso).toLocaleDateString("es-BO", { day: "numeric", month: "short" });

export function Timeline({ events }: { events: TimelineEvent[] }) {
  const ordered = [...events].sort((a, b) => a.at.localeCompare(b.at));
  return (
    <ol aria-label={t("progressLabel")} className="space-y-3 border-l-2 border-current/20 pl-4">
      {ordered.map((e, i) => {
        const current = i === ordered.length - 1;
        return (
          <li key={`${e.status}-${e.at}`} aria-current={current ? "step" : undefined} className={current ? "font-semibold" : "opacity-80"}>
            {t(`status_${e.status}` as const)} <time dateTime={e.at} className="text-sm opacity-70">{fmt(e.at)}</time>
          </li>
        );
      })}
    </ol>
  );
}
