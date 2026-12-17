import { describe, expect, test } from "vitest";
import { routeToArea, type AreaRule } from "../../src/domain/routing";

const rules: AreaRule[] = [
  { municipalityId: "m1", categoryKey: "bache", areaId: "obras" },
  { municipalityId: "m2", categoryKey: "bache", areaId: "otra" },
];

describe("routeToArea", () => {
  test("returns the area configured for the category in that municipality", () => {
    expect(routeToArea("bache", "m1", rules)).toBe("obras");
    expect(routeToArea("bache", "m2", rules)).toBe("otra");
  });
  test("returns null when no rule exists", () => {
    expect(routeToArea("basura", "m1", rules)).toBeNull();
  });
});
