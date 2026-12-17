export type GeoResult = { label: string; lat: number; lng: number };

type Sleep = (ms: number, signal?: AbortSignal) => Promise<void>;
type Deps = { fetchFn?: typeof fetch; sleep?: Sleep; now?: () => number; minIntervalMs?: number; debounceMs?: number };

const abortError = () => new DOMException("aborted", "AbortError");

const realSleep: Sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const id = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => { clearTimeout(id); reject(abortError()); });
  });

/**
 * Buscador de direcciones (Nominatim). Cumple su política de uso: máximo una
 * petición por segundo, antirrebote y cancelación de la consulta anterior.
 */
export function createGeocoder(deps: Deps = {}) {
  const fetchFn = deps.fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const sleep = deps.sleep ?? realSleep;
  const now = deps.now ?? (() => Date.now());
  const minIntervalMs = deps.minIntervalMs ?? 1000;
  const debounceMs = deps.debounceMs ?? 400;
  let lastRequestAt = -Infinity;
  let current: AbortController | null = null;

  return async function geocode(query: string, signal?: AbortSignal): Promise<GeoResult[]> {
    current?.abort();
    const controller = new AbortController();
    current = controller;
    signal?.addEventListener("abort", () => controller.abort());
    if (!query.trim()) return [];

    await sleep(debounceMs, controller.signal);
    const wait = Math.max(0, lastRequestAt + minIntervalMs - now());
    if (wait > 0) await sleep(wait, controller.signal);
    if (controller.signal.aborted) throw abortError();

    lastRequestAt = now();
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=bo&accept-language=es&q=${encodeURIComponent(query)}`;
    const res = await fetchFn(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`geocode ${res.status}`);
    const rows = (await res.json()) as { display_name: string; lat: string; lon: string }[];
    return rows.map((r) => ({ label: r.display_name, lat: Number(r.lat), lng: Number(r.lon) }));
  };
}

export const geocode = createGeocoder();
