import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExistingReport, LatLng } from "@/domain/duplicates";
import { parsePgPolygon } from "@/domain/geo";
import { resolveMunicipalityIn } from "@/lib/municipality";
import type { ReportStatus } from "@/domain/status";
import type { NewReportRow, ReportsRepo, StoredReport } from "./reports";

const toStored = (r: { id: string; tracking_code: string; status: ReportStatus }): StoredReport => ({
  id: r.id, trackingCode: r.tracking_code, status: r.status,
});

/** Adaptador de Supabase. Se verifica contra un proyecto real en el despliegue (no hay Supabase local aquí). */
export function createSupabaseReportsRepo(db: SupabaseClient): ReportsRepo {
  return {
    async findByIdempotency(citizenId, key) {
      const { data, error } = await db.from("reports").select("id, tracking_code, status")
        .eq("citizen_id", citizenId).eq("idempotency_key", key).maybeSingle();
      if (error) throw error;
      return data ? toStored(data) : null;
    },
    async municipalityAt(point: LatLng) {
      const { data, error } = await db.from("municipalities").select("id, name, boundary").order("name");
      if (error) throw error;
      const list = (data ?? []).map((m) => ({ id: m.id as string, name: String(m.name ?? ""), boundary: parsePgPolygon(String(m.boundary)) }));
      return resolveMunicipalityIn(point, list)?.id ?? null;
    },
    async categoryByKey(key) {
      const { data, error } = await db.from("categories").select("id").eq("key", key).maybeSingle();
      if (error) throw error;
      return data?.id ?? null;
    },
    async areaRules(municipalityId) {
      const { data, error } = await db.from("area_rules").select("municipality_id, area_id, categories!inner(key)").eq("municipality_id", municipalityId);
      if (error) throw error;
      return (data ?? []).map((r) => ({
        municipalityId: r.municipality_id,
        areaId: r.area_id,
        categoryKey: (r.categories as unknown as { key: string }).key,
      }));
    },
    async nearby(point, categoryKey) {
      const { data, error } = await db.rpc("nearby_reports", { lat: point.lat, lng: point.lng, radius_m: 50, category_key: categoryKey });
      if (error) throw error;
      return (data ?? []).map((r: { id: string; status: ReportStatus; lat: number; lng: number; created_at: string }): ExistingReport => ({
        id: r.id, categoryKey, status: r.status, point: { lat: r.lat, lng: r.lng }, createdAt: new Date(r.created_at),
      }));
    },
    async insert(row: NewReportRow) {
      const { data, error } = await db.from("reports").insert({
        citizen_id: row.citizenId, municipality_id: row.municipalityId, category_id: row.categoryId, area_id: row.areaId,
        location: `(${row.point.lng},${row.point.lat})`, description: row.description ?? null, audio_path: row.audioPath ?? null,
        idempotency_key: row.idempotencyKey,
      }).select("id, tracking_code, status").single();
      if (error) throw error;
      if (row.photoPaths.length) {
        const { error: pe } = await db.from("report_photos").insert(row.photoPaths.map((path) => ({ report_id: data.id, path })));
        if (pe) throw pe;
      }
      return toStored(data);
    },
  };
}
