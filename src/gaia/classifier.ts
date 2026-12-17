export type CategoryOption = { key: string; label: string };
export type ClassifyResult = { categoryKey: string; confidence: number; description: string };

export interface Classifier {
  classify(photoUrl: string, categories: CategoryOption[]): Promise<ClassifyResult>;
}

/** Sin sugerencia: el ciudadano elige la categoría a mano. */
export type Suggestion = ClassifyResult | { categoryKey: null };

export const MIN_CONFIDENCE = 0.6;
export const CLASSIFY_TIMEOUT_MS = 8000;

const NONE = { categoryKey: null } as const;

/**
 * Pide una sugerencia a GAIA. Nunca lanza ni bloquea: error, demora (>8 s), baja confianza
 * o una categoría que el municipio no ofrece devuelven `{ categoryKey: null }`.
 */
export async function classifyPhoto(
  classifier: Classifier,
  photoUrl: string,
  categories: CategoryOption[],
  { timeoutMs = CLASSIFY_TIMEOUT_MS }: { timeoutMs?: number } = {},
): Promise<Suggestion> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("gaia_timeout")), timeoutMs);
    });
    const result = await Promise.race([classifier.classify(photoUrl, categories), timeout]);
    const offered = categories.some((c) => c.key === result.categoryKey);
    if (!offered || !(result.confidence >= MIN_CONFIDENCE)) return NONE;
    return { categoryKey: result.categoryKey, confidence: result.confidence, description: result.description };
  } catch {
    return NONE;
  } finally {
    clearTimeout(timer);
  }
}
