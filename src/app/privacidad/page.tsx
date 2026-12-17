import { Brand } from "@/components/Brand";
import { t } from "@/i18n";

const sections = [
  ["privacyDataTitle", "privacyData"],
  ["privacySeeTitle", "privacySee"],
  ["privacyGaiaTitle", "privacyGaia"],
  ["privacyOfflineTitle", "privacyOffline"],
  ["privacyNoSaleTitle", "privacyNoSale"],
  ["privacyRightsTitle", "privacyRights"],
] as const;

export default function PrivacidadPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 p-4">
      <h1 className="text-3xl font-bold">{t("privacyTitle")}</h1>
      <p>{t("privacyIntro")}</p>
      {sections.map(([title, body]) => (
        <section key={title} className="space-y-1">
          <h2 className="text-xl font-semibold">{t(title)}</h2>
          <p>{t(body)}</p>
        </section>
      ))}
      <p className="text-sm">{t("privacyEmergency")}</p>
      <Brand />
    </main>
  );
}
