import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReportStatus } from "@/domain/status";
import { EVIDENCE_BUCKET } from "@/lib/photo";
import type { TimelineEvent } from "@/components/Timeline";

export type DetailPhoto = { url: string; kind: "evidence" | "resolution" };

/** Punto de Postgres "(lng,lat)" a coordenadas. */
export function parsePoint(raw: unknown): { lat: number; lng: number } | null {
  const m = String(raw ?? "").match(/\(?\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)/);
  if (!m) return null;
  return { lng: Number(m[1]), lat: Number(m[2]) };
}

/** Fotos del reclamo con enlaces temporales (la RLS decide quién las ve). */
export async function signedPhotos(db: SupabaseClient, reportId: string): Promise<DetailPhoto[]> {
  const { data } = await db.from("report_photos").select("path, kind").eq("report_id", reportId).order("path");
  const out: DetailPhoto[] = [];
  for (const p of data ?? []) {
    const signed = await db.storage.from(EVIDENCE_BUCKET).createSignedUrl(p.path as string, 600);
    if (signed.data?.signedUrl) out.push({ url: signed.data.signedUrl, kind: (p.kind as DetailPhoto["kind"]) ?? "evidence" });
  }
  return out;
}

/** Enlace temporal a la nota de voz, o null si no se puede abrir. */
export async function signedAudio(db: SupabaseClient, path: string): Promise<string | null> {
  const { data } = await db.storage.from(EVIDENCE_BUCKET).createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

export type SupportedReport = {
  trackingCode: string; status: ReportStatus; category: string; area: string | null;
  point: { lat: number; lng: number }; supports: number; events: TimelineEvent[];
};

/** Lo que ve quien pulsó "Me afecta también": sin descripción, fotos ni voz de quien reportó. */
export async function supportedReport(db: SupabaseClient, reportId: string): Promise<SupportedReport | null> {
  const { data, error } = await db.rpc("supported_report", { report: reportId });
  if (error) throw error;
  if (!data) return null;
  return {
    trackingCode: data.tracking_code, status: data.status, category: data.category, area: data.area ?? null,
    point: { lat: Number(data.lat), lng: Number(data.lng) }, supports: Number(data.supports),
    events: (data.events as { status: ReportStatus; at: string; note: string | null }[]).map((e) => ({ status: e.status, at: e.at, note: e.note ?? undefined })),
  };
}

export async function reportEvents(db: SupabaseClient, reportId: string): Promise<TimelineEvent[]> {
  const { data } = await db.from("report_events").select("to_status, created_at, note").eq("report_id", reportId).order("created_at");
  return (data ?? []).map((e) => ({ status: e.to_status as TimelineEvent["status"], at: e.created_at as string, note: (e.note as string | null) ?? undefined }));
}
