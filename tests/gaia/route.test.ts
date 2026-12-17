import { describe, expect, test, vi } from "vitest";
import { handleClassify } from "@/gaia/handler";
import type { CategoryOption, Classifier } from "@/gaia/classifier";

const categories: CategoryOption[] = [{ key: "bache", label: "Bache" }];
const deps = (classify: Classifier["classify"]) => ({ classifier: { classify }, loadCategories: async () => categories });

describe("handleClassify", () => {
  test("rejects a body without an https photoUrl with 400", async () => {
    const r = await handleClassify({ photoUrl: "javascript:alert(1)" }, deps(vi.fn()));
    expect(r.status).toBe(400);
    expect((await handleClassify({}, deps(vi.fn()))).status).toBe(400);
  });

  test("answers 200 with the suggestion", async () => {
    const r = await handleClassify({ photoUrl: "https://x.test/a.jpg" }, deps(async () => ({ categoryKey: "bache", confidence: 0.8, description: "Bache" })));
    expect(r).toEqual({ status: 200, body: { categoryKey: "bache", confidence: 0.8, description: "Bache" } });
  });

  test("answers 200 with categoryKey null when the model fails", async () => {
    const r = await handleClassify({ photoUrl: "https://x.test/a.jpg" }, deps(async () => { throw new Error("boom"); }));
    expect(r).toEqual({ status: 200, body: { categoryKey: null } });
  });
});
