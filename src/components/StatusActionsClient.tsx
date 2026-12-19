"use client";
import { useRouter } from "next/navigation";
import { compressImage, EVIDENCE_BUCKET } from "@/lib/photo";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ReportStatus } from "@/domain/status";
import { AreaSelect, StatusActions, type StatusPatch } from "./StatusActions";

async function patch(id: string, body: StatusPatch) {
  const res = await fetch(`/api/panel/reports/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: res.status };
}

/** Sube la foto de "después" al almacenamiento privado de evidencias y devuelve su ruta. */
async function uploadPhoto(reportId: string, file: File): Promise<string> {
  const blob = await compressImage(file);
  const path = `resolution/${reportId}/${crypto.randomUUID()}.jpg`;
  const { error } = await createSupabaseBrowserClient().storage.from(EVIDENCE_BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
  return path;
}

export function StatusActionsClient({ reportId, status }: { reportId: string; status: ReportStatus }) {
  const router = useRouter();
  return <StatusActions reportId={reportId} status={status} patch={patch} uploadPhoto={uploadPhoto} onChanged={() => router.refresh()} />;
}

export function AreaSelectClient(props: { reportId: string; areaId: string | null; areas: { id: string; label: string }[] }) {
  return <AreaSelect {...props} patch={patch} />;
}
