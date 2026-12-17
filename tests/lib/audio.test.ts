import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createAudioRecorder, uploadAudio } from "../../src/lib/audio";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const fakeMedia = () => {
  const m = { start: vi.fn(), stop: vi.fn(), state: "inactive" as string };
  m.start.mockImplementation(() => { m.state = "recording"; });
  m.stop.mockImplementation(() => { m.state = "inactive"; });
  return m;
};

test("a voice note longer than 30 s is cut at 30 s", () => {
  const media = fakeMedia();
  const rec = createAudioRecorder({ maxSeconds: 30, media });
  rec.start();
  vi.advanceTimersByTime(29_999);
  expect(media.stop).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(media.stop).toHaveBeenCalledTimes(1);
});

test("stopping early cancels the cut-off so stop runs once", () => {
  const media = fakeMedia();
  const rec = createAudioRecorder({ maxSeconds: 30, media });
  rec.start();
  vi.advanceTimersByTime(5_000);
  rec.stop();
  vi.advanceTimersByTime(60_000);
  expect(media.stop).toHaveBeenCalledTimes(1);
});

test("uploadAudio stores the note under the report folder with its own content type", async () => {
  const upload = vi.fn().mockResolvedValue({ error: null });
  const c = { storage: { from: vi.fn(() => ({ upload })) } };
  const path = await uploadAudio(new Blob(["a"], { type: "audio/webm" }), "rep-9", c as never);
  expect(path).toBe("rep-9/nota.webm");
  expect(upload).toHaveBeenCalledWith(path, expect.any(Blob), { contentType: "audio/webm", upsert: true });
});
