import { describe, expect, it } from "vitest";
import { priorityScore, sortPanel } from "@/domain/priority";

const NOW = Date.parse("2026-12-19T12:00:00Z");
const ago = (d: number) => new Date(NOW - d * 86_400_000).toISOString();

describe("prioridad del panel", () => {
  const rows = [
    { id: "viejo", status: "recibido" as const, createdAt: ago(10), supports: 0 },
    { id: "apoyado", status: "asignado" as const, createdAt: ago(2), supports: 5 },
    { id: "cerrado", status: "resuelto" as const, createdAt: ago(60), supports: 40 },
    { id: "nuevo", status: "recibido" as const, createdAt: ago(1) },
  ];
  it("los apoyos y los días abiertos suben la prioridad; los cerrados van al final", () => {
    expect(sortPanel(rows, "prioridad", NOW).map((r) => r.id)).toEqual(["apoyado", "viejo", "nuevo", "cerrado"]);
    expect(priorityScore(rows[2], NOW)).toBe(-1);
  });
  it("también ordena por fecha", () => {
    expect(sortPanel(rows, "recientes", NOW)[0].id).toBe("nuevo");
    expect(sortPanel(rows, "antiguos", NOW)[0].id).toBe("cerrado");
  });
});
