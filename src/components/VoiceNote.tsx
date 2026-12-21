import { t } from "@/i18n";

/** Nota de voz del vecino, para el personal municipal. */
export function VoiceNote({ url }: { url: string | null }) {
  return (
    <section className="space-y-1" aria-label={t("voiceNoteTitle")}>
      <h2 className="text-sm font-semibold">{t("voiceNoteTitle")}</h2>
      {url ? <audio controls preload="metadata" src={url} className="w-full" /> : <p role="alert" className="text-sm">{t("voiceNoteFailed")}</p>}
    </section>
  );
}
