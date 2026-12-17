import { describe, expect, test } from "vitest";
import { IDS, asUser, freshDb } from "./helpers";

describe("happy path, end to end in the database", () => {
  test("citizen reports, staff moves it along, citizen gets a notice for every change; a bystander gets none", async () => {
    const db = await freshDb();
    let id = "";
    await asUser(db, IDS.citizenA, async () => {
      const r = await db.query<{ id: string; tracking_code: string; status: string }>(
        `insert into reports(citizen_id, municipality_id, category_id, location, idempotency_key)
         values ($1,$2,$3,point '(0.5,0.5)','happy') returning id, tracking_code, status`, [IDS.citizenA, IDS.m1, IDS.catBache]);
      id = r.rows[0].id;
      expect(r.rows[0].tracking_code).toMatch(/^FIX-[A-Z0-9]{6}$/);
      expect(r.rows[0].status).toBe("recibido");
    });
    await asUser(db, IDS.staff1, async () => {
      for (const s of ["asignado", "en_proceso", "resuelto"]) await db.query(`update reports set status = $2 where id = $1`, [id, s]);
    });
    await asUser(db, IDS.citizenA, async () => {
      const notes = await db.query<{ message: string }>(`select message from notifications order by created_at, id`);
      expect(notes.rows).toHaveLength(3);
      expect(notes.rows.at(-1)!.message).toContain("Resuelto");
      const ev = await db.query<{ to_status: string }>(`select to_status from report_events where report_id = $1 order by created_at, to_status`, [id]);
      expect(ev.rows.map((e) => e.to_status).sort()).toEqual(["asignado", "en_proceso", "recibido", "resuelto"]);
    });
    await asUser(db, IDS.citizenB, async () => {
      expect((await db.query(`select * from notifications`)).rows).toHaveLength(0);
    });
  });
});
