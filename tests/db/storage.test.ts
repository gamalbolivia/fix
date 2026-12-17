import { beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { IDS, asUser, freshDb } from "./helpers";

let db: PGlite;
beforeEach(async () => { db = await freshDb(); });

const put = (uid: string, name: string) =>
  db.query(`insert into storage.objects(bucket_id, name, owner) values ('evidence', $1, $2)`, [name, uid]);

describe("evidence bucket policies", () => {
  test("the evidence bucket is private", async () => {
    const r = await db.query<{ public: boolean }>(`select public from storage.buckets where id = 'evidence'`);
    expect(r.rows[0].public).toBe(false);
  });

  test("a citizen can overwrite their own voice note when a send is retried (upsert needs UPDATE)", async () => {
    await asUser(db, IDS.citizenA, async () => {
      await put(IDS.citizenA, "k1/nota.webm");
      const r = await db.query(`update storage.objects set name = name where bucket_id = 'evidence' and name = 'k1/nota.webm'`);
      expect(r.affectedRows).toBe(1);
    });
  });

  test("a citizen cannot overwrite someone else's file", async () => {
    await asUser(db, IDS.citizenA, async () => { await put(IDS.citizenA, "k1/nota.webm"); });
    await asUser(db, IDS.citizenB, async () => {
      const r = await db.query(`update storage.objects set name = name where bucket_id = 'evidence' and name = 'k1/nota.webm'`);
      expect(r.affectedRows).toBe(0);
    });
  });

  test("a citizen cannot read someone else's file; the owner can", async () => {
    await asUser(db, IDS.citizenA, async () => { await put(IDS.citizenA, "k1/a.jpg"); });
    await asUser(db, IDS.citizenB, async () => { expect((await db.query(`select 1 from storage.objects`)).rows).toHaveLength(0); });
    await asUser(db, IDS.citizenA, async () => { expect((await db.query(`select 1 from storage.objects`)).rows).toHaveLength(1); });
  });
});
