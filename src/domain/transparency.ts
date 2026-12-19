export type AreaStat = {
  municipality: string; area: string; total: number; open: number; resolved: number; stale: number;
  confirmed: number; reopened: number; meanResolutionHours: number | null;
};
export type MunicipalityStats = { municipality: string; total: number; resolved: number; open: number; areas: AreaStat[] };

/** Filas de public_area_stats() a números (PostgREST devuelve bigint como texto). */
export function parseAreaStats(rows: Record<string, unknown>[]): AreaStat[] {
  const n = (v: unknown) => Number(v ?? 0);
  return rows.map((r) => ({
    municipality: String(r.municipality ?? ""), area: String(r.area ?? ""),
    total: n(r.total), open: n(r.open), resolved: n(r.resolved), stale: n(r.stale),
    confirmed: n(r.confirmed), reopened: n(r.reopened),
    meanResolutionHours: r.mean_resolution_hours === null || r.mean_resolution_hours === undefined ? null : Number(r.mean_resolution_hours),
  }));
}

export function groupByMunicipality(stats: AreaStat[]): MunicipalityStats[] {
  const map = new Map<string, MunicipalityStats>();
  for (const s of stats) {
    const m = map.get(s.municipality) ?? { municipality: s.municipality, total: 0, resolved: 0, open: 0, areas: [] };
    m.total += s.total; m.resolved += s.resolved; m.open += s.open; m.areas.push(s);
    map.set(s.municipality, m);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

export const pct = (part: number, total: number) => (total ? Math.round((part / total) * 100) : 0);

export function formatHours(h: number | null): string {
  if (h === null) return "—";
  if (h < 48) return `${Math.round(h)} h`;
  return `${Math.round(h / 24)} días`;
}
