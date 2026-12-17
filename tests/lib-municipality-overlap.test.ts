import { describe, expect, it } from "vitest";
import { resolveMunicipalityIn } from "@/lib/municipality";

const box = (a: number, b: number, c: number, d: number) => [
  { lng: a, lat: b }, { lng: a, lat: d }, { lng: c, lat: d }, { lng: c, lat: b },
];

describe("resolveMunicipalityIn con zonas superpuestas", () => {
  const big = { id: "big", name: "A prueba", boundary: box(-70, -23, -57, -9) };
  const small = { id: "small", name: "Z real", boundary: box(-66.3, -17.42, -66.23, -17.37) };
  it("gana el municipio más pequeño", () => {
    expect(resolveMunicipalityIn({ lng: -66.27, lat: -17.4 }, [big, small])?.id).toBe("small");
    expect(resolveMunicipalityIn({ lng: -66.27, lat: -17.4 }, [small, big])?.id).toBe("small");
  });
  it("fuera del pequeño cae en la zona amplia", () => {
    expect(resolveMunicipalityIn({ lng: -63.18, lat: -17.78 }, [big, small])?.id).toBe("big");
  });
});
