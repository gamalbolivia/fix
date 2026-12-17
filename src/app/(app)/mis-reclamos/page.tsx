import Link from "next/link";
import { t } from "@/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function MisReclamosPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("reports").select("id, tracking_code, status, created_at, categories(label_es)").order("created_at", { ascending: false });
  if (error) return <main className="p-4"><p role="alert">{t("loadFailed")}</p></main>;
  return (
    <main className="mx-auto max-w-xl space-y-4 p-4">
      <h1 className="text-2xl font-bold">{t("myReportsTitle")}</h1>
      {!data?.length ? <p>{t("myReportsEmpty")}</p> : (
        <ul className="space-y-3">
          {data.map((r) => (
            <li key={r.id as string}>
              <Link href={`/reclamo/${r.id}`} className="block min-h-12 rounded-lg border p-3">
                <span className="font-semibold">{r.tracking_code as string}</span> · {t(`status_${r.status}` as never)}
                <span className="block text-sm opacity-70">{(r.categories as unknown as { label_es: string } | null)?.label_es}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
