import { notFound } from "next/navigation";
import { PanelView, type PanelReport } from "@/components/PanelView";
import { t } from "@/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { currentStaff } from "@/server/panel-repo";

export default async function PanelPage() {
  const db = await createSupabaseServerClient();
  const staff = await currentStaff(db);
  if (!staff) notFound();
  const { data, error } = await db.from("reports")
    .select("id, tracking_code, status, location, created_at, area_id, categories(key, label_es), areas(name), report_events(to_status, created_at)")
    .eq("municipality_id", staff.municipalityId).order("created_at", { ascending: false }).limit(1000);
  if (error) return <main className="p-4"><p role="alert">{t("loadFailed")}</p></main>;

  const reports: PanelReport[] = (data ?? []).map((r) => {
    const loc = String(r.location).match(/\(?\(?\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)/);
    const events = (r.report_events as unknown as { to_status: string; created_at: string }[]) ?? [];
    const first = events.filter((e) => e.to_status !== "recibido").sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
    const cat = r.categories as unknown as { key: string; label_es: string } | null;
    return {
      id: r.id as string, trackingCode: r.tracking_code as string, categoryKey: cat?.key ?? "", categoryLabel: cat?.label_es ?? "",
      areaId: (r.area_id as string | null) ?? null, areaLabel: (r.areas as unknown as { name: string } | null)?.name ?? "—",
      status: r.status as PanelReport["status"], lng: Number(loc?.[1] ?? 0), lat: Number(loc?.[2] ?? 0),
      createdAt: r.created_at as string, respondedAt: first?.created_at ?? null,
    };
  });
  return (
    <main className="mx-auto max-w-5xl space-y-4 p-4">
      <h1 className="text-2xl font-bold">{t("panelTitle")}</h1>
      <a className="inline-flex min-h-12 items-center rounded-lg border px-4" href="/api/panel/export">{t("panelExport")}</a>
      <PanelView reports={reports} />
    </main>
  );
}
