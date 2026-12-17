import { describe, expect, test } from "vitest";
import { STATUS_COLOR, daysSince, filterReports, isStale, sortReports, type MapReport } from "../../src/domain/nearby-view";

const now = new Date("2026-12-17T12:00:00Z");
const r = (o: Partial<MapReport>): MapReport => ({
  id: "x", trackingCode: "FIX-1", categoryKey: "bache", categoryLabel: "Bache", status: "recibido", lat: 0, lng: 0,
  distanceMeters: 100, createdAt: "2026-12-10T00:00:00Z", updatedAt: "2026-12-10T00:00:00Z", ...o,
});

describe("pins", () => {
  test("every status has its own color", () => {
    expect(new Set(Object.values(STATUS_COLOR)).size).toBe(5);
  });
});

describe("stale reports", () => {
  test("daysSince counts whole days", () => expect(daysSince("2026-12-10T12:00:00Z", now)).toBe(7));
  test("an open report with no news for more than 30 days is stale", () => {
    expect(isStale(r({ status: "asignado", updatedAt: "2026-11-01T00:00:00Z" }), now)).toBe(true);
    expect(isStale(r({ status: "asignado", updatedAt: "2026-12-01T00:00:00Z" }), now)).toBe(false);
  });
  test("a closed report is never stale", () => {
    expect(isStale(r({ status: "resuelto", updatedAt: "2026-01-01T00:00:00Z" }), now)).toBe(false);
    expect(isStale(r({ status: "rechazado", updatedAt: "2026-01-01T00:00:00Z" }), now)).toBe(false);
  });
});

describe("filters and order", () => {
  const items = [
    r({ id: "a", status: "recibido", categoryKey: "bache", distanceMeters: 300, createdAt: "2026-12-01T00:00:00Z" }),
    r({ id: "b", status: "resuelto", categoryKey: "basura", distanceMeters: 50, createdAt: "2026-12-05T00:00:00Z" }),
    r({ id: "c", status: "en_proceso", categoryKey: "basura", distanceMeters: 120, createdAt: "2026-12-09T00:00:00Z" }),
    r({ id: "d", status: "rechazado", categoryKey: "bache", distanceMeters: 10, createdAt: "2026-12-12T00:00:00Z" }),
  ];
  const ids = (l: MapReport[]) => l.map((i) => i.id);
  test("open shows received, assigned and in progress", () => expect(ids(filterReports(items, { group: "abiertos", categoryKey: null }))).toEqual(["a", "c"]));
  test("closed shows resolved and rejected", () => expect(ids(filterReports(items, { group: "cerrados", categoryKey: null }))).toEqual(["b", "d"]));
  test("all shows everything; category narrows it", () => {
    expect(filterReports(items, { group: "todos", categoryKey: null })).toHaveLength(4);
    expect(ids(filterReports(items, { group: "todos", categoryKey: "basura" }))).toEqual(["b", "c"]);
  });
  test("newest first or nearest first", () => {
    expect(ids(sortReports(items, "recientes"))).toEqual(["d", "c", "b", "a"]);
    expect(ids(sortReports(items, "cercanos"))).toEqual(["d", "b", "c", "a"]);
  });
  test("sorting does not mutate the input", () => {
    const copy = ids(items);
    sortReports(items, "recientes");
    expect(ids(items)).toEqual(copy);
  });
});
