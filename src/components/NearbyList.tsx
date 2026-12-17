"use client";
import type { ReportStatus } from "@/domain/status";
import { t } from "@/i18n";
import { SupportButton } from "./SupportButton";

export type NearbyItem = { id: string; trackingCode: string; categoryLabel: string; status: ReportStatus; distanceMeters: number };

export function NearbyList({ reports, support }: { reports: NearbyItem[]; support: (id: string) => Promise<void> }) {
  if (!reports.length) return <p>{t("nearbyNone")}</p>;
  return (
    <ul className="space-y-3">
      {reports.map((r) => (
        <li key={r.id} className="rounded-lg border p-3">
          <p className="font-medium">{r.categoryLabel} · <span>{t(`status_${r.status}` as const)}</span></p>
          <p className="text-sm opacity-70">{r.trackingCode} · {Math.round(r.distanceMeters)} m</p>
          <SupportButton reportId={r.id} support={support} />
        </li>
      ))}
    </ul>
  );
}
