import type { ReportStatus } from "./status";
import { isStale } from "./nearby-view";

export type DashReport = {
  id: string; status: ReportStatus; categoryLabel: string; areaLabel: string;
  createdAt: string; respondedAt: string | null; updatedAt: string;
  resolvedAt?: string | null; fixConfirmed?: boolean | null; supports?: number;
};
export type Count = { label: string; count: number };
export type Dashboard = {
  total: number; open: number; resolved: number; resolutionRate: number | null; stale: number;
  meanResponseHours: number | null; meanResolutionHours: number | null;
  /** De los resueltos que el vecino respondió, cuántos dijo que sí se arregló. */
  confirmedRate: number | null; reopened: number;
  last7: number; prev7: number;
  daily: { date: string; count: number }[];
  byStatus: { status: ReportStatus; count: number }[];
  byCategory: Count[]; byArea: Count[];
};

const STATUSES: ReportStatus[] = ["recibido", "asignado", "en_proceso", "resuelto", "rechazado"];
const DAY = 86_400_000;
const isOpen = (s: ReportStatus) => s !== "resuelto" && s !== "rechazado";

/** Bolivia (America/La_Paz, UTC-4 sin horario de verano): el día que ve el municipio, no el de UTC. */
export const TIME_ZONE = "America/La_Paz";
const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
export const localDay = (ms: number) => dayFmt.format(new Date(ms));
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function group(rows: DashReport[], key: (r: DashReport) => string): Count[] {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r) || "—", (m.get(key(r) || "—") ?? 0) + 1);
  return [...m].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function buildDashboard(rows: DashReport[], now: number): Dashboard {
  const resolved = rows.filter((r) => r.status === "resuelto").length;
  const hours = rows.filter((r) => r.respondedAt).map((r) => (Date.parse(r.respondedAt!) - Date.parse(r.createdAt)) / 3_600_000);
  const resolution = rows.filter((r) => r.resolvedAt).map((r) => (Date.parse(r.resolvedAt!) - Date.parse(r.createdAt)) / 3_600_000);
  const answered = rows.filter((r) => r.fixConfirmed === true || r.fixConfirmed === false);
  // 30 días calendario de Bolivia que terminan hoy (mediodía para no cruzar medianoche al restar).
  const today = localDay(now);
  const noon = Date.parse(`${today}T12:00:00-04:00`);
  const daily = Array.from({ length: 30 }, (_, i) => ({ date: localDay(noon - (29 - i) * DAY), count: 0 }));
  const slots = new Map(daily.map((d) => [d.date, d]));
  for (const r of rows) {
    const slot = slots.get(localDay(Date.parse(r.createdAt)));
    if (slot) slot.count++;
  }
  const age = (r: DashReport) => now - Date.parse(r.createdAt);
  return {
    total: rows.length,
    open: rows.filter((r) => isOpen(r.status)).length,
    resolved,
    resolutionRate: rows.length ? resolved / rows.length : null,
    stale: rows.filter((r) => isStale({ status: r.status, updatedAt: r.updatedAt }, new Date(now))).length,
    meanResponseHours: mean(hours),
    meanResolutionHours: mean(resolution),
    confirmedRate: answered.length ? answered.filter((r) => r.fixConfirmed).length / answered.length : null,
    reopened: answered.filter((r) => r.fixConfirmed === false).length,
    last7: rows.filter((r) => age(r) < 7 * DAY).length,
    prev7: rows.filter((r) => age(r) >= 7 * DAY && age(r) < 14 * DAY).length,
    daily,
    byStatus: STATUSES.map((status) => ({ status, count: rows.filter((r) => r.status === status).length })),
    byCategory: group(rows, (r) => r.categoryLabel),
    byArea: group(rows, (r) => r.areaLabel),
  };
}
