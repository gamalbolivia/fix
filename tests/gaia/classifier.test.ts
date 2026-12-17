import { afterEach, describe, expect, test, vi } from "vitest";
import { classifyPhoto, type CategoryOption, type Classifier } from "@/gaia/classifier";

const categories: CategoryOption[] = [
  { key: "bache", label: "Bache" },
  { key: "basura", label: "Basura acumulada" },
];
const photoUrl = "https://example.test/foto.jpg";
const fake = (impl: Classifier["classify"]): Classifier => ({ classify: impl });

afterEach(() => vi.useRealTimers());

describe("classifyPhoto (GAIA)", () => {
  test("returns category, confidence and a Spanish description when confident", async () => {
    const c = fake(async () => ({ categoryKey: "bache", confidence: 0.92, description: "Bache grande en el pavimento" }));
    expect(await classifyPhoto(c, photoUrl, categories)).toEqual({
      categoryKey: "bache", confidence: 0.92, description: "Bache grande en el pavimento",
    });
  });

  test("passes the photo and the available categories to the classifier", async () => {
    const classify = vi.fn<Classifier["classify"]>(async () => ({ categoryKey: "basura", confidence: 0.9, description: "Basura" }));
    await classifyPhoto({ classify }, photoUrl, categories);
    expect(classify).toHaveBeenCalledWith(photoUrl, categories);
  });

  test("confidence below 0.6 asks the citizen to choose by hand", async () => {
    const c = fake(async () => ({ categoryKey: "bache", confidence: 0.59, description: "Quizá un bache" }));
    expect(await classifyPhoto(c, photoUrl, categories)).toEqual({ categoryKey: null });
  });

  test("confidence of exactly 0.6 is accepted", async () => {
    const c = fake(async () => ({ categoryKey: "bache", confidence: 0.6, description: "Bache" }));
    expect((await classifyPhoto(c, photoUrl, categories)).categoryKey).toBe("bache");
  });

  test("a category key the municipality does not offer is never returned", async () => {
    const c = fake(async () => ({ categoryKey: "inventada", confidence: 0.99, description: "?" }));
    expect(await classifyPhoto(c, photoUrl, categories)).toEqual({ categoryKey: null });
  });

  test("a model error does not block the citizen", async () => {
    const c = fake(async () => { throw new Error("503 upstream"); });
    expect(await classifyPhoto(c, photoUrl, categories)).toEqual({ categoryKey: null });
  });

  test("a model slower than 8 seconds is abandoned", async () => {
    vi.useFakeTimers();
    const c = fake(() => new Promise(() => {}));
    const pending = classifyPhoto(c, photoUrl, categories);
    await vi.advanceTimersByTimeAsync(8000);
    expect(await pending).toEqual({ categoryKey: null });
  });
});
