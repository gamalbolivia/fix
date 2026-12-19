"use client";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, TileLayer } from "react-leaflet";
import type { LatLng } from "@/domain/duplicates";
import { getMapProvider } from "@/map/provider";

const pin = L.divIcon({
  className: "",
  html: '<div class="fix-pin" style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#FFC400;border:3px solid #111;transform:rotate(-45deg);box-shadow:0 2px 6px rgba(0,0,0,.4)"></div>',
  iconSize: [28, 28], iconAnchor: [14, 28],
});

/** Mapa pequeño, solo para ver dónde está el reclamo. */
export default function MiniMap({ point }: { point: LatLng }) {
  const provider = getMapProvider({ NEXT_PUBLIC_MAP_TILE_URL: process.env.NEXT_PUBLIC_MAP_TILE_URL });
  return (
    <MapContainer center={[point.lat, point.lng]} zoom={17} className="h-48 w-full rounded-xl border-2 border-black"
      dragging={false} scrollWheelZoom={false} doubleClickZoom={false} zoomControl={false} attributionControl>
      <TileLayer url={provider.tileUrl} attribution={provider.attribution} />
      <Marker position={[point.lat, point.lng]} icon={pin} />
    </MapContainer>
  );
}
