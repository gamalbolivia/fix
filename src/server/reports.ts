import { z } from "zod";
import { findDuplicates, type ExistingReport, type LatLng } from "@/domain/duplicates";
import { routeToArea, type AreaRule } from "@/domain/routing";
import type { ReportStatus } from "@/domain/status";

export type StoredReport = { id: string; trackingCode: string; status: ReportStatus };

export type NewReportRow = {
  citizenId: string;
  municipalityId: string;
  categoryId: string;
  areaId: string | null;
  point: LatLng;
  description?: string;
  audioPath?: string;
  idempotencyKey: string;
  photoPaths: string[];
};

export interface ReportsRepo {
  findByIdempotency(citizenId: string, key: string): Promise<StoredReport | null>;
  municipalityAt(point: LatLng): Promise<string | null>;
  categoryByKey(key: string): Promise<string | null>;
  areaRules(municipalityId: string): Promise<AreaRule[]>;
  nearby(point: LatLng, categoryKey: string): Promise<ExistingReport[]>;
  insert(row: NewReportRow): Promise<StoredReport>;
}

const SAFE_PATH = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;

export const reportInputSchema = z.object({
  idempotencyKey: z.string().min(8).max(100),
  categoryKey: z.string().min(1).max(50),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  description: z.string().max(500).optional(),
  photoPaths: z.array(z.string().min(1).max(300)).max(4).default([]),
  audioPath: z.string().min(1).max(300).optional(),
}).superRefine((v, ctx) => {
  // La evidencia debe estar en la carpeta de este envío (la clave de idempotencia): no se pueden adjuntar archivos ajenos.
  const own = (p: string) => SAFE_PATH.test(p) && p.startsWith(`${v.idempotencyKey}/`);
  v.photoPaths.forEach((p, i) => { if (!own(p)) ctx.addIssue({ code: "custom", path: ["photoPaths", i], message: "foreign_path" }); });
  if (v.audioPath && !own(v.audioPath)) ctx.addIssue({ code: "custom", path: ["audioPath"], message: "foreign_path" });
});

export type SubmitResult = { status: 200 | 201 | 400 | 422; body: Record<string, unknown> };

export async function submitReport(input: unknown, citizenId: string, repo: ReportsRepo): Promise<SubmitResult> {
  const parsed = reportInputSchema.safeParse(input);
  if (!parsed.success) {
    return { status: 400, body: { error: "invalid", issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) } };
  }
  const data = parsed.data;

  const already = await repo.findByIdempotency(citizenId, data.idempotencyKey);
  if (already) return { status: 200, body: { ...already, duplicates: [] } };

  const point = { lat: data.lat, lng: data.lng };
  const categoryId = await repo.categoryByKey(data.categoryKey);
  if (!categoryId) return { status: 422, body: { error: "unknown_category" } };
  const municipalityId = await repo.municipalityAt(point);
  if (!municipalityId) return { status: 422, body: { error: "outside_coverage" } };

  const areaId = routeToArea(data.categoryKey, municipalityId, await repo.areaRules(municipalityId));
  const duplicates = findDuplicates({ categoryKey: data.categoryKey, point }, await repo.nearby(point, data.categoryKey));

  let created: StoredReport;
  try {
    created = await repo.insert({
      citizenId, municipalityId, categoryId, areaId, point,
      description: data.description, audioPath: data.audioPath, idempotencyKey: data.idempotencyKey, photoPaths: data.photoPaths,
    });
  } catch (e) {
    // Dos envíos simultáneos con la misma clave (reintento de la cola + el formulario): gana uno, el otro recibe ese mismo reporte.
    if ((e as { code?: string }).code === "23505") {
      const winner = await repo.findByIdempotency(citizenId, data.idempotencyKey);
      if (winner) return { status: 200, body: { ...winner, duplicates: [] } };
    }
    throw e;
  }
  return {
    status: 201,
    body: {
      ...created,
      duplicates: duplicates.map((d) => ({ id: d.id, status: d.status, lat: d.point.lat, lng: d.point.lng, createdAt: d.createdAt.toISOString() })),
    },
  };
}
