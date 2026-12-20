import { describe, expect, it } from "vitest";
import { formatHours, groupByMunicipality, parseAreaStats, pct } from "@/domain/transparency";

describe("tablero público", () => {
  const stats = parseAreaStats([
    { municipality: "Tiquipaya", area: "Obras", total: "10", open: "4", resolved: "6", stale: "1", confirmed: "3", reopened: "1", mean_resolution_hours: 30 },
    { municipality: "Tiquipaya", area: "Sin asignar", total: "2", open: "2", resolved: "0", stale: "0", confirmed: "0", reopened: "0", mean_resolution_hours: null },
  ]);
  it("convierte cifras y agrupa por municipio", () => {
    const [m] = groupByMunicipality(stats);
    expect(m).toMatchObject({ municipality: "Tiquipaya", total: 12, resolved: 6, open: 6 });
    expect(m.areas).toHaveLength(2);
    expect(stats[1].meanResolutionHours).toBeNull();
  });
  it("porcentajes y horas legibles", () => {
    expect(pct(6, 12)).toBe(50);
    expect(pct(1, 0)).toBe(0);
    expect(formatHours(30)).toBe("30 h");
    expect(formatHours(96)).toBe("4 días");
    expect(formatHours(null)).toBe("—");
  });
});
