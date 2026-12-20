"use client";
import { useState } from "react";
import { t } from "@/i18n";

/** Copiar el código o compartirlo por WhatsApp (o con el menú del teléfono si existe). */
export function ShareCode({ code, origin }: { code: string; origin?: string }) {
  const [copied, setCopied] = useState(false);
  const base = origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  const text = t("shareText").replace("{code}", code).replace("{url}", base);

  async function copy() {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { setCopied(false); }
  }
  async function share() {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try { await navigator.share({ text }); return; } catch { /* el vecino canceló o no se pudo: abrimos WhatsApp */ }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }
  return (
    <div className="grid grid-cols-2 gap-3">
      <button type="button" onClick={() => void copy()} className="fix-btn-secondary">{copied ? t("codeCopied") : t("copyCode")}</button>
      <button type="button" onClick={() => void share()} className="fix-btn-secondary">{t("shareWhatsapp")}</button>
    </div>
  );
}
