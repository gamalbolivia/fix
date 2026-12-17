"use client";
import { STATUS_COLOR, daysSince, isStale } from "@/domain/nearby-view";
import type { ReportStatus } from "@/domain/status";
import { t } from "@/i18n";
import { SupportButton } from "./SupportButton";

export type NearbyItem = {
  id: string; trackingCode: string; categoryLabel: string; status: ReportStatus; distanceMeters: number; updatedAt?: string;
};

function updatedText(updatedAt: string): string {
  const d = daysSince(updatedAt);
  if (d <= 0) return t("updatedToday");
  return `${t("updatedAgo")} ${d} ${d === 1 ? t("dayWord") : t("daysWord")}`;
}

export function NearbyList({ reports, support }: { reports: NearbyItem[]; support: (id: string) => Promise<void> }) {
  if (!reports.length) return <p>{t("nearbyNone")}</p>;
  return (
    <ul className="space-y-3">
      {reports.map((r) => (
        <li key={r.id} className="fix-card">
          <p className="flex items-center gap-2 font-semibold">
            <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full border border-black" style={{ background: STATUS_COLOR[r.status] }} />
            {r.categoryLabel} · <span>{t(`status_${r.status}` as const)}</span>
          </p>
          <p className="text-sm opacity-80">{r.trackingCode} · {Math.round(r.distanceMeters)} m</p>
          {r.updatedAt && (
            <p className="text-sm opacity-80">
              {updatedText(r.updatedAt)}
              {isStale({ status: r.status, updatedAt: r.updatedAt }) && (
                <span className="ml-2 rounded px-2 py-0.5 text-xs font-bold" style={{ background: "var(--fix-accent)", color: "#111111" }}>{t("staleBadge")}</span>
              )}
            </p>
          )}
          <SupportButton reportId={r.id} support={support} />
        </li>
      ))}
    </ul>
  );
}
