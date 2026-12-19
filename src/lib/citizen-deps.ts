"use client";
import type { ReportFormDeps } from "@/components/ReportForm";
import { enqueueReport } from "./outbox";
import { EVIDENCE_BUCKET } from "./photo";
import { sendDraft } from "./send";
import { createSupabaseBrowserClient } from "./supabase/client";
import { supportReport } from "./support";

const OPEN = new Set(["recibido", "asignado", "en_proceso"]);

type NearbyRow = {
  id: string; tracking_code: string; status: string; lat: number; lng: number; distance_m: number;
  created_at: string; category_key: string; category_label: string; supports?: number;
};

/** Primero los de la misma categoría; dentro de cada grupo, el más cercano primero. */
export function sameCategoryFirst<T extends { category_key: string; distance_m: number }>(rows: T[], categoryKey: string): T[] {
  return [...rows].sort((a, b) => Number(b.category_key === categoryKey) - Number(a.category_key === categoryKey) || a.distance_m - b.distance_m);
}

/** Conexiones reales del formulario de reporte (navegador). Se verifican contra un proyecto real en el despliegue. */
export function createCitizenDeps(): ReportFormDeps {
  // El cliente se crea al primer uso (no al renderizar en el servidor).
  let cached: ReturnType<typeof createSupabaseBrowserClient> | null = null;
  const getClient = () => (cached ??= createSupabaseBrowserClient());
  return {
    async suggest(photo) {
      const client = getClient();
      const path = `draft/${crypto.randomUUID()}.jpg`;
      const up = await client.storage.from(EVIDENCE_BUCKET).upload(path, photo, { contentType: "image/jpeg" });
      if (up.error) return { categoryKey: null };
      const signed = await client.storage.from(EVIDENCE_BUCKET).createSignedUrl(path, 120);
      if (!signed.data) return { categoryKey: null };
      const res = await fetch("/api/gaia/classify", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ photoUrl: signed.data.signedUrl }),
      });
      return res.ok ? await res.json() : { categoryKey: null };
    },
    async nearby(point, categoryKey) {
      const client = getClient();
      // Todas las categorías: el mismo bache puede llegar con otra categoría. Los de la misma van primero.
      const { data, error } = await client.rpc("nearby_reports", { lat: point.lat, lng: point.lng, radius_m: 50, category_key: null });
      if (error) throw error;
      return sameCategoryFirst(((data ?? []) as NearbyRow[]).filter((r) => OPEN.has(r.status)), categoryKey).map((r) => ({
        id: r.id, status: r.status as never, lat: r.lat, lng: r.lng, createdAt: r.created_at, trackingCode: r.tracking_code,
        categoryKey: r.category_key, categoryLabel: r.category_label, distanceMeters: r.distance_m, supports: Number(r.supports ?? 0),
      }));
    },
    send: async (draft) => (await sendDraft(draft)) as never,
    enqueue: enqueueReport,
    support: (id) => supportReport(id, getClient()),
    async saveContact(reportId, contact) {
      // No usamos upsert: PostgREST también actualizaría report_id, columna sin permiso de UPDATE.
      const client = getClient();
      const row = { email: contact.email ?? null, phone: contact.phone ?? null };
      const ins = await client.from("report_contacts").insert({ report_id: reportId, ...row });
      if (!ins.error) return;
      if (ins.error.code !== "23505") throw ins.error;
      const upd = await client.from("report_contacts").update(row).eq("report_id", reportId);
      if (upd.error) throw upd.error;
    },
  };
}
