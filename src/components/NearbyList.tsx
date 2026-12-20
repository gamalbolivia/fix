"use client";
import { useEffect, useRef } from "react";
import { STATUS_COLOR, daysSince, isStale } from "@/domain/nearby-view";
import type { ReportStatus } from "@/domain/status";
import { t } from "@/i18n";
import { SupportButton } from "./SupportButton";

export type NearbyItem = {
  id: string; trackingCode: string; categoryLabel: string; status: ReportStatus; distanceMeters: number; updatedAt?: string; supports?: number;
};

function updatedText(updatedAt: string): string {
  const d = daysSince(updatedAt);
  if (d <= 0) return t("updatedToday");
  return `${t("updatedAgo")} ${d} ${d === 1 ? t("dayWord") : t("daysWord")}`;
}

type Props = {
  reports: NearbyItem[];
  support: (id: string) => Promise<void>;
  /** Reclamo resaltado (tocado en el mapa). */
  selectedId?: string | null;
  /** Ver el reclamo en el mapa. */
  onSelect?: (id: string) => void;
};

export function NearbyList({ reports, support, selectedId, onSelect }: Props) {
  const refs = useRef(new Map<string, HTMLLIElement>());
  useEffect(() => {
    if (!selectedId) return;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    refs.current.get(selectedId)?.scrollIntoView?.({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
  }, [selectedId]);

  if (!reports.length) return <p>{t("nearbyNone")}</p>;
  return (
    <ul className="space-y-3">
      {reports.map((r, i) => (
        <li key={r.id} ref={(el) => { if (el) refs.current.set(r.id, el); else refs.current.delete(r.id); }}
          className={`fix-card fix-enter ${selectedId === r.id ? "fix-card-on" : ""}`} style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
          <p className="flex items-center gap-2 font-semibold">
            <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full border border-black" style={{ background: STATUS_COLOR[r.status] }} />
            {r.categoryLabel} · <span>{t(`status_${r.status}` as const)}</span>
          </p>
          <p className="text-sm opacity-80">
            {r.trackingCode} · {Math.round(r.distanceMeters)} m
            {r.supports ? ` · ${t("supportsCount").replace("{n}", String(r.supports))}` : ""}
          </p>
          {r.updatedAt && (
            <p className="text-sm opacity-80">
              {updatedText(r.updatedAt)}
              {isStale({ status: r.status, updatedAt: r.updatedAt }) && <span className="fix-chip-warn ml-2">{t("staleBadge")}</span>}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-start gap-2">
            <SupportButton reportId={r.id} support={support} />
            {onSelect && (
              <button type="button" className="min-h-12 rounded-lg border border-dashed px-4" onClick={() => onSelect(r.id)}>{t("seeOnMap")}</button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
