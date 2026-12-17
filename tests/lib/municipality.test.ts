import { describe, expect, test } from "vitest";
import { resolveMunicipality, resolveMunicipalityIn, type Municipality } from "@/lib/municipality";

const square = (x0: number, y0: number, x1: number, y1: number) => [
  { lng: x0, lat: y0 }, { lng: x0, lat: y1 }, { lng: x1, lat: y1 }, { lng: x1, lat: y0 },
];
const uno: Municipality = { id: "m1", name: "Uno", boundary: square(0, 0, 1, 1) };
const dos: Municipality = { id: "m2", name: "Dos", boundary: square(1, 0, 2, 1) }; // comparte el borde lng=1 con Uno

describe("resolveMunicipalityIn", () => {
  test("a point inside the boundary returns that municipality", () => {
    expect(resolveMunicipalityIn({ lat: 0.5, lng: 0.5 }, [uno, dos])?.id).toBe("m1");
    expect(resolveMunicipalityIn({ lat: 0.5, lng: 1.5 }, [uno, dos])?.id).toBe("m2");
  });

  test("a point outside every municipality returns null", () => {
    expect(resolveMunicipalityIn({ lat: 5, lng: 5 }, [uno, dos])).toBeNull();
    expect(resolveMunicipalityIn({ lat: 0.5, lng: 0.5 }, [])).toBeNull();
  });

  test("a point exactly on the border shared by two neighbours belongs to exactly one, whatever the list order", () => {
    const onBorder = { lat: 0.5, lng: 1 };
    const a = resolveMunicipalityIn(onBorder, [uno, dos]);
    const b = resolveMunicipalityIn(onBorder, [dos, uno]);
    expect(a).not.toBeNull();
    expect(a?.id).toBe(b?.id);
  });

  test("every point along the shared border is assigned to one side only", () => {
    for (let lat = 0.05; lat < 1; lat += 0.1) {
      const inUno = resolveMunicipalityIn({ lat, lng: 1 }, [uno]) !== null;
      const inDos = resolveMunicipalityIn({ lat, lng: 1 }, [dos]) !== null;
      expect(inUno !== inDos).toBe(true);
    }
  });
});

describe("resolveMunicipality", () => {
  test("loads the municipalities and resolves the point", async () => {
    expect((await resolveMunicipality({ lat: 0.5, lng: 0.5 }, async () => [uno, dos]))?.name).toBe("Uno");
    expect(await resolveMunicipality({ lat: 9, lng: 9 }, async () => [uno, dos])).toBeNull();
  });
});
