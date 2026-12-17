import type { LatLng } from "./duplicates";

/** Lee el texto de un `polygon` de Postgres: "((lng,lat),(lng,lat),...)". */
export function parsePgPolygon(text: string): LatLng[] {
  const pairs = [...text.matchAll(/\(\s*(-?[\d.]+(?:e[-+]?\d+)?)\s*,\s*(-?[\d.]+(?:e[-+]?\d+)?)\s*\)/gi)];
  return pairs.map((m) => ({ lng: Number(m[1]), lat: Number(m[2]) }));
}

/** Punto dentro de polígono (trazado de rayo). */
export function pointInPolygon(p: LatLng, poly: LatLng[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    const crosses = a.lat > p.lat !== b.lat > p.lat && p.lng < ((b.lng - a.lng) * (p.lat - a.lat)) / (b.lat - a.lat) + a.lng;
    if (crosses) inside = !inside;
  }
  return inside;
}
