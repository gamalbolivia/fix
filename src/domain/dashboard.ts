import type { ReportStatus } from "./status";
import { isStale } from "./nearby-view";

export type DashReport = {
  id: string; status: ReportStatus; categoryLabel: string; areaLabel: string;
  createdAt: string; respondedAt: string | null; updatedAt: string;
};
export type Count = { label: string; count: number };
export type Dashboard = {
  total: number; open: number; resolved: number; resolutionRate: number | null; stale: number;
  meanResponseHours: number | null; last7: number; prev7: number;
  daily: { date: string; count: number }[];
  byStatus: { status: ReportStatus; count: number }[];
  byCategory: Count[]; byArea: Count[];
};

const STATUSES: ReportStatus[] = ["recibido", "asignado", "en_proceso", "resuelto", "rechazado"];
const DAY = 86_400_000;
const isOpen = (s: ReportStatus) => s !== "resuelto" && s !== "rechazado";

function group(rows: DashReport[], key: (r: DashReport) => string): Count[] {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r) || "—", (m.get(key(r) || "—") ?? 0) + 1);
  return [...m].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function buildDashboard(rows: DashReport[], now: number): Dashboard {
  const resolved = rows.filter((r) => r.status === "resuelto").length;
  const hours = rows.filter((r) => r.respondedAt).map((r) => (Date.parse(r.respondedAt!) - Date.parse(r.createdAt)) / 3_600_000);
  const dayStart = Math.floor(now / DAY) * DAY;
  const daily = Array.from({ length: 30 }, (_, i) => ({ date: new Date(dayStart - (29 - i) * DAY).toISOString().slice(0, 10), count: 0 }));
  for (const r of rows) {
    const d = new Date(Date.parse(r.createdAt)).toISOString().slice(0, 10);
    const slot = daily.find((x) => x.date === d);
    if (slot) slot.count++;
  }
  const age = (r: DashReport) => now - Date.parse(r.createdAt);
  return {
    total: rows.length,
    open: rows.filter((r) => isOpen(r.status)).length,
    resolved,
    resolutionRate: rows.length ? resolved / rows.length : null,
    stale: rows.filter((r) => isStale({ status: r.status, updatedAt: r.updatedAt }, new Date(now))).length,
    meanResponseHours: hours.length ? hours.reduce((a, b) => a + b, 0) / hours.length : null,
    last7: rows.filter((r) => age(r) < 7 * DAY).length,
    prev7: rows.filter((r) => age(r) >= 7 * DAY && age(r) < 14 * DAY).length,
    daily,
    byStatus: STATUSES.map((status) => ({ status, count: rows.filter((r) => r.status === status).length })),
    byCategory: group(rows, (r) => r.categoryLabel),
    byArea: group(rows, (r) => r.areaLabel),
  };
}
