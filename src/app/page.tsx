import { Brand } from "@/components/Brand";
import { t } from "@/i18n";

export default function Home() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-6">
      <div className="fix-sign">
        <h1 className="text-5xl font-black tracking-tight">{t("appName")}</h1>
        <p className="mt-1 text-lg font-semibold">{t("tagline")}</p>
      </div>
      <a href="/reportar" className="fix-btn">{t("reportCta")}</a>
      <a href="/cerca" className="fix-btn-secondary">{t("nearby")}</a>
      <p className="fix-card text-sm">{t("emergencyNote")}</p>
      <Brand />
      <a href="/privacidad" className="text-sm underline">{t("privacyTitle")}</a>
    </main>
  );
}
