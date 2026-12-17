import { describe, expect, test } from "vitest";
import { createGeocoder } from "../../src/map/geocode";

function fakeClock() {
  let t = 0;
  return {
    now: () => t,
    sleep: (ms: number, signal?: AbortSignal) =>
      new Promise<void>((resolve, reject) => {
        if (signal?.aborted) return reject(new DOMException("aborted", "AbortError"));
        t += ms;
        resolve();
      }),
  };
}
const okResponse = (body: unknown) => ({ ok: true, json: async () => body }) as Response;

describe("geocode", () => {
  test("geocode throttles to one request per second", async () => {
    const clock = fakeClock();
    const calls: number[] = [];
    const fetchFn = async () => { calls.push(clock.now()); return okResponse([]); };
    const geocode = createGeocoder({ fetchFn: fetchFn as unknown as typeof fetch, ...clock });
    await geocode("av america");
    await geocode("av blanco galindo");
    expect(calls).toHaveLength(2);
    expect(calls[1] - calls[0]).toBeGreaterThanOrEqual(1000);
  });

  test("geocode cancels the previous request when a new query arrives", async () => {
    const clock = fakeClock();
    const signals: AbortSignal[] = [];
    const fetchFn = (_url: string, init?: RequestInit) => {
      signals.push(init!.signal as AbortSignal);
      return new Promise<Response>((_, reject) =>
        init!.signal!.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));
    };
    const geocode = createGeocoder({ fetchFn: fetchFn as unknown as typeof fetch, ...clock });
    const first = geocode("a");
    const second = geocode("b").catch(() => undefined);
    await expect(first).rejects.toMatchObject({ name: "AbortError" });
    void second;
  });

  test("geocode maps Nominatim results to labels and coordinates", async () => {
    const clock = fakeClock();
    const fetchFn = async () => okResponse([{ display_name: "Av. América, Cochabamba", lat: "-17.39", lon: "-66.15" }]);
    const geocode = createGeocoder({ fetchFn: fetchFn as unknown as typeof fetch, ...clock });
    expect(await geocode("america")).toEqual([{ label: "Av. América, Cochabamba", lat: -17.39, lng: -66.15 }]);
  });

  test("geocode returns an empty list for a blank query without calling the network", async () => {
    const clock = fakeClock();
    let called = 0;
    const geocode = createGeocoder({ fetchFn: (async () => { called++; return okResponse([]); }) as unknown as typeof fetch, ...clock });
    expect(await geocode("   ")).toEqual([]);
    expect(called).toBe(0);
  });
});
