"use client";
import type { ReportFormDeps } from "@/components/ReportForm";
import { enqueueReport } from "./outbox";
import { EVIDENCE_BUCKET } from "./photo";
import { sendDraft } from "./send";
import { createSupabaseBrowserClient } from "./supabase/client";
import { supportReport } from "./support";

const OPEN = new Set(["recibido", "asignado", "en_proceso"]);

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
      const { data, error } = await client.rpc("nearby_reports", { lat: point.lat, lng: point.lng, radius_m: 50, category_key: categoryKey });
      if (error) throw error;
      return (data ?? [])
        .filter((r: { status: string }) => OPEN.has(r.status))
        .map((r: { id: string; status: never; lat: number; lng: number; created_at: string }) => ({
          id: r.id, status: r.status, lat: r.lat, lng: r.lng, createdAt: r.created_at,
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
