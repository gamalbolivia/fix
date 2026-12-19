"use client";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import type { LatLng } from "@/domain/duplicates";
import { getMapProvider } from "@/map/provider";

export type MapViewProps = { value: LatLng | null; onPlace: (p: LatLng) => void };

const PILOT_CENTER: [number, number] = [-17.395, -66.265];
const pin = L.divIcon({
  className: "",
  html: '<div class="fix-pin" style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#FFC400;border:3px solid #111;transform:rotate(-45deg);box-shadow:0 2px 6px rgba(0,0,0,.4)"></div>',
  iconSize: [28, 28],
  iconAnchor: [14, 28],
});

function Clicks({ onPlace }: { onPlace: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPlace({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}
function Recenter({ value }: { value: LatLng | null }) {
  const map = useMap();
  useEffect(() => { if (value) map.setView([value.lat, value.lng], Math.max(map.getZoom(), 17)); }, [value, map]);
  return null;
}

export default function MapView({ value, onPlace }: MapViewProps) {
  const provider = getMapProvider({ NEXT_PUBLIC_MAP_TILE_URL: process.env.NEXT_PUBLIC_MAP_TILE_URL });
  return (
    <MapContainer center={value ? [value.lat, value.lng] : PILOT_CENTER} zoom={16} className="h-72 w-full rounded-xl" scrollWheelZoom>
      <TileLayer url={provider.tileUrl} attribution={provider.attribution} />
      <Clicks onPlace={onPlace} />
      <Recenter value={value} />
      {value && (
        <Marker key={`${value.lat.toFixed(5)},${value.lng.toFixed(5)}`} position={[value.lat, value.lng]} icon={pin} draggable
          eventHandlers={{ dragend: (e) => { const p = (e.target as L.Marker).getLatLng(); onPlace({ lat: p.lat, lng: p.lng }); } }} />
      )}
    </MapContainer>
  );
}
