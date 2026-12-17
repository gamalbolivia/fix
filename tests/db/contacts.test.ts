import { beforeEach, expect, test } from "vitest";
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

test("the author can leave a contact for their own report and read it back", async () => {
  await asUser(db, IDS.citizenA, async () => {
    await db.query(`insert into report_contacts(report_id, email, phone) values ($1, 'a@b.co', '+59171234567')`, [reportId]);
    expect((await db.query(`select email from report_contacts where report_id = $1`, [reportId])).rows).toEqual([{ email: "a@b.co" }]);
  });
});

test("someone else cannot attach a contact to a report that is not theirs", async () => {
  await asUser(db, IDS.citizenB, async () => {
    await expect(db.query(`insert into report_contacts(report_id, email) values ($1, 'x@y.co')`, [reportId])).rejects.toThrow();
  });
});

test("another citizen cannot read the contact; staff of the same municipality can; staff of another cannot", async () => {
  await asUser(db, IDS.citizenA, async () => { await db.query(`insert into report_contacts(report_id, email) values ($1, 'a@b.co')`, [reportId]); });
  await asUser(db, IDS.citizenB, async () => { expect((await db.query(`select * from report_contacts`)).rows).toHaveLength(0); });
  await asUser(db, IDS.staff1, async () => { expect((await db.query(`select * from report_contacts`)).rows).toHaveLength(1); });
  await db.exec(`insert into profiles(id, role, municipality_id) values ('00000000-0000-0000-0000-0000000000d2', 'staff', '${IDS.m2}')`);
  await asUser(db, "00000000-0000-0000-0000-0000000000d2", async () => { expect((await db.query(`select * from report_contacts`)).rows).toHaveLength(0); });
});

test("a contact needs an email or a phone, and the public view never exposes it", async () => {
  await asUser(db, IDS.citizenA, async () => {
    await expect(db.query(`insert into report_contacts(report_id) values ($1)`, [reportId])).rejects.toThrow();
  });
  const cols = (await db.query<{ column_name: string }>(`select column_name from information_schema.columns where table_name = 'public_reports'`)).rows.map((c) => c.column_name);
  expect(cols).not.toContain("email");
  expect(cols).not.toContain("phone");
});
