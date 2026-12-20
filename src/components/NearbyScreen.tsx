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

const NearbyMap = dynamic(() => import("./NearbyMap"), { ssr: false, loading: () => <div className="fix-skeleton h-72 w-full rounded-xl md:h-[70vh]" /> });

/** Centro del municipio piloto, para cuando el teléfono no da la ubicación. */
const PILOT_CENTER: LatLng = { lat: -17.395, lng: -66.265 };

type Row = {
  id: string; tracking_code: string; status: MapReport["status"]; lat: number; lng: number; distance_m: number;
  created_at: string; category_key: string; category_label: string; updated_at: string; supports?: number;
};
type State = { kind: "loading" } | { kind: "ready"; center: LatLng; items: MapReport[]; approximate: boolean } | { kind: "error" };

const LEGEND: MapReport["status"][] = ["recibido", "asignado", "en_proceso", "resuelto", "rechazado"];
const GROUPS: [StatusGroup, Parameters<typeof t>[0]][] = [["abiertos", "groupAbiertos"], ["cerrados", "groupCerrados"], ["todos", "groupTodos"]];

function Skeleton() {
  return (
    <div className="space-y-3" role="status" aria-label={t("loading")}>
      <span className="sr-only">{t("loading")}</span>
      {[0, 1, 2].map((i) => <div key={i} className="fix-skeleton h-24 w-full rounded-xl" />)}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-pressed={on} onClick={onClick} className={`fix-chip ${on ? "fix-chip-on" : ""}`}>{children}</button>;
}

export function NearbyScreen() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [group, setGroup] = useState<StatusGroup>("abiertos");
  const [categoryKey, setCategoryKey] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>("cercanos");
  const [picked, setPicked] = useState<LatLng | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const client = createSupabaseBrowserClient();
    setState({ kind: "loading" });
    (async () => {
      // Sin GPS no dejamos la pantalla vacía: se muestra el municipio y se avisa.
      let here = PILOT_CENTER;
      let approximate = false;
      try { const f = await browserGeolocate(); here = { lat: f.lat, lng: f.lng }; } catch { approximate = true; }
      const { data, error } = await client.rpc("nearby_reports", { lat: here.lat, lng: here.lng, radius_m: approximate ? 8000 : 3000, category_key: null });
      if (error) throw error;
      if (!alive) return;
      setState({
        kind: "ready", center: here, approximate,
        items: ((data ?? []) as Row[]).map((r) => ({
          id: r.id, trackingCode: r.tracking_code, categoryKey: r.category_key, categoryLabel: r.category_label, status: r.status,
          lat: r.lat, lng: r.lng, distanceMeters: r.distance_m, createdAt: r.created_at, updatedAt: r.updated_at, supports: Number(r.supports ?? 0),
        })),
      });
    })().catch(() => { if (alive) setState({ kind: "error" }); });
    return () => { alive = false; };
  }, [attempt]);

  const items = state.kind === "ready" ? state.items : [];
  const categories = useMemo(() => [...new Map(items.map((i) => [i.categoryKey, i.categoryLabel])).entries()], [items]);
  const visible = useMemo(() => sortReports(filterReports(items, { group, categoryKey }), sort), [items, group, categoryKey, sort]);

  if (state.kind === "loading") return <Skeleton />;
  if (state.kind === "error") {
    return (<div className="space-y-3"><p role="alert">{t("loadFailed")}</p><button type="button" className="fix-btn-secondary" onClick={() => setAttempt((n) => n + 1)}>{t("retry")}</button></div>);
  }

  return (
    <div className="space-y-4 md:grid md:grid-cols-[22rem_1fr] md:gap-4 md:space-y-0">
      <div className="space-y-4 md:order-1 md:max-h-[80vh] md:overflow-y-auto md:pr-1">
        {state.approximate && <p role="status" className="fix-card text-sm">{t("nearbyNoGps")}</p>}
        <div role="group" aria-label={t("nearbyFilterStatus")} className="flex flex-wrap gap-2">
          {GROUPS.map(([g, label]) => <Chip key={g} on={group === g} onClick={() => setGroup(g)}>{t(label)}</Chip>)}
        </div>
        {categories.length > 1 && (
          <div role="group" aria-label={t("nearbyFilterCategory")} className="flex flex-wrap gap-2">
            <Chip on={categoryKey === null} onClick={() => setCategoryKey(null)}>{t("allCategories")}</Chip>
            {categories.map(([key, label]) => <Chip key={key} on={categoryKey === key} onClick={() => setCategoryKey(key)}>{label}</Chip>)}
          </div>
        )}
        <label className="block text-sm font-semibold">{t("nearbySort")}
          <select className="min-h-12 w-full rounded-xl border-2 px-3" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="cercanos">{t("sortCercanos")}</option><option value="recientes">{t("sortRecientes")}</option>
          </select>
        </label>
        <NearbyList
          reports={visible.map((r) => ({ id: r.id, trackingCode: r.trackingCode, categoryLabel: r.categoryLabel, status: r.status, distanceMeters: r.distanceMeters, updatedAt: r.updatedAt, supports: r.supports }))}
          support={(id) => supportReport(id, createSupabaseBrowserClient())}
          selectedId={focusId} onSelect={setFocusId} />
      </div>
      <div className="space-y-3 md:order-2">
        <NearbyMap center={state.center} reports={visible} picked={picked} onPick={setPicked} focusId={focusId} onSelect={setFocusId} />
        {picked ? (
          <a className="fix-btn fix-enter" href={`/reportar?lat=${picked.lat.toFixed(6)}&lng=${picked.lng.toFixed(6)}`}>{t("reportHere")}</a>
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
