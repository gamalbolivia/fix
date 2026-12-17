import { EVIDENCE_BUCKET, type StorageClient } from "./photo";

type MediaLike = { start(): void; stop(): void; state: string };

/** Graba como máximo `maxSeconds`: corta solo al llegar al límite. */
export function createAudioRecorder({ maxSeconds, media }: { maxSeconds: number; media: MediaLike }) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    if (timer) clearTimeout(timer);
    timer = undefined;
    if (media.state !== "inactive") media.stop();
  };
  return {
    start() {
      media.start();
      timer = setTimeout(stop, maxSeconds * 1000);
    },
    stop,
  };
}

const EXT: Record<string, string> = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a" };

export async function uploadAudio(blob: Blob, reportId: string, client: StorageClient): Promise<string> {
  const ext = EXT[blob.type.split(";")[0]] ?? "bin";
  const path = `${reportId}/nota.${ext}`;
  const { error } = await client.storage.from(EVIDENCE_BUCKET).upload(path, blob, { contentType: blob.type, upsert: true });
  if (error) throw error;
  return path;
}
