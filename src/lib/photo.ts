export type PhotoErrorCode = "unsupported" | "too_large";

export class PhotoError extends Error {
  code: PhotoErrorCode;
  constructor(code: PhotoErrorCode) {
    super(code);
    this.name = "PhotoError";
    this.code = code;
  }
}

export const MAX_PHOTO_BYTES = 25 * 1024 * 1024;

export function fitWithin(width: number, height: number, maxEdge: number): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

type Decoded = { width: number; height: number; source: unknown };
export type PhotoDeps = {
  decode(file: File): Promise<Decoded>;
  encode(source: unknown, width: number, height: number, quality: number): Promise<Blob>;
};

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i;
const looksLikeImage = (f: File) => f.type.startsWith("image/") || (f.type === "" && IMAGE_EXT.test(f.name));

const browserDeps: PhotoDeps = {
  async decode(file) {
    const bmp = await createImageBitmap(file);
    return { width: bmp.width, height: bmp.height, source: bmp };
  },
  async encode(source, width, height, quality) {
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext("2d")!.drawImage(source as ImageBitmap, 0, 0, width, height);
    return canvas.convertToBlob({ type: "image/jpeg", quality });
  },
};

export async function compressImage(
  file: File,
  opts: { maxEdge?: number; quality?: number } = {},
  deps: PhotoDeps = browserDeps,
): Promise<Blob> {
  const { maxEdge = 1600, quality = 0.8 } = opts;
  if (file.size > MAX_PHOTO_BYTES) throw new PhotoError("too_large");
  if (!looksLikeImage(file)) throw new PhotoError("unsupported");
  let decoded: Decoded;
  try {
    decoded = await deps.decode(file);
  } catch {
    throw new PhotoError("unsupported");
  }
  const { width, height } = fitWithin(decoded.width, decoded.height, maxEdge);
  return deps.encode(decoded.source, width, height, quality);
}

export type StorageClient = {
  storage: {
    from(bucket: string): {
      upload(path: string, body: Blob, opts: { contentType: string; upsert: boolean }): Promise<{ error: Error | null }>;
    };
  };
};

export const EVIDENCE_BUCKET = "evidence";

export async function uploadPhoto(blob: Blob, reportId: string, client: StorageClient): Promise<string> {
  const path = `${reportId}/${crypto.randomUUID()}.jpg`;
  const { error } = await client.storage.from(EVIDENCE_BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
  return path;
}
