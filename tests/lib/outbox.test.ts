import "fake-indexeddb/auto";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { clearOutbox, enqueueReport, flushOutbox, outboxSize, type ReportDraft } from "../../src/lib/outbox";
import { PermanentSubmitError, TransientSubmitError } from "../../src/lib/submit";

const draft = (n: number): ReportDraft => ({
  idempotencyKey: `key-${n}`, categoryKey: "bache", lat: -17.39, lng: -66.27, photos: [new Blob([`p${n}`], { type: "image/jpeg" })],
});
beforeEach(async () => { await clearOutbox(); });

describe("outbox", () => {
  test("flush sends in order and empties the queue", async () => {
    for (const n of [1, 2, 3]) await enqueueReport(draft(n));
    const order: string[] = [];
    const res = await flushOutbox(async (d) => { order.push(d.idempotencyKey); });
    expect(order).toEqual(["key-1", "key-2", "key-3"]);
    expect(res).toEqual({ sent: 3, failed: 0 });
    expect(await outboxSize()).toBe(0);
  });

  test("a transient failure stays in the queue while the others are sent", async () => {
    for (const n of [1, 2, 3]) await enqueueReport(draft(n));
    const res = await flushOutbox(async (d) => { if (d.idempotencyKey === "key-2") throw new TransientSubmitError("net"); });
    expect(res).toEqual({ sent: 2, failed: 1 });
    expect(await outboxSize()).toBe(1);
  });

  test("a permanent failure is dropped so it is not retried forever", async () => {
    await enqueueReport(draft(1));
    const res = await flushOutbox(async () => { throw new PermanentSubmitError("outside_coverage"); });
    expect(res).toEqual({ sent: 0, failed: 1 });
    expect(await outboxSize()).toBe(0);
  });

  test("queueing the same idempotencyKey twice keeps a single entry", async () => {
    await enqueueReport(draft(1));
    await enqueueReport(draft(1));
    expect(await outboxSize()).toBe(1);
  });

  test("two flushes at once never send the same report twice", async () => {
    await enqueueReport(draft(1));
    const send = vi.fn(async () => { await new Promise((r) => setTimeout(r, 20)); });
    const [a, b] = await Promise.all([flushOutbox(send), flushOutbox(send)]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(a.sent + b.sent).toBe(1);
  });

  test("an empty queue flushes to zero", async () => {
    expect(await flushOutbox(async () => {})).toEqual({ sent: 0, failed: 0 });
  });
});
