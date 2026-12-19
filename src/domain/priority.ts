import type { ReportStatus } from "./status";

export type PanelSort = "prioridad" | "recientes" | "antiguos";
type Row = { status: ReportStatus; createdAt: string; supports?: number };

const DAY = 86_400_000;
const OPEN: ReportStatus[] = ["recibido", "asignado", "en_proceso"];

/**
 * Puntaje de prioridad para el panel: cada vecino que se suma vale como 3 días de espera.
 * Los cerrados (resuelto o no procede) siempre quedan al final.
 */
export function priorityScore(r: Row, now: number = Date.now()): number {
  if (!OPEN.includes(r.status)) return -1;
  const daysOpen = Math.max(0, (now - Date.parse(r.createdAt)) / DAY);
  return daysOpen + 3 * (r.supports ?? 0);
}

export function sortPanel<T extends Row>(rows: T[], sort: PanelSort, now: number = Date.now()): T[] {
  const copy = [...rows];
  if (sort === "recientes") return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (sort === "antiguos") return copy.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return copy.sort((a, b) => priorityScore(b, now) - priorityScore(a, now) || a.createdAt.localeCompare(b.createdAt));
}

export function daysOpen(r: Row, now: number = Date.now()): number | null {
  return OPEN.includes(r.status) ? Math.floor((now - Date.parse(r.createdAt)) / DAY) : null;
}
