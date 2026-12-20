import { describe, expect, it } from "vitest";
import { buildDashboard, type DashReport } from "@/domain/dashboard";

const NOW = Date.parse("2026-12-17T12:00:00Z");
const day = (n: number) => new Date(NOW - n * 86_400_000).toISOString();
const r = (o: Partial<DashReport>): DashReport => ({
  id: "x", status: "recibido", categoryLabel: "Bache", areaLabel: "Obras", createdAt: day(1), respondedAt: null, updatedAt: day(1), ...o,
});

describe("buildDashboard", () => {
  const rows = [
    r({ id: "1", status: "resuelto", createdAt: day(2), respondedAt: new Date(NOW - 2 * 86_400_000 + 7_200_000).toISOString() }),
    r({ id: "2", status: "recibido", createdAt: day(40), updatedAt: day(40) }),
    r({ id: "3", status: "en_proceso", categoryLabel: "Basura", areaLabel: "Limpieza", createdAt: day(3) }),
    r({ id: "4", status: "rechazado", createdAt: day(10) }),
  ];
  const d = buildDashboard(rows, NOW);

  it("cuenta totales, abiertos y tasa de resolución", () => {
    expect(d.total).toBe(4);
    expect(d.open).toBe(2);
    expect(d.resolved).toBe(1);
    expect(d.resolutionRate).toBeCloseTo(0.25, 5); // resueltos / total
  });
  it("marca estancados los abiertos sin novedad por más de 30 días", () => {
    expect(d.stale).toBe(1);
  });
  it("calcula el tiempo medio de respuesta en horas", () => {
    expect(d.meanResponseHours).toBeCloseTo(2, 5);
  });
  it("serie diaria de 30 días con ceros", () => {
    expect(d.daily).toHaveLength(30);
    expect(d.daily.reduce((a, b) => a + b.count, 0)).toBe(3); // el de 40 días queda fuera
  });
  it("agrupa por estado, categoría y área, ordenados", () => {
    expect(d.byCategory[0]).toEqual({ label: "Bache", count: 3 });
    expect(d.byArea.find((a) => a.label === "Limpieza")?.count).toBe(1);
    expect(d.byStatus.find((s) => s.status === "recibido")?.count).toBe(1);
  });
  it("compara últimos 7 días contra los 7 previos", () => {
    expect(d.last7).toBe(2);
    expect(d.prev7).toBe(1);
  });
  it("sin datos no falla", () => {
    const e = buildDashboard([], NOW);
    expect(e.total).toBe(0);
    expect(e.resolutionRate).toBeNull();
    expect(e.meanResponseHours).toBeNull();
  });
});

describe("buildDashboard: hora de Bolivia y resolución", () => {
  it("un reclamo de las 21:00 en La Paz cuenta en ese día, no en el siguiente de UTC", () => {
    const now = Date.parse("2026-12-18T15:00:00Z"); // 11:00 en La Paz del 18
    const d = buildDashboard([r({ createdAt: "2026-12-18T01:00:00Z" })], now); // 21:00 del 17 en La Paz
    expect(d.daily.at(-1)?.date).toBe("2026-12-18");
    expect(d.daily.find((x) => x.date === "2026-12-17")?.count).toBe(1);
    expect(d.daily.find((x) => x.date === "2026-12-18")?.count).toBe(0);
  });
  it("tiempo medio de resolución y confirmación del vecino", () => {
    const d = buildDashboard([
      r({ id: "a", status: "resuelto", createdAt: day(3), resolvedAt: new Date(NOW - 3 * 86_400_000 + 10 * 3_600_000).toISOString(), fixConfirmed: true }),
      r({ id: "b", status: "en_proceso", createdAt: day(5), fixConfirmed: false }),
      r({ id: "c", status: "resuelto", createdAt: day(2), resolvedAt: new Date(NOW - 2 * 86_400_000 + 20 * 3_600_000).toISOString() }),
    ], NOW);
    expect(d.meanResolutionHours).toBeCloseTo(15, 5);
    expect(d.confirmedRate).toBeCloseTo(0.5, 5);
    expect(d.reopened).toBe(1);
  });
});
