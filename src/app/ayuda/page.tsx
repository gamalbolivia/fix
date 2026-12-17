import { FAQ } from "@/content/faq";
import { t } from "@/i18n";

export default function AyudaPage() {
  return (
    <main className="mx-auto max-w-xl space-y-6 p-4">
      <a href="/" className="fix-btn-secondary w-fit">{t("backToReport")}</a>
      <h1 className="text-3xl font-black">{t("helpTitle")}</h1>
      {FAQ.map((s) => (
        <section key={s.title} className="space-y-2">
          <h2 className="text-xl font-bold">{s.title}</h2>
          {s.items.map((i) => (
            <details key={i.q} className="fix-card">
              <summary className="min-h-12 cursor-pointer py-3 font-semibold">{i.q}</summary>
              <p className="pb-2">{i.a}</p>
            </details>
          ))}
        </section>
      ))}
      <p className="text-sm"><a href="/privacidad" className="underline">{t("privacyTitle")}</a></p>
    </main>
  );
}
