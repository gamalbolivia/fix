import { NearbyScreen } from "@/components/NearbyScreen";
import { t } from "@/i18n";

export default function CercaPage() {
  return (
    <main className="mx-auto max-w-5xl space-y-4 p-4">
      <h1 className="text-2xl font-bold">{t("nearbyTitle")}</h1>
      <NearbyScreen />
    </main>
  );
}
