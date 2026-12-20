"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { STATUS_COLOR, isStale } from "@/domain/nearby-view";
import { daysOpen, sortPanel, type PanelSort } from "@/domain/priority";
import { meanResponseHours } from "@/domain/stats";
import type { ReportStatus } from "@/domain/status";
import { t } from "@/i18n";
import { Heatmap } from "./Heatmap";

export type PanelReport = {
  id: string; trackingCode: string; categoryKey: string; categoryLabel: string; areaId: string | null; areaLabel: string;
  status: ReportStatus; lat: number; lng: number; createdAt: string; respondedAt: string | null; contact?: string;
  /** Fecha de la última novedad (último cambio de estado). */
  updatedAt?: string; resolvedAt?: string | null; fixConfirmed?: boolean | null; supports?: number;
};

const PAGE = 50;

const STATUSES: ReportStatus[] = ["recibido", "asignado", "en_proceso", "resuelto", "rechazado"];

export function PanelView({ reports }: { reports: PanelReport[] }) {
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [area, setArea] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<PanelSort>("prioridad");
  const [limit, setLimit] = useState(PAGE);

  const categories = useMemo(() => [...new Map(reports.map((r) => [r.categoryKey, r.categoryLabel])).entries()], [reports]);
  const areas = useMemo(() => [...new Map(reports.filter((r) => r.areaId).map((r) => [r.areaId!, r.areaLabel])).entries()], [reports]);
  const shown = useMemo(
    () => reports.filter((r) => (!status || r.status === status) && (!category || r.categoryKey === category) && (!area || r.areaId === area) &&
      (!search.trim() || `${r.trackingCode} ${r.categoryLabel} ${r.contact ?? ""}`.toLowerCase().includes(search.trim().toLowerCase())),
    ),
    [reports, status, category, area, search],
  );
  const sorted = useMemo(() => sortPanel(shown, sort), [shown, sort]);
  const page = sorted.slice(0, limit);
  const mean = meanResponseHours(shown);
  const points = useMemo(() => shown.map((r) => ({ lat: r.lat, lng: r.lng })), [shown]);

  const select = "block min-h-12 w-full rounded-lg border px-3";
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div><label htmlFor="f-status">{t("filterStatus")}</label>
          <select id="f-status" className={select} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t("filterAll")}</option>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`status_${s}` as const)}</option>)}
          </select></div>
        <div><label htmlFor="f-category">{t("filterCategory")}</label>
          <select id="f-category" className={select} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">{t("filterAll")}</option>
            {categories.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select></div>
        <div><label htmlFor="f-area">{t("filterArea")}</label>
          <select id="f-area" className={select} value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">{t("filterAll")}</option>
            {areas.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_14rem]">
        <div><label htmlFor="f-search">Buscar</label>
          <input id="f-search" type="search" className={select} placeholder="Código, categoría o contacto" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div><label htmlFor="f-sort">{t("panelSort")}</label>
          <select id="f-sort" className={select} value={sort} onChange={(e) => setSort(e.target.value as PanelSort)}>
            <option value="prioridad">{t("sortPrioridad")}</option>
            <option value="recientes">{t("sortRecientes")}</option>
            <option value="antiguos">{t("sortAntiguos")}</option>
          </select></div>
      </div>
      <p><span>{t("meanResponse")}: </span><strong>{mean === null ? "—" : `${Math.round(mean * 10) / 10} h`}</strong></p>
      <Heatmap points={points} />
      {!shown.length ? <p>{t("panelEmpty")}</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead><tr><th>{t("colCode")}</th><th>{t("colCategory")}</th><th>{t("colStatus")}</th><th>{t("colArea")}</th><th>{t("colSupports")}</th><th>{t("colDaysOpen")}</th><th>{t("colCreated")}</th><th>Contacto</th></tr></thead>
            <tbody>
              {page.map((r) => {
                const days = daysOpen(r);
                const stale = r.updatedAt ? isStale({ status: r.status, updatedAt: r.updatedAt }) : false;
                return (
                  <tr key={r.id} className="fix-row border-t border-white/10">
                    <td className="py-2"><Link className="underline" href={`/panel/reclamo/${r.id}`}>{r.trackingCode}</Link></td>
                    <td>{r.categoryLabel}</td>
                    <td><span className="inline-flex items-center gap-2">
                      <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full border border-black" style={{ background: STATUS_COLOR[r.status] }} />
                      {t(`status_${r.status}` as const)}
                      {stale && <span className="fix-chip-warn">{t("staleBadge")}</span>}
                      {r.fixConfirmed === false && <span className="fix-chip-warn">{t("reopenedBadge")}</span>}
                    </span></td>
                    <td>{r.areaLabel}</td><td>{r.supports ?? 0}</td><td>{days ?? "—"}</td>
                    <td>{new Date(r.createdAt).toLocaleDateString("es-BO", { timeZone: "America/La_Paz" })}</td><td>{r.contact ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {sorted.length > limit && (
            <button type="button" className="fix-btn-secondary mt-3 w-full" onClick={() => setLimit((n) => n + PAGE)}>
              {t("showMore").replace("{n}", String(sorted.length - limit))}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
