import { expect, test, vi } from "vitest";
import { attachOutboxFlush } from "../../src/lib/flush";

test("the outbox flushes when the browser comes online and when the service worker asks", () => {
  const win = new EventTarget();
  const sw = new EventTarget();
  const flush = vi.fn();
  const detach = attachOutboxFlush(win, sw, flush);
  win.dispatchEvent(new Event("online"));
  sw.dispatchEvent(Object.assign(new Event("message"), { data: { type: "flush" } }));
  sw.dispatchEvent(Object.assign(new Event("message"), { data: { type: "other" } }));
  expect(flush).toHaveBeenCalledTimes(2);
  detach();
  win.dispatchEvent(new Event("online"));
  expect(flush).toHaveBeenCalledTimes(2);
});
