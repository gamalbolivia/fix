import type { ReportStatus } from "./status";

export type MapReport = {
  id: string; trackingCode: string; categoryKey: string; categoryLabel: string; status: ReportStatus;
  lat: number; lng: number; distanceMeters: number; createdAt: string; updatedAt: string; supports?: number;
};
export type StatusGroup = "abiertos" | "cerrados" | "todos";
export type SortKey = "recientes" | "cercanos";

/** Un color por estado; la lista también dice el estado en texto (el color no es lo único que informa). */
export const STATUS_COLOR: Record<ReportStatus, string> = {
  recibido: "#D92D20",
  asignado: "#DC6803",
  en_proceso: "#0B5FFF",
  resuelto: "#067647",
  rechazado: "#667085",
};

const OPEN: ReportStatus[] = ["recibido", "asignado", "en_proceso"];
export const STALE_AFTER_DAYS = 30;

export function daysSince(iso: string, now: Date = new Date()): number {
  return Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
}

/** Abierto y sin novedades hace más de 30 días: se marca para que la alcaldía y los vecinos lo revisen. */
export function isStale(r: Pick<MapReport, "status" | "updatedAt">, now: Date = new Date()): boolean {
  return OPEN.includes(r.status) && daysSince(r.updatedAt, now) > STALE_AFTER_DAYS;
}

export function filterReports(items: MapReport[], f: { group: StatusGroup; categoryKey: string | null }): MapReport[] {
  return items.filter((r) =>
    (f.group === "todos" || (f.group === "abiertos") === OPEN.includes(r.status)) &&
    (f.categoryKey === null || r.categoryKey === f.categoryKey));
}

export function sortReports(items: MapReport[], by: SortKey): MapReport[] {
  const copy = [...items];
  return by === "cercanos"
    ? copy.sort((a, b) => a.distanceMeters - b.distanceMeters)
    : copy.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}
