import { beforeEach, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { IDS, asUser, freshDb } from "./helpers";

let db: PGlite;
beforeEach(async () => { db = await freshDb(); });

test("nearby_reports returns only same-category reports within the radius, nearest first", async () => {
  await asUser(db, IDS.citizenA, async () => {
    for (const [i, lat] of [0.5, 0.5007, 0.5001].entries()) {
      await db.query(
        `insert into reports(citizen_id, municipality_id, category_id, location, idempotency_key)
         values ($1, $2, $3, point '(0.5,${lat})', $4)`, [IDS.citizenA, IDS.m1, IDS.catBache, `k${i}`]);
    }
    const r = await db.query<{ distance_m: number }>(`select * from nearby_reports(0.5, 0.5, 50, 'bache')`);
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0].distance_m).toBeLessThan(r.rows[1].distance_m);
    const other = await db.query(`select * from nearby_reports(0.5, 0.5, 50, 'basura')`);
    expect(other.rows).toHaveLength(0);
  });
});

test("nearby_reports also returns the category and the last update, without personal data", async () => {
  await asUser(db, IDS.citizenA, async () => {
    await db.query(
      `insert into reports(citizen_id, municipality_id, category_id, location, idempotency_key)
       values ($1, $2, $3, point '(0.5,0.5)', 'k')`, [IDS.citizenA, IDS.m1, IDS.catBache]);
    const r = await db.query<Record<string, unknown>>(`select * from nearby_reports(0.5, 0.5, 50, null)`);
    expect(r.rows[0]).toMatchObject({ category_key: "bache", category_label: expect.any(String) });
    expect(new Date(r.rows[0].updated_at as string).getTime()).not.toBeNaN();
    expect(Object.keys(r.rows[0])).not.toContain("citizen_id");
    expect(Object.keys(r.rows[0])).not.toContain("description");
  });
});

test("updated_at moves when staff change the status", async () => {
  await asUser(db, IDS.citizenA, async () => {
    await db.query(
      `insert into reports(citizen_id, municipality_id, category_id, location, idempotency_key)
       values ($1, $2, $3, point '(0.5,0.5)', 'k')`, [IDS.citizenA, IDS.m1, IDS.catBache]);
  });
  const before = (await db.query<{ updated_at: string }>(`select updated_at from public_reports`)).rows[0].updated_at;
  await db.query(`update report_events set created_at = created_at - interval '40 days'`);
  const old = (await db.query<{ updated_at: string }>(`select updated_at from public_reports`)).rows[0].updated_at;
  expect(new Date(old).getTime()).toBeLessThan(new Date(before).getTime());
});
