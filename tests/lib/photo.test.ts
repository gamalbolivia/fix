import { describe, expect, test, vi } from "vitest";
import { PhotoError, compressImage, fitWithin, uploadPhoto } from "../../src/lib/photo";

const file = (name: string, type: string, size = 1000) => new File([new Uint8Array(size)], name, { type });
const jpegBlob = () => new Blob(["x"], { type: "image/jpeg" });

describe("fitWithin", () => {
  test("a 4000x3000 image fits in 1600x1200", () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
  });
  test("a portrait 3000x4000 image fits in 1200x1600", () => {
    expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 });
  });
  test("a small image is never upscaled", () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});

describe("compressImage", () => {
  test("outputs a JPEG with the long edge at 1600 and quality 0.8", async () => {
    const encode = vi.fn().mockResolvedValue(jpegBlob());
    const decode = vi.fn().mockResolvedValue({ width: 4000, height: 3000, source: {} });
    const out = await compressImage(file("a.jpg", "image/jpeg"), undefined, { decode, encode });
    expect(out.type).toBe("image/jpeg");
    expect(encode).toHaveBeenCalledWith(expect.anything(), 1600, 1200, 0.8);
  });

  test("a HEIC file with an empty type is still attempted by extension", async () => {
    const decode = vi.fn().mockResolvedValue({ width: 100, height: 100, source: {} });
    await compressImage(file("IMG_0001.HEIC", ""), undefined, { decode, encode: async () => jpegBlob() });
    expect(decode).toHaveBeenCalled();
  });

  test("a file the browser cannot decode is rejected as unsupported", async () => {
    const decode = vi.fn().mockRejectedValue(new Error("decode"));
    await expect(compressImage(file("IMG.heic", "image/heic"), undefined, { decode, encode: async () => jpegBlob() }))
      .rejects.toMatchObject({ name: "PhotoError", code: "unsupported" });
  });

  test("a non-image file is rejected without decoding", async () => {
    const decode = vi.fn();
    await expect(compressImage(file("doc.pdf", "application/pdf"), undefined, { decode, encode: async () => jpegBlob() }))
      .rejects.toBeInstanceOf(PhotoError);
    expect(decode).not.toHaveBeenCalled();
  });

  test("a file over 25 MB is rejected as too_large", async () => {
    const decode = vi.fn();
    await expect(compressImage(file("big.jpg", "image/jpeg", 25 * 1024 * 1024 + 1), undefined, { decode, encode: async () => jpegBlob() }))
      .rejects.toMatchObject({ code: "too_large" });
    expect(decode).not.toHaveBeenCalled();
  });
});

describe("uploadPhoto", () => {
  const client = (error: Error | null = null) => {
    const upload = vi.fn().mockResolvedValue({ error });
    return { upload, c: { storage: { from: vi.fn(() => ({ upload })) } } };
  };
  test("uploads under the report folder as JPEG and returns the path", async () => {
    const { upload, c } = client();
    const path = await uploadPhoto(jpegBlob(), "rep-1", c as never);
    expect(path).toMatch(/^rep-1\/[\w-]+\.jpg$/);
    expect(c.storage.from).toHaveBeenCalledWith("evidence");
    expect(upload).toHaveBeenCalledWith(path, expect.any(Blob), { contentType: "image/jpeg", upsert: false });
  });
  test("a storage error is thrown", async () => {
    const { c } = client(new Error("quota"));
    await expect(uploadPhoto(jpegBlob(), "rep-1", c as never)).rejects.toThrow("quota");
  });
});
