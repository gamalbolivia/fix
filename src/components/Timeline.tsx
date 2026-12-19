import { t } from "@/i18n";
import type { ReportStatus } from "@/domain/status";

export type TimelineEvent = { status: ReportStatus; at: string; note?: string };

const FLOW: ReportStatus[] = ["recibido", "asignado", "en_proceso", "resuelto"];
const fmt = (iso: string) => new Date(iso).toLocaleDateString("es-BO", { day: "numeric", month: "short", timeZone: "America/La_Paz" });

/** Pasos que aún faltan según el último estado (ninguno si ya se cerró). */
export function pendingSteps(last: ReportStatus | undefined): ReportStatus[] {
  if (!last || last === "rechazado" || last === "resuelto") return [];
  return FLOW.slice(FLOW.indexOf(last) + 1);
}

export function Timeline({ events, showPending = true }: { events: TimelineEvent[]; showPending?: boolean }) {
  const ordered = [...events].sort((a, b) => a.at.localeCompare(b.at));
  const pending = showPending ? pendingSteps(ordered.at(-1)?.status) : [];
  return (
    <div className="fix-timeline">
      <ol aria-label={t("progressLabel")} className="space-y-3">
        {ordered.map((e, i) => {
          const current = i === ordered.length - 1;
          return (
            <li key={`${e.status}-${e.at}`} aria-current={current ? "step" : undefined}
              className={`fix-tl-item relative pl-7 ${current ? "font-semibold" : "opacity-90"}`} style={{ animationDelay: `${i * 90}ms` }}>
              <span aria-hidden="true" className={`fix-tl-dot ${e.status === "rechazado" ? "fix-tl-dot-off" : ""} ${current ? "fix-tl-dot-now" : ""}`} />
              {t(`status_${e.status}` as const)} <time dateTime={e.at} className="text-sm font-normal opacity-70">{fmt(e.at)}</time>
              {e.note && <p className="mt-1 text-sm font-normal opacity-90">{e.status === "rechazado" ? `${t("reasonPrefix")} ` : ""}{e.note}</p>}
            </li>
          );
        })}
      </ol>
      {pending.length > 0 && (
        <ol aria-label={t("nextStepsLabel")} className="mt-3 space-y-3">
          {pending.map((s) => (
            <li key={s} className="relative pl-7 opacity-50">
              <span aria-hidden="true" className="fix-tl-dot fix-tl-dot-todo" />
              {t(`status_${s}` as const)}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
