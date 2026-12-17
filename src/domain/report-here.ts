import type { LatLng } from "./duplicates";

/** Punto elegido tocando el mapa (`/reportar?lat=..&lng=..`). Devuelve null si falta o no es válido. */
export function parseReportHere(q: { lat?: string | string[]; lng?: string | string[] }): LatLng | null {
  if (typeof q.lat !== "string" || typeof q.lng !== "string") return null;
  const lat = Number(q.lat);
  const lng = Number(q.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}
