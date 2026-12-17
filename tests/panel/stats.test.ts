import { describe, expect, test } from "vitest";
import { binHeat, meanResponseHours } from "@/domain/stats";

describe("meanResponseHours", () => {
  test("averages the time from creation to the first response, ignoring unanswered reports", () => {
    expect(meanResponseHours([
      { createdAt: "2026-12-01T00:00:00Z", respondedAt: "2026-12-01T02:00:00Z" },
      { createdAt: "2026-12-01T00:00:00Z", respondedAt: "2026-12-01T06:00:00Z" },
      { createdAt: "2026-12-01T00:00:00Z", respondedAt: null },
    ])).toBe(4);
  });

  test("is null when nothing has been answered yet", () => {
    expect(meanResponseHours([])).toBeNull();
    expect(meanResponseHours([{ createdAt: "2026-12-01T00:00:00Z", respondedAt: null }])).toBeNull();
  });
});

describe("binHeat", () => {
  test("groups nearby points into one weighted cell and keeps distant ones apart", () => {
    const cells = binHeat([
      { lat: -17.3900, lng: -66.2300 },
      { lat: -17.3901, lng: -66.2301 },
      { lat: -17.3902, lng: -66.2299 },
      { lat: -17.4500, lng: -66.3000 },
    ], 100);
    expect(cells).toHaveLength(2);
    expect(cells[0].count).toBe(3);
    expect(cells[1].count).toBe(1);
    expect(cells[0].lat).toBeCloseTo(-17.39, 2);
  });

  test("no points, no cells", () => {
    expect(binHeat([], 100)).toEqual([]);
  });
});
