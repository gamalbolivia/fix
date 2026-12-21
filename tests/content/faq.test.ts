import { describe, expect, test } from "vitest";
import { FAQ } from "../../src/content/faq";

describe("FAQ", () => {
  test("has sections, each with questions and answers", () => {
    expect(FAQ.length).toBeGreaterThanOrEqual(4);
    for (const s of FAQ) {
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.items.length).toBeGreaterThan(0);
      for (const i of s.items) { expect(i.q.trim().endsWith("?")).toBe(true); expect(i.a.length).toBeGreaterThan(20); }
    }
  });
  test("covers the questions people actually ask", () => {
    const all = FAQ.flatMap((s) => s.items.map((i) => i.q.toLowerCase())).join("|");
    for (const topic of ["registr", "sin señal", "públic", "nota de voz", "no se arregl", "no cubre"]) expect(all).toContain(topic);
  });
  test("never promises what FIX cannot do yet (automatic notifications)", () => {
    const text = FAQ.flatMap((s) => s.items.map((i) => i.a)).join(" ").toLowerCase();
    expect(text).not.toContain("te avisaremos");
    expect(text).not.toContain("recibirás una notificación");
  });
  test("explica cómo reabrir un reclamo que no se arregló", () => {
    const item = FAQ.flatMap((s) => s.items).find((i) => i.q.includes("marcó como resuelto"));
    expect(item?.a).toContain("No, sigue igual");
    expect(item?.a).not.toMatch(/no hay un botón/i);
  });
});
