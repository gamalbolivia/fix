"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { meanResponseHours } from "@/domain/stats";
import type { ReportStatus } from "@/domain/status";
import { t } from "@/i18n";
import { Heatmap } from "./Heatmap";

export type PanelReport = {
  id: string; trackingCode: string; categoryKey: string; categoryLabel: string; areaId: string | null; areaLabel: string;
  status: ReportStatus; lat: number; lng: number; createdAt: string; respondedAt: string | null; contact?: string;
};

const STATUSES: ReportStatus[] = ["recibido", "asignado", "en_proceso", "resuelto", "rechazado"];

export function PanelView({ reports }: { reports: PanelReport[] }) {
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [area, setArea] = useState("");
  const [search, setSearch] = useState("");

  const categories = useMemo(() => [...new Map(reports.map((r) => [r.categoryKey, r.categoryLabel])).entries()], [reports]);
  const areas = useMemo(() => [...new Map(reports.filter((r) => r.areaId).map((r) => [r.areaId!, r.areaLabel])).entries()], [reports]);
  const shown = useMemo(
    () => reports.filter((r) => (!status || r.status === status) && (!category || r.categoryKey === category) && (!area || r.areaId === area) &&
      (!search.trim() || `${r.trackingCode} ${r.categoryLabel} ${r.contact ?? ""}`.toLowerCase().includes(search.trim().toLowerCase())),
    ),
    [reports, status, category, area, search],
  );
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
      <div><label htmlFor="f-search">Buscar</label>
        <input id="f-search" type="search" className={select} placeholder="Código, categoría o contacto" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      <p><span>{t("meanResponse")}: </span><strong>{mean === null ? "—" : `${Math.round(mean * 10) / 10} h`}</strong></p>
      <Heatmap points={points} />
      {!shown.length ? <p>{t("panelEmpty")}</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead><tr><th>{t("colCode")}</th><th>{t("colCategory")}</th><th>{t("colStatus")}</th><th>{t("colArea")}</th><th>{t("colCreated")}</th><th>Contacto</th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td><Link className="underline" href={`/panel/reclamo/${r.id}`}>{r.trackingCode}</Link></td>
                  <td>{r.categoryLabel}</td><td>{t(`status_${r.status}` as const)}</td><td>{r.areaLabel}</td><td>{new Date(r.createdAt).toLocaleDateString("es-BO")}</td><td>{r.contact ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
