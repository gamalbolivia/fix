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
      <div className="fix-sign flex items-center justify-between gap-3 !py-3">
        <div>
          <p className="text-3xl font-black leading-none tracking-tight">{t("appName")}</p>
          <p className="text-sm font-semibold">{t("tagline")}</p>
        </div>
        <nav className="flex gap-2">
          <a href="/cerca" className="rounded-lg border-2 border-black px-3 py-2 text-sm font-bold">{t("nearby")}</a>
          <a href="/ayuda" className="rounded-lg border-2 border-black px-3 py-2 text-sm font-bold">{t("helpLink")}</a>
        </nav>
      </div>
      <h1 className="text-2xl font-bold">{t("reportTitle")}</h1>
      <ReportScreen categories={categories} initialLocation={initialLocation} />
      <p className="text-xs opacity-80">{t("brandLine")} · <a href="/privacidad" className="underline">{t("privacyTitle")}</a></p>
    </main>
  );
}
