"use client";
import dynamic from "next/dynamic";
import { useEffect, useState, type ComponentType } from "react";
import type { LatLng } from "@/domain/duplicates";
import { t } from "@/i18n";
import { geocode as defaultGeocode, type GeoResult } from "@/map/geocode";
import type { MapViewProps } from "./MapView";
import { browserGeolocate, useLocationPicker, type Fix } from "./useLocationPicker";

const DefaultMapView = dynamic(() => import("./MapView"), { ssr: false });

type Props = {
  value: LatLng | null;
  /** source "auto": la ubicación llegó sola al abrir (GPS); "user": la persona buscó, tocó el mapa o pidió su ubicación. */
  onChange: (p: LatLng, source?: "auto" | "user") => void;
  geolocate?: () => Promise<Fix>;
  geocodeFn?: (q: string) => Promise<GeoResult[]>;
  MapView?: ComponentType<MapViewProps>;
  /** El vecino ya eligió el punto tocando el mapa: no se pide el GPS al abrir. */
  skipAutoLocate?: boolean;
};

export function LocationPicker({ value, onChange, geolocate = browserGeolocate, geocodeFn = defaultGeocode, MapView = DefaultMapView, skipAutoLocate = false }: Props) {
  const picker = useLocationPicker({ geolocate });
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeoResult[]>([]);
  const { locate, placeManually } = picker;

  useEffect(() => {
    if (skipAutoLocate) return;
    void locate().then((p) => { if (p) onChange(p, "auto"); });
    // Solo al abrir el selector.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (query.trim().length < 3) { setResults([]); return; }
    let live = true;
    geocodeFn(query).then((r) => { if (live) setResults(r); }).catch(() => undefined);
    return () => { live = false; };
  }, [query, geocodeFn]);

  const place = (p: LatLng) => { placeManually(p); onChange(p, "user"); };
  const message =
    picker.status === "locating" ? t("locationLocating")
    : picker.status === "located" ? `${t("locationFound")}${picker.accuracy ? ` (±${Math.round(picker.accuracy)} m)` : ""}`
    : picker.status === "denied" ? t("locationDenied")
    : picker.status === "unavailable" ? t("locationUnavailable")
    : picker.status === "manual" ? t("locationManual") : "";

  return (
    <div className="flex flex-col gap-3">
      <input type="search" role="searchbox" value={query} onChange={(e) => setQuery(e.target.value)}
        placeholder={t("searchPlaceholder")} aria-label={t("searchPlaceholder")}
        className="min-h-12 rounded-xl border px-4 text-base" />
      {results.length > 0 && (
        <ul className="rounded-xl border">
          {results.map((r) => (
            <li key={`${r.lat},${r.lng}`}>
              <button type="button" className="min-h-12 w-full px-4 text-left" onClick={() => { place({ lat: r.lat, lng: r.lng }); setResults([]); }}>{r.label}</button>
            </li>
          ))}
        </ul>
      )}
      <MapView value={value} onPlace={place} />
      <p role="status" aria-live="polite" className="text-sm">{message}</p>
      <button type="button" className="min-h-12 rounded-xl border px-4 font-semibold" onClick={() => void locate().then((p) => p && onChange(p, "user"))}>{t("useMyLocation")}</button>
    </div>
  );
}
