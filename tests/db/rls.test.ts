import { beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { IDS, asUser, freshDb } from "./helpers";

let db: PGlite;

const insertReport = (citizen: string, muni: string, key: string, point = "(0.5,0.5)") =>
  db.query(
    `insert into reports(citizen_id, municipality_id, category_id, location, description, idempotency_key)
     values ($1, $2, $3, point '${point}', 'secreto', $4) returning id`,
    [citizen, muni, IDS.catBache, key],
  );

beforeEach(async () => {
  db = await freshDb();
});

describe("reports RLS", () => {
  test("citizen cannot read another citizen's private fields", async () => {
    await asUser(db, IDS.citizenB, async () => {
      await insertReport(IDS.citizenB, IDS.m1, "k-b");
    });
    await asUser(db, IDS.citizenA, async () => {
      const r = await db.query(`select * from reports where citizen_id = $1`, [IDS.citizenB]);
      expect(r.rows).toHaveLength(0);
    });
  });

  test("citizen can read public fields of nearby reports", async () => {
    await asUser(db, IDS.citizenB, async () => {
      await insertReport(IDS.citizenB, IDS.m1, "k-b");
    });
    await asUser(db, IDS.citizenA, async () => {
      const r = await db.query<Record<string, unknown>>(`select * from public_reports`);
      expect(r.rows).toHaveLength(1);
      expect(Object.keys(r.rows[0])).not.toContain("citizen_id");
      expect(Object.keys(r.rows[0])).not.toContain("description");
    });
  });

  test("staff can update status only inside own municipality", async () => {
    let inOwn = "";
    let inOther = "";
    await asUser(db, IDS.citizenA, async () => {
      inOwn = (await insertReport(IDS.citizenA, IDS.m1, "k-1")).rows[0].id as string;
      inOther = (await insertReport(IDS.citizenA, IDS.m2, "k-2", "(2.5,2.5)")).rows[0].id as string;
    });
    await asUser(db, IDS.staff1, async () => {
      const own = await db.query(`update reports set status = 'asignado' where id = $1`, [inOwn]);
      const other = await db.query(`update reports set status = 'asignado' where id = $1`, [inOther]);
      expect(own.affectedRows).toBe(1);
      expect(other.affectedRows).toBe(0);
    });
  });

  test("duplicate idempotency_key is rejected", async () => {
    await asUser(db, IDS.citizenA, async () => {
      await insertReport(IDS.citizenA, IDS.m1, "same");
      await expect(insertReport(IDS.citizenA, IDS.m1, "same")).rejects.toThrow(/duplicate key|unique/i);
    });
  });
});
