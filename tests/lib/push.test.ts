// @vitest-environment jsdom
import { describe, expect, test, vi } from "vitest";
import { markRead, pushIsOn, subscribePush, unsubscribePush, type PushDeps } from "@/lib/push";

const base = (over: Partial<PushDeps> = {}): PushDeps => ({
  supported: () => true,
  permission: () => "default",
  requestPermission: async () => "granted",
  subscribe: async () => ({ endpoint: "https://push.test/abc" }),
  save: vi.fn(async () => {}),
  existing: async () => null,
  remove: vi.fn(async () => {}),
  ...over,
});

describe("subscribePush", () => {
  test("says unsupported without asking when the browser has no push support", async () => {
    const requestPermission = vi.fn();
    expect(await subscribePush(base({ supported: () => false, requestPermission }))).toBe("unsupported");
    expect(requestPermission).not.toHaveBeenCalled();
  });

  test("says blocked and saves nothing when the citizen denies permission", async () => {
    const d = base({ requestPermission: async () => "denied" });
    expect(await subscribePush(d)).toBe("blocked");
    expect(d.save).not.toHaveBeenCalled();
  });

  test("closing the prompt without answering is not the same as blocking it", async () => {
    const d = base({ requestPermission: async () => "default" });
    expect(await subscribePush(d)).toBe("dismissed");
    expect(d.save).not.toHaveBeenCalled();
  });

  test("a previously denied permission is not asked again", async () => {
    const requestPermission = vi.fn();
    expect(await subscribePush(base({ permission: () => "denied", requestPermission }))).toBe("blocked");
    expect(requestPermission).not.toHaveBeenCalled();
  });

  test("saves the subscription when granted and says it is on", async () => {
    const d = base();
    expect(await subscribePush(d)).toBe("on");
    expect(d.save).toHaveBeenCalledWith({ endpoint: "https://push.test/abc" });
  });

  test("push is optional: any failure is reported instead of throwing", async () => {
    expect(await subscribePush(base({ subscribe: async () => { throw new Error("no vapid"); } }))).toBe("failed");
  });
});

describe("pushIsOn y unsubscribePush", () => {
  const sub = { endpoint: "https://push.test/abc" };
  test("un teléfono ya suscrito se reconoce y se vuelve a guardar para la sesión actual", async () => {
    const d = base({ permission: () => "granted", existing: async () => sub });
    expect(await pushIsOn(d)).toBe(true);
    expect(d.save).toHaveBeenCalledWith(sub);
  });
  test("sin permiso, sin suscripción o si no se pudo guardar, no dice que está activo", async () => {
    expect(await pushIsOn(base({ existing: async () => sub }))).toBe(false);
    expect(await pushIsOn(base({ permission: () => "granted" }))).toBe(false);
    expect(await pushIsOn(base({ permission: () => "granted", existing: async () => sub, save: async () => { throw new Error("x"); } }))).toBe(false);
  });
  test("desactivar borra la suscripción; si falla, lo dice", async () => {
    const d = base({ existing: async () => sub });
    expect(await unsubscribePush(d)).toBe(true);
    expect(d.remove).toHaveBeenCalledWith(sub);
    expect(await unsubscribePush(base({ existing: async () => sub, remove: async () => { throw new Error("x"); } }))).toBe(false);
  });
});

describe("markRead", () => {
  test("sets read_at on the notification", async () => {
    const eq = vi.fn(async () => ({ error: null }));
    const update = vi.fn(() => ({ eq }));
    const client = { from: vi.fn(() => ({ update })) };
    await markRead("n1", client as never);
    expect(client.from).toHaveBeenCalledWith("notifications");
    expect(update).toHaveBeenCalledWith({ read_at: expect.any(String) });
    expect(eq).toHaveBeenCalledWith("id", "n1");
  });

  test("raises when the database rejects the update", async () => {
    const client = { from: () => ({ update: () => ({ eq: async () => ({ error: { message: "nope" } }) }) }) };
    await expect(markRead("n1", client as never)).rejects.toBeTruthy();
  });
});
