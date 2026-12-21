import { z } from "zod";
import { canTransition, type ReportStatus } from "@/domain/status";

export type Staff = { id: string; municipalityId: string };
export type PanelReportRow = { id: string; municipalityId: string; status: ReportStatus; areaId: string | null };
export type ExportRow = { trackingCode: string; category: string; status: string; area: string; createdAt: string; resolvedAt: string | null };
export type ExportFilters = { municipalityId: string; from?: string; to?: string; status?: ReportStatus };

export interface PanelRepo {
  get(id: string): Promise<PanelReportRow | null>;
  areaInMunicipality(areaId: string, municipalityId: string): Promise<boolean>;
  /** Cambia estado/área. El historial (report_events) lo registra el disparador de la base de datos. */
  update(id: string, patch: ReportPatch): Promise<void>;
  /** Foto de "después" que el personal ya subió al almacenamiento (ruta dentro del bucket de evidencias). */
  addResolutionPhoto?(id: string, path: string): Promise<void>;
  listForExport(filters: ExportFilters): Promise<ExportRow[]>;
}

export type ReportPatch = { status?: ReportStatus; areaId?: string; note?: string };

const STATUSES = ["recibido", "asignado", "en_proceso", "resuelto", "rechazado"] as const;
const patchSchema = z.object({
  status: z.enum(STATUSES).optional(),
  areaId: z.string().min(1).optional(),
  note: z.string().trim().max(500).optional(),
  resolutionPhotoPath: z.string().regex(/^resolution\/[\w-]+\/[\w-]+\.jpg$/).optional(),
}).refine((v) => v.status !== undefined || v.areaId !== undefined, "empty");

type Result = { status: number; body: Record<string, unknown>; statusChanged?: boolean };

export async function updateReport(input: unknown, reportId: string, staff: Staff, repo: PanelRepo): Promise<Result> {
  const parsed = patchSchema.safeParse(input);
  if (!parsed.success) return { status: 400, body: { error: "invalid" } };
  const patch = parsed.data;

  const current = await repo.get(reportId);
  // Un reclamo de otro municipio se comporta como si no existiera.
  if (!current || current.municipalityId !== staff.municipalityId) return { status: 404, body: { error: "not_found" } };

  if (patch.status && patch.status !== current.status && !canTransition(current.status, patch.status)) {
    return { status: 409, body: { error: "invalid_transition", from: current.status, to: patch.status } };
  }
  // Rechazar sin explicar no ayuda al vecino: el motivo es obligatorio.
  if (patch.status === "rechazado" && patch.status !== current.status && !patch.note) {
    return { status: 400, body: { error: "reason_required" } };
  }
  if (patch.resolutionPhotoPath && (patch.status !== "resuelto" || !patch.resolutionPhotoPath.startsWith(`resolution/${reportId}/`))) {
    return { status: 400, body: { error: "invalid_photo" } };
  }
  if (patch.areaId && !(await repo.areaInMunicipality(patch.areaId, staff.municipalityId))) {
    return { status: 400, body: { error: "invalid_area" } };
  }
  const { resolutionPhotoPath, ...change } = patch;
  if (!change.note) delete change.note;
  await repo.update(reportId, change);
  if (resolutionPhotoPath && repo.addResolutionPhoto) await repo.addResolutionPhoto(reportId, resolutionPhotoPath);
  return { status: 200, body: { ok: true }, statusChanged: patch.status !== undefined && patch.status !== current.status };
}

const HEADERS = ["codigo", "categoria", "estado", "area", "creado", "resuelto"];

/** Evita que una hoja de cálculo ejecute una celda como fórmula, y cita comas, comillas y saltos de línea. */
function cell(value: string | null): string {
  let v = value ?? "";
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function toCsv(rows: ExportRow[]): string {
  return [HEADERS.join(","), ...rows.map((r) => [r.trackingCode, r.category, r.status, r.area, r.createdAt, r.resolvedAt].map(cell).join(","))].join("\n");
}

const querySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(STATUSES).optional(),
});

export async function exportCsv(query: unknown, staff: Staff, repo: PanelRepo): Promise<{ status: number; body: string | Record<string, unknown> }> {
  const parsed = querySchema.safeParse(query);
  if (!parsed.success) return { status: 400, body: { error: "invalid" } };
  const rows = await repo.listForExport({ municipalityId: staff.municipalityId, ...parsed.data });
  return { status: 200, body: toCsv(rows) };
}
