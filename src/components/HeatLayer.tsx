"use client";
import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, TileLayer } from "react-leaflet";
import { getMapProvider } from "@/map/provider";
import type { HeatCell } from "@/domain/stats";

export default function HeatLayer({ cells }: { cells: HeatCell[] }) {
  const provider = getMapProvider({ NEXT_PUBLIC_MAP_TILE_URL: process.env.NEXT_PUBLIC_MAP_TILE_URL });
  const max = Math.max(1, ...cells.map((c) => c.count));
  const center: [number, number] = cells[0] ? [cells[0].lat, cells[0].lng] : [-17.3935, -66.157];
  return (
    <MapContainer center={center} zoom={13} style={{ height: 320, width: "100%" }} aria-label="Mapa de calor de reclamos">
      <TileLayer url={provider.tileUrl} attribution={provider.attribution} />
      {cells.map((c) => (
        <CircleMarker key={`${c.lat}:${c.lng}`} center={[c.lat, c.lng]} radius={8 + 22 * (c.count / max)}
          pathOptions={{ color: "#B42318", fillColor: "#B42318", fillOpacity: 0.25 + 0.5 * (c.count / max) }} />
      ))}
    </MapContainer>
  );
}
