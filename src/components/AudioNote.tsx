"use client";
import { useRef, useState } from "react";
import { t } from "@/i18n";
import { createAudioRecorder } from "@/lib/audio";

type Props = { maxSeconds?: number; onChange: (note: Blob | null) => void };

export function AudioNote({ maxSeconds = 30, onChange }: Props) {
  const [recording, setRecording] = useState(false);
  const recorder = useRef<ReturnType<typeof createAudioRecorder> | null>(null);

  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const media = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    media.ondataavailable = (e) => chunks.push(e.data);
    media.onstop = () => {
      stream.getTracks().forEach((tr) => tr.stop());
      setRecording(false);
      onChange(new Blob(chunks, { type: media.mimeType || "audio/webm" }));
    };
    recorder.current = createAudioRecorder({ maxSeconds, media });
    recorder.current.start();
    setRecording(true);
  }

  return (
    <div className="flex flex-col gap-2">
      <button type="button" className="min-h-12 rounded-xl border px-4 font-semibold" onClick={() => (recording ? recorder.current?.stop() : void start().catch(() => setRecording(false)))}>
        {recording ? t("audioStop") : t("audioRecord")}
      </button>
      <p className="text-sm">{t("audioHint")}</p>
    </div>
  );
}
