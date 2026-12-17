"use client";
import { uploadAudio } from "./audio";
import { uploadPhoto } from "./photo";
import { createSupabaseBrowserClient } from "./supabase/client";
import { submitDraft, type ReportDraft } from "./submit";

/** Envío real desde el navegador: sube evidencias a Storage y llama a /api/reports. */
export function sendDraft(draft: ReportDraft) {
  const client = createSupabaseBrowserClient();
  return submitDraft(draft, {
    uploadPhoto: (b, folder) => uploadPhoto(b, folder, client),
    uploadAudio: (b, folder) => uploadAudio(b, folder, client),
    post: async (payload) => {
      const res = await fetch("/api/reports", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      return { status: res.status, body: (await res.json().catch(() => ({}))) as Record<string, unknown> };
    },
  });
}
