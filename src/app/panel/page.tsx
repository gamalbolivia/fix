import { notFound } from "next/navigation";
import { Dashboard, type PanelUser } from "@/components/Dashboard";
import type { PanelReport } from "@/components/PanelView";
import { t } from "@/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { currentStaff } from "@/server/panel-repo";

export default async function PanelPage() {
  const db = await createSupabaseServerClient();
  const staff = await currentStaff(db);
  if (!staff) notFound();
  const { data, error } = await db.from("reports")
    .select("id, tracking_code, status, location, created_at, resolved_at, fix_confirmed, area_id, categories(key, label_es), areas(name), report_events(to_status, created_at), report_supports(count)")
    .eq("municipality_id", staff.municipalityId).order("created_at", { ascending: false }).limit(1000);
  if (error) return <main className="p-4"><p role="alert">{t("loadFailed")}</p></main>;

  const { data: contactRows } = await db.from("report_contacts").select("report_id, email, phone");
  const contacts = new Map((contactRows ?? []).map((c) => [c.report_id as string, [c.phone, c.email].filter(Boolean).join(" · ")]));
  const { data: userRows } = await db.rpc("staff_users");
  const users: PanelUser[] = (userRows ?? []).map((u: Record<string, unknown>) => ({
    userId: u.user_id as string, isAnonymous: Boolean(u.is_anonymous), email: (u.email as string | null) ?? null,
    phone: (u.phone as string | null) ?? null, contactEmail: (u.contact_email as string | null) ?? null,
    reportsCount: Number(u.reports_count), openCount: Number(u.open_count),
    lastReportAt: u.last_report_at as string, joinedAt: (u.joined_at as string | null) ?? null,
  }));

  const reports: PanelReport[] = (data ?? []).map((r) => {
    const loc = String(r.location).match(/\(?\(?\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)/);
    const events = (r.report_events as unknown as { to_status: string; created_at: string }[]) ?? [];
    const ordered = [...events].sort((a, b) => a.created_at.localeCompare(b.created_at));
    const first = ordered.filter((e) => e.to_status !== "recibido")[0];
    const last = ordered.at(-1);
    const supports = (r.report_supports as unknown as { count: number }[] | null)?.[0]?.count ?? 0;
    const cat = r.categories as unknown as { key: string; label_es: string } | null;
    return {
      id: r.id as string, trackingCode: r.tracking_code as string, categoryKey: cat?.key ?? "", categoryLabel: cat?.label_es ?? "",
      areaId: (r.area_id as string | null) ?? null, areaLabel: (r.areas as unknown as { name: string } | null)?.name ?? "—",
      status: r.status as PanelReport["status"], lng: Number(loc?.[1] ?? 0), lat: Number(loc?.[2] ?? 0),
      createdAt: r.created_at as string, respondedAt: first?.created_at ?? null, contact: contacts.get(r.id as string),
      updatedAt: last?.created_at ?? (r.created_at as string), resolvedAt: (r.resolved_at as string | null) ?? null,
      fixConfirmed: (r.fix_confirmed as boolean | null) ?? null, supports: Number(supports),
    };
  });
  return (
    <main className="mx-auto max-w-6xl space-y-4 p-4">
      <h1 className="text-2xl font-bold">{t("panelTitle")}</h1>
      <a className="inline-flex min-h-12 items-center rounded-lg border px-4" href="/api/panel/export">{t("panelExport")}</a>
      <Dashboard reports={reports} users={users} now={Date.now()} />
    </main>
  );
}
