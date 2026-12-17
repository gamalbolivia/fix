import type { LatLng } from "./duplicates";

export function meanResponseHours(rows: { createdAt: string; respondedAt: string | null }[]): number | null {
  const hours = rows.filter((r) => r.respondedAt).map((r) => (Date.parse(r.respondedAt!) - Date.parse(r.createdAt)) / 3_600_000);
  if (!hours.length) return null;
  return hours.reduce((a, b) => a + b, 0) / hours.length;
}

export type HeatCell = LatLng & { count: number };

/** Agrupa puntos en celdas de ~cellMeters para el mapa de calor. Devuelve las más densas primero. */
export function binHeat(points: LatLng[], cellMeters: number): HeatCell[] {
  const dLat = cellMeters / 111_320;
  const cells = new Map<string, { latSum: number; lngSum: number; count: number }>();
  for (const p of points) {
    const dLng = cellMeters / (111_320 * Math.max(Math.cos((p.lat * Math.PI) / 180), 0.01));
    const key = `${Math.floor(p.lat / dLat)}:${Math.floor(p.lng / dLng)}`;
    const c = cells.get(key) ?? { latSum: 0, lngSum: 0, count: 0 };
    c.latSum += p.lat; c.lngSum += p.lng; c.count++;
    cells.set(key, c);
  }
  return [...cells.values()].map((c) => ({ lat: c.latSum / c.count, lng: c.lngSum / c.count, count: c.count })).sort((a, b) => b.count - a.count);
}
