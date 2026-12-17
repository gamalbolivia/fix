"use client";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import type { LatLng } from "@/domain/duplicates";
import { STATUS_COLOR, type MapReport } from "@/domain/nearby-view";
import { getMapProvider } from "@/map/provider";

export type NearbyMapProps = { center: LatLng; reports: MapReport[]; picked: LatLng | null; onPick: (p: LatLng) => void };

const pickIcon = L.divIcon({
  className: "",
  html: '<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#FFC400;border:3px solid #111;transform:rotate(-45deg);box-shadow:0 2px 6px rgba(0,0,0,.4)"></div>',
  iconSize: [28, 28], iconAnchor: [14, 28],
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

export default function NearbyMap({ center, reports, picked, onPick }: NearbyMapProps) {
  const provider = getMapProvider({ NEXT_PUBLIC_MAP_TILE_URL: process.env.NEXT_PUBLIC_MAP_TILE_URL });
  return (
    <MapContainer center={[center.lat, center.lng]} zoom={16} className="h-72 w-full rounded-xl md:h-[70vh]" scrollWheelZoom>
      <TileLayer url={provider.tileUrl} attribution={provider.attribution} />
      <Clicks onPick={onPick} />
      <Recenter center={center} />
      {reports.map((r) => (
        <CircleMarker key={r.id} center={[r.lat, r.lng]} radius={10}
          pathOptions={{ color: "#111111", weight: 2, fillColor: STATUS_COLOR[r.status], fillOpacity: 1 }} />
      ))}
      {picked && <Marker position={[picked.lat, picked.lng]} icon={pickIcon} />}
    </MapContainer>
  );
}
