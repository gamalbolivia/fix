import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReportStatus } from "@/domain/status";
import type { ExportFilters, ExportRow, PanelRepo, Staff } from "./panel";

/** Personal municipal de la sesión actual, o null si no lo es. */
export async function currentStaff(db: SupabaseClient): Promise<Staff | null> {
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return null;
  const { data } = await db.from("profiles").select("role, municipality_id").eq("id", auth.user.id).maybeSingle();
  if (!data || data.role !== "staff" || !data.municipality_id) return null;
  return { id: auth.user.id, municipalityId: data.municipality_id as string };
}

/** Adaptador de Supabase; la RLS ya limita todo al municipio del personal. Se verifica en el despliegue. */
export function createSupabasePanelRepo(db: SupabaseClient): PanelRepo {
  return {
    async get(id) {
      const { data, error } = await db.from("reports").select("id, municipality_id, status, area_id").eq("id", id).maybeSingle();
      if (error) throw error;
      return data ? { id: data.id, municipalityId: data.municipality_id, status: data.status as ReportStatus, areaId: data.area_id } : null;
    },
    async areaInMunicipality(areaId, municipalityId) {
      const { data, error } = await db.from("areas").select("id").eq("id", areaId).eq("municipality_id", municipalityId).maybeSingle();
      if (error) throw error;
      return !!data;
    },
    async update(id, patch) {
      const row: Record<string, unknown> = {};
      if (patch.status) row.status = patch.status;
      if (patch.areaId) row.area_id = patch.areaId;
      // El motivo viaja con el cambio de estado; el disparador lo copia al historial.
      if (patch.status) row.status_note = patch.note ?? null;
      const { error } = await db.from("reports").update(row).eq("id", id);
      if (error) throw error;
    },
    async addResolutionPhoto(id, path) {
      const { error } = await db.from("report_photos").insert({ report_id: id, path, kind: "resolution" });
      if (error) throw error;
    },
    async listForExport(f: ExportFilters): Promise<ExportRow[]> {
      let q = db.from("reports").select("tracking_code, status, created_at, resolved_at, categories(label_es), areas(name)")
        .eq("municipality_id", f.municipalityId).order("created_at");
      if (f.status) q = q.eq("status", f.status);
      if (f.from) q = q.gte("created_at", f.from);
      if (f.to) q = q.lt("created_at", new Date(Date.parse(f.to) + 86_400_000).toISOString());
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []).map((r) => ({
        trackingCode: r.tracking_code as string,
        category: (r.categories as unknown as { label_es: string } | null)?.label_es ?? "",
        status: r.status as string,
        area: (r.areas as unknown as { name: string } | null)?.name ?? "",
        createdAt: r.created_at as string,
        resolvedAt: (r.resolved_at as string | null) ?? null,
      }));
    },
  };
}
