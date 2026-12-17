import { Brand } from "@/components/Brand";
import { t } from "@/i18n";

export default function Home() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-6">
      <h1 className="text-4xl font-bold">{t("appName")}</h1>
      <p className="text-lg">{t("tagline")}</p>
      <a href="/reportar" className="flex min-h-12 items-center justify-center rounded-xl px-6 text-lg font-semibold" style={{ background: "var(--fix-primary)", color: "var(--fix-on-primary)" }}>
        {t("reportCta")}
      </a>
      <p className="text-sm opacity-80">{t("emergencyNote")}</p>
      <Brand />
      <a href="/privacidad" className="text-sm underline">{t("privacyTitle")}</a>
    </main>
  );
}
