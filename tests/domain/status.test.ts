import { describe, expect, test } from "vitest";
import { canTransition, nextStatuses } from "../../src/domain/status";

describe("status machine", () => {
  test("recibido to asignado is valid", () => {
    expect(canTransition("recibido", "asignado")).toBe(true);
  });
  test("resuelto to en_proceso is invalid", () => {
    expect(canTransition("resuelto", "en_proceso")).toBe(false);
  });
  test("resuelto and rechazado are terminal", () => {
    expect(nextStatuses("resuelto")).toEqual([]);
    expect(nextStatuses("rechazado")).toEqual([]);
  });
  test("recibido can go to asignado or rechazado", () => {
    expect(nextStatuses("recibido")).toEqual(expect.arrayContaining(["asignado", "rechazado"]));
  });
  test("a status cannot transition to itself", () => {
    expect(canTransition("en_proceso", "en_proceso")).toBe(false);
  });
});
