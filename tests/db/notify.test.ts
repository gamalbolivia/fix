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

const inbox = (uid: string) => asUser(db, uid, async () =>
  (await db.query<{ message: string; report_id: string; read_at: string | null; id: string }>(
    `select id, message, report_id, read_at from notifications order by created_at, id`)).rows);

describe("status-change notifications", () => {
  test("creating a report does not notify anyone", async () => {
    expect(await inbox(IDS.citizenA)).toEqual([]);
  });

  test("a status change notifies the author in Spanish, naming the new state and the code", async () => {
    await asUser(db, IDS.staff1, async () => { await db.query(`update reports set status = 'asignado' where id = $1`, [reportId]); });
    const [n] = await inbox(IDS.citizenA);
    expect(n.report_id).toBe(reportId);
    expect(n.message).toMatch(/^Tu reclamo FIX-[A-Z0-9]{6} /);
    expect(n.message).toContain("Asignado");
  });

  test("citizens who pressed 'me afecta también' are notified too, others are not", async () => {
    await asUser(db, IDS.citizenB, async () => { await db.query(`insert into report_supports(report_id, user_id) values ($1, $2)`, [reportId, IDS.citizenB]); });
    await asUser(db, IDS.staff1, async () => {
      await db.query(`update reports set status = 'asignado' where id = $1`, [reportId]);
      await db.query(`update reports set status = 'en_proceso' where id = $1`, [reportId]);
    });
    expect((await inbox(IDS.citizenB)).map((n) => n.message.includes("En proceso") || n.message.includes("Asignado"))).toEqual([true, true]);
    expect(await inbox(IDS.citizenA)).toHaveLength(2);
    expect(await inbox(IDS.staff1)).toHaveLength(0);
  });

  test("the author who also supported is notified once per change", async () => {
    await asUser(db, IDS.citizenA, async () => { await db.query(`insert into report_supports(report_id, user_id) values ($1, $2)`, [reportId, IDS.citizenA]); });
    await asUser(db, IDS.staff1, async () => { await db.query(`update reports set status = 'asignado' where id = $1`, [reportId]); });
    expect(await inbox(IDS.citizenA)).toHaveLength(1);
  });

  test("a citizen reads only their own notifications and can mark them read, nothing else", async () => {
    await asUser(db, IDS.staff1, async () => { await db.query(`update reports set status = 'asignado' where id = $1`, [reportId]); });
    expect(await inbox(IDS.citizenB)).toEqual([]);
    const [n] = await inbox(IDS.citizenA);
    await asUser(db, IDS.citizenA, async () => {
      await db.query(`update notifications set read_at = now() where id = $1`, [n.id]);
      await expect(db.query(`update notifications set message = 'x' where id = $1`, [n.id])).rejects.toThrow(/permission denied/i);
      await expect(db.query(`insert into notifications(user_id, report_id, message) values ($1, $2, 'falsa')`, [IDS.citizenA, reportId])).rejects.toThrow();
    });
    expect((await inbox(IDS.citizenA))[0].read_at).not.toBeNull();
  });
});
