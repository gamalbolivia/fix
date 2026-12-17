import { ReportScreen } from "@/components/ReportScreen";
import { parseReportHere } from "@/domain/report-here";
import { t } from "@/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function ReportarPage({ searchParams }: { searchParams: Promise<{ lat?: string | string[]; lng?: string | string[] }> }) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("categories").select("key, label_es").order("label_es");
  const categories = (data ?? []).map((c) => ({ key: c.key as string, label: c.label_es as string }));
  const initialLocation = parseReportHere(await searchParams);
  return (
    <main className="mx-auto max-w-xl space-y-4 p-4">
      <div className="fix-sign !py-3">
        <p className="text-lg font-black leading-tight">{t("tagline")}</p>
      </div>
      <h1 className="text-2xl font-bold">{t("reportTitle")}</h1>
      <ReportScreen categories={categories} initialLocation={initialLocation} />
      <p className="text-xs opacity-80">{t("brandLine")} · <a href="/privacidad" className="underline">{t("privacyTitle")}</a></p>
    </main>
  );
}
