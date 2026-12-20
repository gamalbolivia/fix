import Link from "next/link";
import { STATUS_COLOR } from "@/domain/nearby-view";
import type { ReportStatus } from "@/domain/status";
import { t } from "@/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const STEPS: ReportStatus[] = ["recibido", "asignado", "en_proceso", "resuelto"];

/** Barra de 4 tramos: cuánto avanzó el reclamo. "No procede" se muestra aparte. */
function MiniProgress({ status }: { status: ReportStatus }) {
  if (status === "rechazado") return null;
  const reached = STEPS.indexOf(status);
  return (
    <span className="mt-2 flex gap-1" aria-hidden="true">
      {STEPS.map((s, i) => <span key={s} className={`fix-progress-seg ${i <= reached ? "fix-progress-on" : ""}`} />)}
    </span>
  );
}

const fmt = (iso: string) => new Date(iso).toLocaleDateString("es-BO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/La_Paz" });

export default async function MisReclamosPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("reports").select("id, tracking_code, status, created_at, fix_confirmed, categories(label_es)").order("created_at", { ascending: false });
  if (error) return <main className="p-4"><p role="alert">{t("loadFailed")}</p></main>;
  return (
    <main className="mx-auto max-w-xl space-y-4 p-4">
      <h1 className="text-2xl font-bold">{t("myReportsTitle")}</h1>
      {!data?.length ? <p>{t("myReportsEmpty")}</p> : (
        <ul className="space-y-3">
          {data.map((r) => {
            const status = r.status as ReportStatus;
            return (
              <li key={r.id as string}>
                <Link href={`/reclamo/${r.id}`} className="fix-card fix-enter block min-h-12">
                  <span className="flex items-center gap-2 font-bold">
                    <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full border border-black" style={{ background: STATUS_COLOR[status] }} />
                    {r.tracking_code as string} · {t(`status_${status}` as never)}
                  </span>
                  <span className="block text-sm opacity-80">
                    {(r.categories as unknown as { label_es: string } | null)?.label_es} · {fmt(r.created_at as string)}
                  </span>
                  {status === "resuelto" && r.fix_confirmed === null && <span className="fix-chip-warn mt-2 inline-block">{t("fixPending")}</span>}
                  <MiniProgress status={status} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
