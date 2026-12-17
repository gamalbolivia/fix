import { z } from "zod";
import { classifyPhoto, type CategoryOption, type Classifier } from "./classifier";

const bodySchema = z.object({
  photoUrl: z.string().url().max(2000).refine((u) => u.startsWith("https://"), "https_only"),
});

export type ClassifyDeps = { classifier: Classifier; loadCategories(): Promise<CategoryOption[]> };

/** Lógica de POST /api/gaia/classify, separada de Next para probarla sin red. */
export async function handleClassify(input: unknown, deps: ClassifyDeps): Promise<{ status: 200 | 400; body: Record<string, unknown> }> {
  const parsed = bodySchema.safeParse(input);
  if (!parsed.success) return { status: 400, body: { error: "invalid" } };
  try {
    const categories = await deps.loadCategories();
    return { status: 200, body: { ...(await classifyPhoto(deps.classifier, parsed.data.photoUrl, categories)) } };
  } catch {
    return { status: 200, body: { categoryKey: null } };
  }
}
