import type { StorageClient } from "./photo";

export class PermanentSubmitError extends Error {
  code: string;
  constructor(code: string) { super(code); this.name = "PermanentSubmitError"; this.code = code; }
}
export class TransientSubmitError extends Error {
  constructor(message: string) { super(message); this.name = "TransientSubmitError"; }
}

export type ReportDraft = {
  idempotencyKey: string;
  categoryKey: string;
  lat: number;
  lng: number;
  description?: string;
  photos: Blob[];
  audio?: Blob;
};

export type SubmitDeps = {
  uploadPhoto(blob: Blob, folder: string): Promise<string>;
  uploadAudio(blob: Blob, folder: string): Promise<string>;
  post(payload: Record<string, unknown>): Promise<{ status: number; body: Record<string, unknown> }>;
};
export type { StorageClient };

const TRANSIENT = new Set([401, 408, 429]);

/** Sube la evidencia (carpeta = idempotencyKey) y registra el reporte. Reintentable sin duplicar. */
export async function submitDraft(draft: ReportDraft, deps: SubmitDeps): Promise<Record<string, unknown>> {
  try {
    const photoPaths: string[] = [];
    for (const p of draft.photos) photoPaths.push(await deps.uploadPhoto(p, draft.idempotencyKey));
    const audioPath = draft.audio ? await deps.uploadAudio(draft.audio, draft.idempotencyKey) : undefined;
    const res = await deps.post({
      idempotencyKey: draft.idempotencyKey, categoryKey: draft.categoryKey, lat: draft.lat, lng: draft.lng,
      description: draft.description, photoPaths, audioPath,
    });
    if (res.status === 200 || res.status === 201) return res.body;
    if (res.status >= 500 || TRANSIENT.has(res.status)) throw new TransientSubmitError(`http_${res.status}`);
    throw new PermanentSubmitError(String(res.body?.error ?? "rejected"));
  } catch (e) {
    if (e instanceof PermanentSubmitError || e instanceof TransientSubmitError) throw e;
    throw new TransientSubmitError(e instanceof Error ? e.message : "network");
  }
}
