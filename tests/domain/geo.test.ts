import { expect, test } from "vitest";
import { parsePgPolygon, pointInPolygon } from "../../src/domain/geo";

test("parsePgPolygon reads Postgres polygon text as lat/lng vertices", () => {
  expect(parsePgPolygon("((-66.3,-17.42),(-66.3,-17.37),(-66.23,-17.37))")).toEqual([
    { lat: -17.42, lng: -66.3 }, { lat: -17.37, lng: -66.3 }, { lat: -17.37, lng: -66.23 },
  ]);
});

test("pointInPolygon is true inside and false outside a rectangle", () => {
  const rect = parsePgPolygon("((-66.300,-17.420),(-66.300,-17.370),(-66.230,-17.370),(-66.230,-17.420))");
  expect(pointInPolygon({ lat: -17.395, lng: -66.265 }, rect)).toBe(true);
  expect(pointInPolygon({ lat: -17.2, lng: -66.265 }, rect)).toBe(false);
});
