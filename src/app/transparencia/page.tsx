import type { Metadata } from "next";
import { formatHours, groupByMunicipality, parseAreaStats, pct } from "@/domain/transparency";
import { t } from "@/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: `${t("transparencyTitle")} · ${t("appName")}`, description: t("transparencyIntro") };
export const revalidate = 300;

function Meter({ value }: { value: number }) {
  return (
    <div className="h-3 w-full overflow-hidden rounded-full border-2 border-black bg-white/10" aria-hidden="true">
      <div className="fix-meter h-full bg-[#FFC400]" style={{ width: `${value}%` }} />
    </div>
  );
}

export default async function TransparenciaPage() {
  const db = await createSupabaseServerClient();
  const { data, error } = await db.rpc("public_area_stats");
  const municipalities = error ? [] : groupByMunicipality(parseAreaStats((data ?? []) as Record<string, unknown>[]));
  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">{t("transparencyTitle")}</h1>
        <p className="max-w-2xl">{t("transparencyIntro")}</p>
      </header>
      {error && <p role="alert">{t("loadFailed")}</p>}
      {!error && !municipalities.length && <p>{t("transparencyEmpty")}</p>}
      {municipalities.map((m) => (
        <section key={m.municipality} className="space-y-4" aria-labelledby={`m-${m.municipality}`}>
          <div className="fix-sign flex flex-wrap items-end justify-between gap-3">
            <h2 id={`m-${m.municipality}`} className="text-xl font-black">{m.municipality}</h2>
            <p className="text-lg font-bold">{pct(m.resolved, m.total)}% {t("resolvedWord")} · {m.total} {t("reportsWord")}</p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {m.areas.map((a, i) => (
              <li key={a.area} className="fix-card fix-enter space-y-2" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
                <h3 className="font-bold">{a.area}</h3>
                <p className="text-3xl font-black">{pct(a.resolved, a.total)}%<span className="ml-2 text-sm font-semibold opacity-80">{t("resolvedWord")}</span></p>
                <Meter value={pct(a.resolved, a.total)} />
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                  <dt className="opacity-80">{t("reportsWord")}</dt><dd className="text-right font-semibold">{a.total}</dd>
                  <dt className="opacity-80">{t("groupAbiertos")}</dt><dd className="text-right font-semibold">{a.open}</dd>
                  <dt className="opacity-80">{t("staleBadge")}</dt><dd className="text-right font-semibold">{a.stale}</dd>
                  <dt className="opacity-80">{t("meanResolution")}</dt><dd className="text-right font-semibold">{formatHours(a.meanResolutionHours)}</dd>
                  <dt className="opacity-80">{t("confirmedKpi")}</dt><dd className="text-right font-semibold">{a.confirmed}</dd>
                </dl>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-xs opacity-70">{t("transparencyNote")}</p>
    </main>
  );
}
