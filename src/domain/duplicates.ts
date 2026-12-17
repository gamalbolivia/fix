import type { ReportStatus } from "./status";

export type LatLng = { lat: number; lng: number };
export type ExistingReport = {
  id: string;
  categoryKey: string;
  point: LatLng;
  status: ReportStatus;
  createdAt: Date;
};

const EARTH_RADIUS_M = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

export function distanceMeters(a: LatLng, b: LatLng): number {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export function findDuplicates(
  candidate: { categoryKey: string; point: LatLng },
  existing: ExistingReport[],
  opts: { radiusM?: number; days?: number; now?: Date } = {},
): ExistingReport[] {
  const { radiusM = 50, days = 30, now = new Date() } = opts;
  const oldest = now.getTime() - days * 86_400_000;
  return existing
    .filter((r) => r.categoryKey === candidate.categoryKey)
    .filter((r) => r.status !== "resuelto" && r.status !== "rechazado")
    .filter((r) => r.createdAt.getTime() >= oldest)
    .map((r) => ({ r, d: distanceMeters(candidate.point, r.point) }))
    .filter(({ d }) => d <= radiusM)
    .sort((x, y) => x.d - y.d)
    .map(({ r }) => r);
}
