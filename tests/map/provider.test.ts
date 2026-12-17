import { expect, test } from "vitest";
import { getMapProvider } from "../../src/map/provider";
import { osmPublicProvider } from "../../src/map/osm";

test("default provider is the public OpenStreetMap server with visible attribution", () => {
  expect(getMapProvider({})).toBe(osmPublicProvider);
  expect(osmPublicProvider.attribution).toMatch(/OpenStreetMap/);
});

test("a tile URL in the environment swaps the provider without code changes", () => {
  const p = getMapProvider({ NEXT_PUBLIC_MAP_TILE_URL: "https://tiles.fix.bo/{z}/{x}/{y}.png" });
  expect(p.tileUrl).toBe("https://tiles.fix.bo/{z}/{x}/{y}.png");
  expect(p.attribution).toMatch(/OpenStreetMap/);
});
