// @vitest-environment jsdom
import { describe, expect, test, vi } from "vitest";
import { markRead, subscribePush, type PushDeps } from "@/lib/push";

const base = (over: Partial<PushDeps> = {}): PushDeps => ({
  supported: () => true,
  permission: () => "default",
  requestPermission: async () => "granted",
  subscribe: async () => ({ endpoint: "https://push.test/abc" }),
  save: vi.fn(async () => {}),
  ...over,
});

describe("subscribePush", () => {
  test("returns false without asking when the browser has no push support", async () => {
    const requestPermission = vi.fn();
    expect(await subscribePush(base({ supported: () => false, requestPermission }))).toBe(false);
    expect(requestPermission).not.toHaveBeenCalled();
  });

  test("returns false and saves nothing when the citizen denies permission", async () => {
    const d = base({ requestPermission: async () => "denied" });
    expect(await subscribePush(d)).toBe(false);
    expect(d.save).not.toHaveBeenCalled();
  });

  test("a previously denied permission is not asked again", async () => {
    const requestPermission = vi.fn();
    expect(await subscribePush(base({ permission: () => "denied", requestPermission }))).toBe(false);
    expect(requestPermission).not.toHaveBeenCalled();
  });

  test("saves the subscription when granted and returns true", async () => {
    const d = base();
    expect(await subscribePush(d)).toBe(true);
    expect(d.save).toHaveBeenCalledWith({ endpoint: "https://push.test/abc" });
  });

  test("push is optional: any failure returns false instead of throwing", async () => {
    expect(await subscribePush(base({ subscribe: async () => { throw new Error("no vapid"); } }))).toBe(false);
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
