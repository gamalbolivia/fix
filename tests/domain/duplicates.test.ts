import { describe, expect, test } from "vitest";
import { distanceMeters, findDuplicates, type ExistingReport } from "../../src/domain/duplicates";

const origin = { lat: -17.39, lng: -66.27 };
const at = (dLat: number) => ({ lat: origin.lat + dLat, lng: origin.lng });
const now = new Date("2026-12-16T12:00:00Z");
const existing = (o: Partial<ExistingReport> & { point: ExistingReport["point"] }): ExistingReport => ({
  id: "r", categoryKey: "bache", status: "recibido", createdAt: new Date("2026-12-10T12:00:00Z"), ...o,
});

describe("distanceMeters", () => {
  test("0.00036 degrees of latitude is about 40 m", () => {
    expect(distanceMeters(origin, at(0.00036))).toBeCloseTo(40, 0);
  });
});

describe("findDuplicates", () => {
  const candidate = { categoryKey: "bache", point: origin };
  test("same category at 40 m is a duplicate", () => {
    expect(findDuplicates(candidate, [existing({ point: at(0.00036) })], { now })).toHaveLength(1);
  });
  test("same category at 80 m is not", () => {
    expect(findDuplicates(candidate, [existing({ point: at(0.00072) })], { now })).toHaveLength(0);
  });
  test("different category is not", () => {
    expect(findDuplicates(candidate, [existing({ point: at(0.0001), categoryKey: "basura" })], { now })).toHaveLength(0);
  });
  test("resolved or rejected reports do not count", () => {
    const list = [existing({ point: at(0.0001), status: "resuelto" }), existing({ point: at(0.0001), status: "rechazado" })];
    expect(findDuplicates(candidate, list, { now })).toHaveLength(0);
  });
  test("reports older than 30 days do not count", () => {
    const old = existing({ point: at(0.0001), createdAt: new Date("2026-10-01T12:00:00Z") });
    expect(findDuplicates(candidate, [old], { now })).toHaveLength(0);
  });
  test("closest duplicate comes first", () => {
    const far = existing({ id: "far", point: at(0.0004) });
    const near = existing({ id: "near", point: at(0.0001) });
    expect(findDuplicates(candidate, [far, near], { now }).map((r) => r.id)).toEqual(["near", "far"]);
  });
});
