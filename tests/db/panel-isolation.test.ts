import { beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { IDS, asUser, freshDb } from "./helpers";

let db: PGlite;
beforeEach(async () => { db = await freshDb(); });

describe("municipal staff isolation", () => {
  test("staff of one municipality never sees reports (or their events) from another", async () => {
    await asUser(db, IDS.citizenA, async () => {
      await db.query(`insert into reports(citizen_id, municipality_id, category_id, location, idempotency_key) values ($1,$2,$3,point '(0.5,0.5)','a')`, [IDS.citizenA, IDS.m1, IDS.catBache]);
      await db.query(`insert into reports(citizen_id, municipality_id, category_id, location, idempotency_key) values ($1,$2,$3,point '(2.5,2.5)','b')`, [IDS.citizenA, IDS.m2, IDS.catBache]);
    });
    await asUser(db, IDS.staff1, async () => {
      const r = await db.query<{ municipality_id: string }>(`select municipality_id from reports`);
      expect(r.rows.map((x) => x.municipality_id)).toEqual([IDS.m1]);
      const e = await db.query(`select * from report_events`);
      expect(e.rows).toHaveLength(1);
    });
  });
});
