import { beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { IDS, asUser, freshDb } from "./helpers";

let db: PGlite;
let reportId = "";
beforeEach(async () => {
  db = await freshDb();
  await asUser(db, IDS.citizenA, async () => {
    const r = await db.query<{ id: string }>(
      `insert into reports(citizen_id, municipality_id, category_id, location, idempotency_key)
       values ($1, $2, $3, point '(0.5,0.5)', 'k') returning id`, [IDS.citizenA, IDS.m1, IDS.catBache]);
    reportId = r.rows[0].id;
  });
});

const events = () => db.query<{ from_status: string | null; to_status: string; actor_id: string | null }>(
  `select from_status, to_status, actor_id from report_events where report_id = $1 order by created_at, to_status`, [reportId]);

describe("report events and guards", () => {
  test("creating a report records the initial recibido event", async () => {
    await asUser(db, IDS.citizenA, async () => {
      expect((await events()).rows).toEqual([{ from_status: null, to_status: "recibido", actor_id: IDS.citizenA }]);
    });
  });

  test("a status change by staff records who changed it and sets resolved_at on resuelto", async () => {
    await asUser(db, IDS.staff1, async () => {
      for (const s of ["asignado", "en_proceso", "resuelto"]) await db.query(`update reports set status = $2 where id = $1`, [reportId, s]);
      const e = (await events()).rows;
      expect(e.map((x) => x.to_status)).toEqual(expect.arrayContaining(["asignado", "en_proceso", "resuelto"]));
      expect(e.find((x) => x.to_status === "resuelto")).toMatchObject({ from_status: "en_proceso", actor_id: IDS.staff1 });
      const r = await db.query<{ resolved_at: string | null }>(`select resolved_at from reports where id = $1`, [reportId]);
      expect(r.rows[0].resolved_at).not.toBeNull();
    });
  });

  test("an invalid transition is rejected by the database", async () => {
    await asUser(db, IDS.staff1, async () => {
      await expect(db.query(`update reports set status = 'resuelto' where id = $1`, [reportId])).rejects.toThrow(/invalid status transition/);
    });
  });

  test("staff can change status and area but not the citizen's content", async () => {
    await asUser(db, IDS.staff1, async () => {
      await expect(db.query(`update reports set description = 'otra cosa' where id = $1`, [reportId])).rejects.toThrow(/permission denied/i);
      await expect(db.query(`update reports set citizen_id = $2 where id = $1`, [reportId, IDS.citizenB])).rejects.toThrow(/permission denied/i);
    });
  });
});
