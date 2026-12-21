import { beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { IDS, asUser, freshDb } from "./helpers";

const STAFF2 = "00000000-0000-0000-0000-0000000000d2";
let db: PGlite;
let reportId = "";
beforeEach(async () => {
  db = await freshDb();
  await db.query(`insert into profiles(id, role, municipality_id) values ($1, 'staff', $2)`, [STAFF2, IDS.m2]);
  await asUser(db, IDS.citizenA, async () => {
    const r = await db.query<{ id: string }>(
      `insert into reports(citizen_id, municipality_id, category_id, location, idempotency_key, audio_path, description)
       values ($1, $2, $3, point '(0.5,0.25)', 'k', 'k1/nota.webm', 'privado') returning id`, [IDS.citizenA, IDS.m1, IDS.catBache]);
    reportId = r.rows[0].id;
    await db.query(`insert into storage.objects(bucket_id, name, owner) values ('evidence', 'k1/nota.webm', $1), ('evidence', 'k2/otra.webm', $1)`, [IDS.citizenA]);
  });
});

const files = (uid: string) => asUser(db, uid, async () => (await db.query<{ name: string }>(`select name from storage.objects`)).rows.map((r) => r.name));
const support = (uid: string) => asUser(db, uid, async () => { await db.query(`insert into report_supports(report_id, user_id) values ($1, $2)`, [reportId, uid]); });
const setStatus = (s: string) => asUser(db, IDS.staff1, async () => { await db.query(`update reports set status = $2 where id = $1`, [reportId, s]); });

test("la nota de voz la abre el personal de ese municipio, y nadie más", async () => {
  expect(await files(IDS.staff1)).toEqual(["k1/nota.webm"]);
  expect(await files(STAFF2)).toEqual([]);
  await support(IDS.citizenB);
  expect(await files(IDS.citizenB)).toEqual([]);
});

describe("supported_report", () => {
  const view = (uid: string) => asUser(db, uid, async () =>
    (await db.query<{ r: Record<string, unknown> | null }>(`select supported_report($1) as r`, [reportId])).rows[0].r);

  test("solo responde a quien se sumó", async () => {
    expect(await view(IDS.citizenB)).toBeNull();
    await support(IDS.citizenB);
    await setStatus("asignado");
    const r = await view(IDS.citizenB);
    expect(r).toMatchObject({ status: "asignado", category: "Bache", lat: 0.25, lng: 0.5, supports: 1 });
    expect((r!.events as { status: string }[]).map((e) => e.status)).toEqual(["recibido", "asignado"]);
  });

  test("no revela descripción, voz ni autor", async () => {
    await support(IDS.citizenB);
    const text = JSON.stringify(await view(IDS.citizenB));
    expect(text).not.toContain("privado");
    expect(text).not.toContain("nota.webm");
    expect(text).not.toContain(IDS.citizenA);
  });

  test("anon no puede llamarla", async () => {
    await db.exec(`set role anon`);
    await expect(db.query(`select supported_report($1)`, [reportId])).rejects.toThrow(/permission denied/i);
    await db.exec(`reset role`);
  });
});

describe("avisos en el teléfono", () => {
  const save = (uid: string, endpoint: string) => asUser(db, uid, async () => { await db.query(`select save_push_subscription($1, 'p', 'a')`, [endpoint]); });
  const targets = (uid: string) => asUser(db, uid, async () =>
    (await db.query<{ endpoint: string; message: string }>(`select * from push_targets($1) order by endpoint`, [reportId])).rows);

  test("llegan a quien reportó y a quien se sumó, con el último mensaje", async () => {
    await save(IDS.citizenA, "https://p.test/a");
    await save(IDS.citizenB, "https://p.test/b");
    await setStatus("asignado");
    expect((await targets(IDS.staff1)).map((t) => t.endpoint)).toEqual(["https://p.test/a"]);
    await support(IDS.citizenB);
    await setStatus("en_proceso");
    const t = await targets(IDS.staff1);
    expect(t.map((x) => x.endpoint)).toEqual(["https://p.test/a", "https://p.test/b"]);
    expect(t.every((x) => x.message.includes("En proceso"))).toBe(true);
  });

  test("un vecino u otro municipio no ven los teléfonos, ni leyendo la tabla", async () => {
    await save(IDS.citizenA, "https://p.test/a");
    await setStatus("asignado");
    expect(await targets(IDS.citizenA)).toEqual([]);
    expect(await targets(STAFF2)).toEqual([]);
    await asUser(db, IDS.citizenA, async () => { await expect(db.query(`select * from push_subscriptions`)).rejects.toThrow(/permission denied/i); });
  });

  test("el mismo teléfono pasa a la sesión nueva, y cada persona conserva cinco", async () => {
    await save(IDS.citizenA, "https://p.test/a");
    await save(IDS.citizenB, "https://p.test/a");
    const r = await db.query<{ user_id: string }>(`select user_id from push_subscriptions`);
    expect(r.rows).toEqual([{ user_id: IDS.citizenB }]);
    for (let i = 0; i < 7; i++) await save(IDS.citizenB, `https://p.test/${i}`);
    expect((await db.query(`select 1 from push_subscriptions`)).rows).toHaveLength(5);
  });

  test("cada quien borra solo lo suyo; el personal solo limpia teléfonos de su reclamo", async () => {
    await save(IDS.citizenA, "https://p.test/a");
    await save(IDS.citizenB, "https://p.test/b");
    await setStatus("asignado");
    await asUser(db, IDS.citizenB, async () => { await db.query(`select delete_push_subscription('https://p.test/a')`); });
    await asUser(db, IDS.citizenB, async () => { await db.query(`select drop_dead_push($1, 'https://p.test/a')`, [reportId]); });
    await asUser(db, IDS.staff1, async () => { await db.query(`select drop_dead_push($1, 'https://p.test/b')`, [reportId]); });
    expect((await db.query(`select 1 from push_subscriptions`)).rows).toHaveLength(2);
    await asUser(db, IDS.staff1, async () => { await db.query(`select drop_dead_push($1, 'https://p.test/a')`, [reportId]); });
    await asUser(db, IDS.citizenB, async () => { await db.query(`select delete_push_subscription('https://p.test/b')`); });
    expect((await db.query(`select 1 from push_subscriptions`)).rows).toHaveLength(0);
  });
});
