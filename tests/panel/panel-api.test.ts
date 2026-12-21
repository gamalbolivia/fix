import { describe, expect, test, vi } from "vitest";
import { exportCsv, toCsv, updateReport, type PanelRepo, type ExportRow } from "@/server/panel";

const staff = { id: "s1", municipalityId: "m1" };
const repo = (over: Partial<PanelRepo> = {}): PanelRepo => ({
  get: async () => ({ id: "r1", municipalityId: "m1", status: "recibido", areaId: null }),
  areaInMunicipality: async () => true,
  update: vi.fn(async () => {}),
  listForExport: vi.fn(async () => []),
  ...over,
});

describe("updateReport (PATCH /api/panel/reports/[id])", () => {
  test("a valid transition is applied", async () => {
    const r = repo();
    expect(await updateReport({ status: "asignado" }, "r1", staff, r)).toMatchObject({ status: 200 });
    expect(r.update).toHaveBeenCalledWith("r1", { status: "asignado" });
  });

  test("an invalid transition answers 409 and changes nothing", async () => {
    const r = repo();
    const res = await updateReport({ status: "resuelto" }, "r1", staff, r);
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: "invalid_transition" });
    expect(r.update).not.toHaveBeenCalled();
  });

  test("a finished report cannot be reopened", async () => {
    const r = repo({ get: async () => ({ id: "r1", municipalityId: "m1", status: "resuelto", areaId: null }) });
    expect((await updateReport({ status: "en_proceso" }, "r1", staff, r)).status).toBe(409);
  });

  test("a report from another municipality looks like it does not exist (404)", async () => {
    const r = repo({ get: async () => ({ id: "r1", municipalityId: "m2", status: "recibido", areaId: null }) });
    expect((await updateReport({ status: "asignado" }, "r1", staff, r)).status).toBe(404);
    expect((await updateReport({ status: "asignado" }, "r1", staff, repo({ get: async () => null }))).status).toBe(404);
  });

  test("an area from another municipality is rejected", async () => {
    const r = repo({ areaInMunicipality: async () => false });
    expect((await updateReport({ areaId: "a-other" }, "r1", staff, r)).status).toBe(400);
    expect(r.update).not.toHaveBeenCalled();
  });

  test("unknown status or empty body is a 400", async () => {
    expect((await updateReport({ status: "inventado" }, "r1", staff, repo())).status).toBe(400);
    expect((await updateReport({}, "r1", staff, repo())).status).toBe(400);
  });

  test("solo un cambio real de estado dispara el aviso", async () => {
    expect((await updateReport({ status: "asignado" }, "r1", staff, repo())).statusChanged).toBe(true);
    expect((await updateReport({ status: "recibido" }, "r1", staff, repo())).statusChanged).toBe(false);
    expect((await updateReport({ areaId: "a1" }, "r1", staff, repo())).statusChanged).toBe(false);
    expect((await updateReport({ status: "resuelto" }, "r1", staff, repo())).statusChanged).toBeFalsy();
  });

  test("status and area can change together", async () => {
    const r = repo();
    await updateReport({ status: "asignado", areaId: "a1" }, "r1", staff, r);
    expect(r.update).toHaveBeenCalledWith("r1", { status: "asignado", areaId: "a1" });
  });
});

const rows: ExportRow[] = [
  { trackingCode: "FIX-000001", category: "Bache", status: "resuelto", area: "Obras", createdAt: "2026-12-01T10:00:00Z", resolvedAt: "2026-12-03T10:00:00Z" },
  { trackingCode: "FIX-000002", category: "Basura, acumulada", status: "recibido", area: "", createdAt: "2026-12-02T10:00:00Z", resolvedAt: null },
];

describe("toCsv", () => {
  test("headers are codigo,categoria,estado,area,creado,resuelto in that order", () => {
    expect(toCsv(rows).split("\n")[0]).toBe("codigo,categoria,estado,area,creado,resuelto");
  });

  test("one line per report, empty resuelto when unresolved, commas quoted", () => {
    const lines = toCsv(rows).split("\n");
    expect(lines[1]).toBe("FIX-000001,Bache,resuelto,Obras,2026-12-01T10:00:00Z,2026-12-03T10:00:00Z");
    expect(lines[2]).toBe('FIX-000002,"Basura, acumulada",recibido,,2026-12-02T10:00:00Z,');
  });

  test("cells that a spreadsheet would run as a formula are neutralised", () => {
    const evil: ExportRow = { ...rows[0], area: "=HYPERLINK(\"http://x\")", category: "+cmd" };
    const line = toCsv([evil]).split("\n")[1];
    expect(line).toContain("'=HYPERLINK");
    expect(line).toContain("'+cmd");
  });
});

describe("exportCsv (GET /api/panel/export)", () => {
  test("always filters by the staff's own municipality and passes the requested filters", async () => {
    const r = repo();
    await exportCsv({ from: "2026-12-01", to: "2026-12-31", status: "resuelto" }, staff, r);
    expect(r.listForExport).toHaveBeenCalledWith({ municipalityId: "m1", from: "2026-12-01", to: "2026-12-31", status: "resuelto" });
  });

  test("returns CSV with the headers even when nothing matches", async () => {
    const res = await exportCsv({}, staff, repo());
    expect(res.status).toBe(200);
    expect(res.body).toBe("codigo,categoria,estado,area,creado,resuelto");
  });

  test("a bad date or status is a 400", async () => {
    expect((await exportCsv({ from: "ayer" }, staff, repo())).status).toBe(400);
    expect((await exportCsv({ status: "x" }, staff, repo())).status).toBe(400);
  });
});

describe("updateReport: motivo y foto de después", () => {
  test("rechazar exige un motivo", async () => {
    const r = repo();
    expect((await updateReport({ status: "rechazado" }, "r1", staff, r)).body).toMatchObject({ error: "reason_required" });
    expect((await updateReport({ status: "rechazado", note: "   " }, "r1", staff, r)).status).toBe(400);
    expect(r.update).not.toHaveBeenCalled();
    expect((await updateReport({ status: "rechazado", note: "Es propiedad privada" }, "r1", staff, r)).status).toBe(200);
    expect(r.update).toHaveBeenCalledWith("r1", { status: "rechazado", note: "Es propiedad privada" });
  });

  test("al resolver se guarda la foto de después de ese mismo reclamo", async () => {
    const addResolutionPhoto = vi.fn(async () => {});
    const r = repo({ get: async () => ({ id: "r1", municipalityId: "m1", status: "en_proceso", areaId: null }), addResolutionPhoto });
    const ok = await updateReport({ status: "resuelto", resolutionPhotoPath: "resolution/r1/abc.jpg" }, "r1", staff, r);
    expect(ok.status).toBe(200);
    expect(r.update).toHaveBeenCalledWith("r1", { status: "resuelto" });
    expect(addResolutionPhoto).toHaveBeenCalledWith("r1", "resolution/r1/abc.jpg");
    const other = await updateReport({ status: "resuelto", resolutionPhotoPath: "resolution/r2/abc.jpg" }, "r1", staff, r);
    expect(other.status).toBe(400);
  });
});
