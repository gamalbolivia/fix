"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { LatLng } from "@/domain/duplicates";
import { STATUS_COLOR, filterReports, sortReports, type MapReport, type SortKey, type StatusGroup } from "@/domain/nearby-view";
import { t } from "@/i18n";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { supportReport } from "@/lib/support";
import { browserGeolocate } from "./useLocationPicker";
import { NearbyList } from "./NearbyList";

const NearbyMap = dynamic(() => import("./NearbyMap"), { ssr: false });

type Row = {
  id: string; tracking_code: string; status: MapReport["status"]; lat: number; lng: number; distance_m: number;
  created_at: string; category_key: string; category_label: string; updated_at: string;
};
type State = { kind: "loading" } | { kind: "ready"; center: LatLng; items: MapReport[] } | { kind: "error" };

const LEGEND: MapReport["status"][] = ["recibido", "asignado", "en_proceso", "resuelto", "rechazado"];

export function NearbyScreen() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [group, setGroup] = useState<StatusGroup>("abiertos");
  const [categoryKey, setCategoryKey] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>("cercanos");
  const [picked, setPicked] = useState<LatLng | null>(null);

  useEffect(() => {
    let alive = true;
    const client = createSupabaseBrowserClient();
    setState({ kind: "loading" });
    (async () => {
      const here = await browserGeolocate();
      const { data, error } = await client.rpc("nearby_reports", { lat: here.lat, lng: here.lng, radius_m: 3000, category_key: null });
      if (error) throw error;
      if (!alive) return;
      setState({
        kind: "ready", center: { lat: here.lat, lng: here.lng },
        items: ((data ?? []) as Row[]).map((r) => ({
          id: r.id, trackingCode: r.tracking_code, categoryKey: r.category_key, categoryLabel: r.category_label, status: r.status,
          lat: r.lat, lng: r.lng, distanceMeters: r.distance_m, createdAt: r.created_at, updatedAt: r.updated_at,
        })),
      });
    })().catch(() => { if (alive) setState({ kind: "error" }); });
    return () => { alive = false; };
  }, [attempt]);

  const items = state.kind === "ready" ? state.items : [];
  const categories = useMemo(() => [...new Map(items.map((i) => [i.categoryKey, i.categoryLabel])).entries()], [items]);
  const visible = useMemo(() => sortReports(filterReports(items, { group, categoryKey }), sort), [items, group, categoryKey, sort]);

  if (state.kind === "loading") return <p role="status">{t("loading")}</p>;
  if (state.kind === "error") {
    return (<div><p role="alert">{t("loadFailed")}</p><button type="button" className="fix-btn-secondary" onClick={() => setAttempt((n) => n + 1)}>{t("retry")}</button></div>);
  }

  const select = "min-h-12 w-full rounded-xl border-2 px-3";
  return (
    <div className="space-y-4 md:grid md:grid-cols-[22rem_1fr] md:gap-4 md:space-y-0">
      <div className="space-y-4 md:order-1 md:max-h-[80vh] md:overflow-y-auto">
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-semibold">{t("nearbyFilterStatus")}
            <select className={select} value={group} onChange={(e) => setGroup(e.target.value as StatusGroup)}>
              <option value="abiertos">{t("groupAbiertos")}</option><option value="cerrados">{t("groupCerrados")}</option><option value="todos">{t("groupTodos")}</option>
            </select>
          </label>
          <label className="text-sm font-semibold">{t("nearbyFilterCategory")}
            <select className={select} value={categoryKey ?? ""} onChange={(e) => setCategoryKey(e.target.value || null)}>
              <option value="">{t("allCategories")}</option>
              {categories.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <label className="col-span-2 text-sm font-semibold">{t("nearbySort")}
            <select className={select} value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="cercanos">{t("sortCercanos")}</option><option value="recientes">{t("sortRecientes")}</option>
            </select>
          </label>
        </div>
        <NearbyList
          reports={visible.map((r) => ({ id: r.id, trackingCode: r.trackingCode, categoryLabel: r.categoryLabel, status: r.status, distanceMeters: r.distanceMeters, updatedAt: r.updatedAt }))}
          support={(id) => supportReport(id, createSupabaseBrowserClient())} />
      </div>
      <div className="space-y-3 md:order-2">
        <NearbyMap center={state.center} reports={visible} picked={picked} onPick={setPicked} />
        {picked ? (
          <a className="fix-btn" href={`/reportar?lat=${picked.lat.toFixed(6)}&lng=${picked.lng.toFixed(6)}`}>{t("reportHere")}</a>
        ) : (
          <p className="text-sm">{t("mapTapHint")}</p>
        )}
        <ul aria-label={t("legendTitle")} className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {LEGEND.map((s) => (
            <li key={s} className="flex items-center gap-1">
              <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full border border-black" style={{ background: STATUS_COLOR[s] }} />{t(`status_${s}` as const)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
