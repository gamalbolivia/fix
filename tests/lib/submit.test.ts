import { describe, expect, test, vi, type Mock } from "vitest";
import { PermanentSubmitError, TransientSubmitError, submitDraft, type SubmitDeps } from "../../src/lib/submit";

const draft = { idempotencyKey: "k-1", categoryKey: "bache", lat: -17.39, lng: -66.27, description: "x", photos: [new Blob(["a"]), new Blob(["b"])], audio: new Blob(["v"], { type: "audio/webm" }) };
const deps = (post: Mock<SubmitDeps["post"]>) => ({
  uploadPhoto: vi.fn(async (_b: Blob, folder: string) => `${folder}/p.jpg`),
  uploadAudio: vi.fn(async (_b: Blob, folder: string) => `${folder}/nota.webm`),
  post,
});

describe("submitDraft", () => {
  test("uploads photos and audio under the idempotency key, then posts their paths", async () => {
    const post = vi.fn<SubmitDeps["post"]>(async () => ({ status: 201, body: { id: "r1", trackingCode: "FIX-AAAAAA" } }));
    const d = deps(post);
    const res = await submitDraft(draft, d);
    expect(d.uploadPhoto).toHaveBeenCalledTimes(2);
    expect(post).toHaveBeenCalledWith(expect.objectContaining({
      idempotencyKey: "k-1", photoPaths: ["k-1/p.jpg", "k-1/p.jpg"], audioPath: "k-1/nota.webm", categoryKey: "bache", lat: -17.39,
    }));
    expect(res).toMatchObject({ id: "r1" });
  });

  test("a 422 is permanent and keeps the server's error code", async () => {
    const post = vi.fn<SubmitDeps["post"]>(async () => ({ status: 422, body: { error: "outside_coverage" } }));
    await expect(submitDraft(draft, deps(post))).rejects.toMatchObject({ name: "PermanentSubmitError", code: "outside_coverage" });
  });

  test("a network failure or a 5xx is transient", async () => {
    await expect(submitDraft(draft, deps(vi.fn<SubmitDeps["post"]>(async () => { throw new TypeError("Failed to fetch"); })))).rejects.toBeInstanceOf(TransientSubmitError);
    await expect(submitDraft(draft, deps(vi.fn<SubmitDeps["post"]>(async () => ({ status: 503, body: {} }))))).rejects.toBeInstanceOf(TransientSubmitError);
  });
  test("a 401 is transient because signing in again fixes it", async () => {
    await expect(submitDraft(draft, deps(vi.fn<SubmitDeps["post"]>(async () => ({ status: 401, body: {} }))))).rejects.toBeInstanceOf(TransientSubmitError);
  });
  void PermanentSubmitError;
});
