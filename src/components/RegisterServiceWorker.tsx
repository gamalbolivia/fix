"use client";
import { useEffect } from "react";
import { attachOutboxFlush } from "@/lib/flush";
import { flushOutbox } from "@/lib/outbox";
import { sendDraft } from "@/lib/send";

export function RegisterServiceWorker() {
  useEffect(() => {
    const flush = () => void flushOutbox(sendDraft);
    const sw = "serviceWorker" in navigator ? navigator.serviceWorker : null;
    void sw?.register("/sw.js");
    flush();
    return attachOutboxFlush(window, sw, flush);
  }, []);
  return null;
}
