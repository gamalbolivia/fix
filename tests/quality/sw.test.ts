import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, test, vi } from "vitest";

type Listener = (e: unknown) => void;

function loadSw() {
  const listeners: Record<string, Listener> = {};
  const put = vi.fn(async () => {});
  const store = new Map<string, unknown>();
  const caches = {
    open: async () => ({ put: (req: unknown, res: unknown) => { store.set(String((req as { url: string }).url), res); return put(); }, addAll: async () => {} }),
    match: async (req: unknown) => store.get(String((req as { url: string }).url)),
    keys: async () => [], delete: async () => true,
  };
  const self = { addEventListener: (n: string, f: Listener) => { listeners[n] = f; }, skipWaiting() {}, clients: { claim() {}, matchAll: async () => [], openWindow: vi.fn(async () => null) }, location: { origin: "https://fix.test" }, registration: { showNotification: vi.fn(async () => {}) } };
  const ctx = vm.createContext({ self, caches, URL, Promise, fetch: undefined as unknown });
  vm.runInContext(readFileSync("public/sw.js", "utf8"), ctx);
  return { listeners, put, store, ctx, self };
}

async function navigate(path: string, { online = true }: { online?: boolean } = {}) {
  const sw = loadSw();
  sw.ctx.fetch = online ? async () => ({ ok: true, clone() { return this; } }) : async () => { throw new Error("offline"); };
  let answer: Promise<unknown> | undefined;
  const req = { method: "GET", mode: "navigate", url: `https://fix.test${path}` };
  sw.listeners.fetch({ request: req, respondWith: (p: Promise<unknown>) => { answer = p; } });
  await answer;
  await new Promise((r) => setTimeout(r, 0));
  return sw;
}

describe("service worker privacy", () => {
  test.each(["/mis-reclamos", "/reclamo/abc", "/panel", "/panel/reclamo/abc", "/notificaciones", "/reportar", "/cerca"])(
    "never stores the private page %s",
    async (path) => { expect((await navigate(path)).put).not.toHaveBeenCalled(); },
  );

  test.each(["/", "/entrar", "/privacidad"])("stores the public page %s for offline start", async (path) => {
    expect((await navigate(path)).put).toHaveBeenCalled();
  });

  test("does not intercept API calls", async () => {
    const sw = loadSw();
    let intercepted = false;
    sw.listeners.fetch({ request: { method: "GET", mode: "cors", url: "https://fix.test/api/reports" }, respondWith: () => { intercepted = true; } });
    expect(intercepted).toBe(false);
  });
});

describe("service worker: avisos", () => {
  test("muestra el aviso con el mensaje recibido", () => {
    const sw = loadSw();
    sw.listeners.push({ data: { json: () => ({ title: "FixMyCity", body: "Tu reclamo cambió", url: "/reclamo/r1" }) }, waitUntil() {} });
    expect(sw.self.registration.showNotification).toHaveBeenCalledWith("FixMyCity", expect.objectContaining({ body: "Tu reclamo cambió", data: { url: "/reclamo/r1" } }));
  });
  test.each([[true, async () => {}], [false, async () => { throw new Error("sin permiso"); }]])("avisa a la página si se pudo mostrar: %s", async (shown, show) => {
    const sw = loadSw();
    const postMessage = vi.fn();
    sw.self.clients.matchAll = (async () => [{ postMessage }]) as never;
    sw.self.registration.showNotification = vi.fn(show);
    let work: Promise<unknown> | undefined;
    sw.listeners.push({ data: { json: () => ({}) }, waitUntil: (p: Promise<unknown>) => { work = p; } });
    await work;
    expect(postMessage).toHaveBeenCalledWith({ type: "push-received", shown });
  });
  test("un aviso ilegible no rompe nada", () => {
    const sw = loadSw();
    sw.listeners.push({ data: { json: () => { throw new Error("x"); } }, waitUntil() {} });
    expect(sw.self.registration.showNotification).toHaveBeenCalled();
  });
  test.each([["/reclamo/r1", "https://fix.test/reclamo/r1"], ["https://otro.test/x", "/notificaciones"]])("al tocar %s abre %s", (url, opened) => {
    const sw = loadSw();
    sw.listeners.notificationclick({ notification: { close() {}, data: { url } }, waitUntil() {} });
    expect(sw.self.clients.openWindow).toHaveBeenCalledWith(opened);
  });
});
