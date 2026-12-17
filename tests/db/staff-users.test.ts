import { beforeEach, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { IDS, asUser, freshDb } from "./helpers";

let db: PGlite;
beforeEach(async () => {
  db = await freshDb();
  await db.exec(`insert into auth.users(id, email, is_anonymous) values
    ('${IDS.citizenA}', null, true), ('${IDS.citizenB}', 'real@x.co', false)`);
  for (const [who, key] of [[IDS.citizenA, "k1"], [IDS.citizenA, "k2"], [IDS.citizenB, "k3"]] as const) {
    await asUser(db, who, async () => {
      await db.query(`insert into reports(citizen_id, municipality_id, category_id, location, idempotency_key)
        values ($1, $2, $3, point '(0.5,0.5)', $4)`, [who, IDS.m1, IDS.catBache, key]);
    });
  }
});

test("el personal ve a los usuarios de su municipio con conteos y contacto", async () => {
  await asUser(db, IDS.staff1, async () => {
    const rows = (await db.query<{ user_id: string; is_anonymous: boolean; email: string | null; reports_count: string }>(`select * from staff_users()`)).rows;
    expect(rows).toHaveLength(2);
    const anon = rows.find((r) => r.user_id === IDS.citizenA)!;
    expect(anon.is_anonymous).toBe(true);
    expect(anon.email).toBeNull();
    expect(Number(anon.reports_count)).toBe(2);
    expect(rows.find((r) => r.user_id === IDS.citizenB)!.email).toBe("real@x.co");
  });
});

test("un ciudadano no ve usuarios", async () => {
  await asUser(db, IDS.citizenA, async () => {
    expect((await db.query(`select * from staff_users()`)).rows).toHaveLength(0);
  });
});
