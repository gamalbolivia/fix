import { beforeEach, describe, expect, test, vi, type Mock } from "vitest";
import { submitReport, type ReportsRepo, type StoredReport } from "../../src/server/reports";
import type { ExistingReport } from "../../src/domain/duplicates";

const valid = {
  idempotencyKey: "11111111-2222-3333-4444-555555555555",
  categoryKey: "bache", lat: -17.395, lng: -66.265, description: "Hueco grande", photoPaths: ["11111111-2222-3333-4444-555555555555/a.jpg"],
};
let stored: StoredReport[];
let repo: ReportsRepo;
let existing: ExistingReport[];
let insert: Mock<ReportsRepo["insert"]>;

beforeEach(() => {
  stored = [];
  existing = [];
  insert = vi.fn(async () => {
    const r: StoredReport = { id: `id-${stored.length + 1}`, trackingCode: "FIX-ABC123", status: "recibido" };
    stored.push(r);
    return r;
  });
  repo = {
    findByIdempotency: async () => stored[0] ?? null,
    municipalityAt: async (p) => (p.lat < -17 && p.lat > -18 ? "muni-1" : null),
    categoryByKey: async (k) => (k === "bache" ? "cat-1" : null),
    areaRules: async () => [{ municipalityId: "muni-1", categoryKey: "bache", areaId: "area-obras" }],
    nearby: async () => existing,
    insert,
  };
});

describe("submitReport", () => {
  test("rejects coordinates out of range", async () => {
    for (const bad of [{ lat: 95 }, { lat: -91 }, { lng: 181 }, { lng: -200 }]) {
      const r = await submitReport({ ...valid, ...bad }, "u1", repo);
      expect(r.status).toBe(400);
    }
  });

  test("rejects more than 4 photos", async () => {
    const folder = valid.idempotencyKey;
    const r = await submitReport({ ...valid, photoPaths: [1, 2, 3, 4, 5].map((n) => `${folder}/${n}.jpg`) }, "u1", repo);
    expect(r.status).toBe(400);
  });

  test("sending twice with the same idempotencyKey returns the same id and inserts once", async () => {
    const first = await submitReport(valid, "u1", repo);
    const second = await submitReport(valid, "u1", repo);
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect((second.body as { id: string }).id).toBe((first.body as { id: string }).id);
    expect(insert).toHaveBeenCalledTimes(1);
  });

  test("a location outside every municipality answers 422 outside_coverage and inserts nothing", async () => {
    const r = await submitReport({ ...valid, lat: 40.4, lng: -3.7 }, "u1", repo);
    expect(r).toMatchObject({ status: 422, body: { error: "outside_coverage" } });
    expect(insert).not.toHaveBeenCalled();
  });

  test("an unknown category answers 422 unknown_category", async () => {
    const r = await submitReport({ ...valid, categoryKey: "ovni" }, "u1", repo);
    expect(r).toMatchObject({ status: 422, body: { error: "unknown_category" } });
  });

  test("a valid report is routed to the area, gets a FIX- code and starts as recibido", async () => {
    const r = await submitReport(valid, "u1", repo);
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ trackingCode: expect.stringMatching(/^FIX-/), status: "recibido", duplicates: [] });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      citizenId: "u1", municipalityId: "muni-1", categoryId: "cat-1", areaId: "area-obras",
      photoPaths: ["11111111-2222-3333-4444-555555555555/a.jpg"], idempotencyKey: valid.idempotencyKey,
    }));
  });

  test("nearby open reports of the same category are returned as duplicates", async () => {
    existing = [{ id: "old", categoryKey: "bache", status: "recibido", createdAt: new Date(), point: { lat: -17.39501, lng: -66.265 } }];
    const r = await submitReport(valid, "u1", repo);
    expect((r.body as { duplicates: { id: string }[] }).duplicates.map((d) => d.id)).toEqual(["old"]);
  });

  test("evidence from a folder that is not this report's own is rejected", async () => {
    const r = await submitReport({ ...valid, photoPaths: ["otro-usuario/foto.jpg"] }, "u1", repo);
    expect(r.status).toBe(400);
    expect(insert).not.toHaveBeenCalled();
    expect((await submitReport({ ...valid, audioPath: "../../x.webm" }, "u1", repo)).status).toBe(400);
  });

  test("two sends of the same key at once create one report: the loser gets the winner's report", async () => {
    const winner: StoredReport = { id: "won", trackingCode: "FIX-WINNER", status: "recibido" };
    let lookups = 0;
    repo.findByIdempotency = vi.fn(async () => (++lookups === 1 ? null : winner));
    insert.mockRejectedValueOnce(Object.assign(new Error("duplicate key"), { code: "23505" }));
    const r = await submitReport(valid, "u1", repo);
    expect(r).toMatchObject({ status: 200, body: { id: "won", trackingCode: "FIX-WINNER" } });
  });

  test("any other insert failure is not hidden", async () => {
    insert.mockRejectedValueOnce(new Error("connection reset"));
    await expect(submitReport(valid, "u1", repo)).rejects.toThrow("connection reset");
  });
});
