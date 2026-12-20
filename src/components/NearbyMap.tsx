"use client";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useState } from "react";
import { CircleMarker, MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import Supercluster from "supercluster";
import type { LatLng } from "@/domain/duplicates";
import { STATUS_COLOR, type MapReport } from "@/domain/nearby-view";
import { getMapProvider } from "@/map/provider";

export type NearbyMapProps = {
  center: LatLng; reports: MapReport[]; picked: LatLng | null; onPick: (p: LatLng) => void;
  /** Reclamo resaltado (desde la lista); el mapa vuela hasta él. */
  focusId?: string | null;
  onSelect?: (id: string) => void;
};

const pickIcon = L.divIcon({
  className: "",
  html: '<div class="fix-pin" style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#FFC400;border:3px solid #111;transform:rotate(-45deg);box-shadow:0 2px 6px rgba(0,0,0,.4)"></div>',
  iconSize: [28, 28], iconAnchor: [14, 28],
});

const clusterIcon = (n: number) => L.divIcon({
  className: "",
  html: `<div class="fix-cluster">${n}</div>`,
  iconSize: [40, 40], iconAnchor: [20, 20],
});

function Clicks({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}
function Recenter({ center }: { center: LatLng }) {
  const map = useMap();
  useEffect(() => { map.setView([center.lat, center.lng], Math.max(map.getZoom(), 16)); }, [center, map]);
  return null;
}
function FlyTo({ target }: { target: LatLng | null }) {
  const map = useMap();
  useEffect(() => {
    if (!target) return;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 17), { animate: !reduce, duration: 0.6 });
  }, [target, map]);
  return null;
}

/** Agrupa los puntos cercanos según el zoom para que el mapa no se sature. */
function Clusters({ reports, focusId, onSelect }: { reports: MapReport[]; focusId?: string | null; onSelect?: (id: string) => void }) {
  const map = useMap();
  const [view, setView] = useState(() => ({ zoom: map.getZoom(), bounds: map.getBounds() }));
  useMapEvents({ moveend: () => setView({ zoom: map.getZoom(), bounds: map.getBounds() }) });
  const index = useMemo(() => {
    const sc = new Supercluster<{ id: string }>({ radius: 50, maxZoom: 17 });
    sc.load(reports.map((r) => ({ type: "Feature", properties: { id: r.id }, geometry: { type: "Point", coordinates: [r.lng, r.lat] } })));
    return sc;
  }, [reports]);
  const byId = useMemo(() => new Map(reports.map((r) => [r.id, r])), [reports]);
  const b = view.bounds;
  const features = index.getClusters([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], Math.round(view.zoom));
  return (
    <>
      {features.map((f) => {
        const [lng, lat] = f.geometry.coordinates;
        const props = f.properties as { cluster?: boolean; cluster_id?: number; point_count?: number; id?: string };
        if (props.cluster) {
          return (
            <Marker key={`c-${props.cluster_id}`} position={[lat, lng]} icon={clusterIcon(props.point_count ?? 0)}
              eventHandlers={{ click: () => map.flyTo([lat, lng], Math.min(index.getClusterExpansionZoom(props.cluster_id!), 18)) }} />
          );
        }
        const r = byId.get(props.id!);
        if (!r) return null;
        const focused = r.id === focusId;
        return (
          <CircleMarker key={r.id} center={[r.lat, r.lng]} radius={focused ? 14 : 10}
            eventHandlers={{ click: (e) => { L.DomEvent.stopPropagation(e); onSelect?.(r.id); } }}
            pathOptions={{ color: focused ? "#FFC400" : "#111111", weight: focused ? 4 : 2, fillColor: STATUS_COLOR[r.status], fillOpacity: 1 }} />
        );
      })}
    </>
  );
}

export default function NearbyMap({ center, reports, picked, onPick, focusId, onSelect }: NearbyMapProps) {
  const provider = getMapProvider({ NEXT_PUBLIC_MAP_TILE_URL: process.env.NEXT_PUBLIC_MAP_TILE_URL });
  const focused = focusId ? reports.find((r) => r.id === focusId) ?? null : null;
  const target = useMemo(() => (focused ? { lat: focused.lat, lng: focused.lng } : null), [focused]);
  return (
    <MapContainer center={[center.lat, center.lng]} zoom={16} className="h-72 w-full rounded-xl md:h-[70vh]" scrollWheelZoom>
      <TileLayer url={provider.tileUrl} attribution={provider.attribution} />
      <Clicks onPick={onPick} />
      <Recenter center={center} />
      <FlyTo target={target} />
      <Clusters reports={reports} focusId={focusId} onSelect={onSelect} />
      {picked && <Marker key={`${picked.lat},${picked.lng}`} position={[picked.lat, picked.lng]} icon={pickIcon} />}
    </MapContainer>
  );
}
