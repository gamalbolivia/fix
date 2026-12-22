import { beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { IDS, asUser, freshDb } from "./helpers";

let db: PGlite;
const AREA = "00000000-0000-0000-0000-0000000000e1";
type Row = { id: string; kind: string; recipient: string; payload: Record<string, unknown> };
const claim = async (batch = 10) => (await db.query<Row>(`select * from mail_claim($1)`, [batch])).rows;
const outbox = async () => (await db.query<{ status: string; attempts: number; recipient: string }>(`select * from mail_outbox order by created_at`)).rows;
async function report(key: string, extra: { muni?: string; age?: string; area?: string | null } = {}) {
  const r = await db.query<{ id: string }>(
    `insert into reports(citizen_id, municipality_id, category_id, area_id, location, description, idempotency_key, created_at)
     values ($1,$2,$3,$4,point '(0.5,0.25)','Hueco <b>grande</b>',$5, now() - $6::interval) returning id`,
    [IDS.citizenA, extra.muni ?? IDS.m1, IDS.catBache, extra.area ?? null, key, extra.age ?? "10 minutes"]);
  return r.rows[0].id;
}
const recipient = (kind: string, email: string, area: string | null = null, muni = IDS.m1) =>
  db.query(`insert into mail_recipients(municipality_id, kind, email, area_id, since) values ($1,$2,$3,$4, now() - interval '1 hour')`, [muni, kind, email, area]);

beforeEach(async () => {
  db = await freshDb();
  await db.query(`insert into areas(id, municipality_id, name) values ($1,$2,'Obras')`, [AREA, IDS.m1]);
  await db.exec(`update mail_settings set enabled = true, from_email = 'fix@example.com'`);
});

describe("cola de reclamos", () => {
  test("nace apagada y sin destinatarios", async () => {
    const fresh = await freshDb();
    expect((await fresh.query(`select enabled, from_email from mail_settings`)).rows).toEqual([{ enabled: false, from_email: null }]);
    expect((await fresh.query(`select 1 from mail_recipients`)).rows).toHaveLength(0);
  });

  test("apagada no envía nada", async () => {
    await recipient("reclamo", "a@gam.bo"); await report("k1");
    await db.exec(`update mail_settings set enabled = false`);
    expect(await claim()).toHaveLength(0);
  });

  test("envía cada reclamo una sola vez, con lo necesario y sin el contacto del vecino", async () => {
    await recipient("reclamo", "a@gam.bo"); await recipient("reclamo", "a@gam.bo", AREA);
    const id = await report("k1", { area: AREA });
    await db.query(`insert into report_photos(report_id, path) values ($1,'k1/a.jpg')`, [id]);
    await db.query(`insert into report_photos(report_id, path, kind) values ($1,'k1/z.jpg','resolution')`, [id]);
    await db.query(`insert into report_contacts(report_id, phone) values ($1,'+59170000000')`, [id]);
    const rows = await claim();
    expect(rows).toHaveLength(1);
    expect(rows[0].payload).toMatchObject({ reportId: id, category: "Bache", area: "Obras", lat: 0.25, lng: 0.5, hasContact: true, hasAudio: false, photos: ["k1/a.jpg"] });
    expect(JSON.stringify(rows[0].payload)).not.toContain("70000000");
    await db.query(`select mail_done($1, true, 'msg-1')`, [rows[0].id]);
    expect(await claim()).toHaveLength(0);
    expect(await outbox()).toMatchObject([{ status: "sent", attempts: 1 }]);
  });

  test("respeta municipio, área, fecha de inicio y la espera por las fotos", async () => {
    await recipient("reclamo", "obras@gam.bo", AREA);
    await report("otro-muni", { muni: IDS.m2 }); await report("sin-area");
    await report("antiguo", { area: AREA, age: "2 days" }); await report("recien", { area: AREA, age: "10 seconds" });
    expect(await claim()).toHaveLength(0);
    await report("va", { area: AREA });
    expect(await claim()).toHaveLength(1);
  });

  test("si falla, espera y reintenta; al décimo intento se rinde", async () => {
    await recipient("reclamo", "a@gam.bo"); await report("k1");
    const [m] = await claim();
    await db.query(`select mail_done($1, false, null, 'brevo 500')`, [m.id]);
    expect(await claim()).toHaveLength(0);
    await db.exec(`update mail_outbox set next_attempt_at = now()`);
    expect(await claim()).toHaveLength(1);
    await db.exec(`update mail_outbox set attempts = 10`);
    await db.query(`select mail_done($1, false, null, 'brevo 500')`, [m.id]);
    expect(await outbox()).toMatchObject([{ status: "failed" }]);
  });

  test("un envío cortado a la mitad se recupera", async () => {
    await recipient("reclamo", "a@gam.bo"); await report("k1");
    await claim();
    expect(await claim()).toHaveLength(0);
    await db.exec(`update mail_outbox set next_attempt_at = now()`);
    expect(await claim()).toHaveLength(1);
  });

  test("pausar a un destinatario detiene lo que ya estaba en cola", async () => {
    await recipient("reclamo", "a@gam.bo"); await report("k1"); await report("k2");
    expect(await claim(1)).toHaveLength(1);
    await db.exec(`update mail_recipients set active = false`);
    expect(await claim()).toHaveLength(0);
  });

  test("tope de 100 correos de reclamos por día y buzón", async () => {
    await recipient("reclamo", "a@gam.bo");
    await db.query(`insert into reports(citizen_id, municipality_id, category_id, location, idempotency_key, created_at)
      select $1,$2,$3,point '(0,0)','n'||g, now() - interval '10 minutes' from generate_series(1,101) g`, [IDS.citizenA, IDS.m1, IDS.catBache]);
    await claim(1);
    await db.exec(`update mail_outbox set status = 'sent', sent_at = now() where id in (select id from mail_outbox limit 100)`);
    await db.exec(`update mail_outbox set next_attempt_at = now()`);
    expect(await claim()).toHaveLength(0);
    await db.exec(`update mail_outbox set sent_at = now() - interval '25 hours' where status = 'sent'`);
    expect(await claim()).toHaveLength(1);
  });
});

describe("resumen semanal", () => {
  // Lunes 21-dic-2026, 8:00 en Bolivia.
  const MONDAY = "2026-12-21T12:00:00Z";
  const enqueue = async () => (await db.query<{ n: number }>(`select mail_enqueue_week($1) as n`, [MONDAY])).rows[0].n;
  const at = (id: string, ts: string) => db.query(`update reports set created_at = $2 where id = $1`, [id, ts]);

  test("cuenta de lunes a domingo en hora de Bolivia y no se duplica", async () => {
    await recipient("resumen", "alcalde@gam.bo");
    await at(await report("dom-antes"), "2026-12-14T03:59:00Z"); // domingo 13, 23:59
    await at(await report("lunes", { area: AREA }), "2026-12-14T04:00:00Z");
    const top = await report("domingo"); await at(top, "2026-12-21T03:59:00Z");
    await at(await report("despues"), "2026-12-21T04:00:00Z");
    await db.query(`insert into report_supports(report_id, user_id) values ($1,$2)`, [top, IDS.citizenB]);
    expect(await enqueue()).toBe(1);
    expect(await enqueue()).toBe(0);
    const [m] = await claim();
    expect(m).toMatchObject({ kind: "resumen", recipient: "alcalde@gam.bo" });
    expect(m.payload).toMatchObject({ weekStart: "2026-12-14", weekEnd: "2026-12-20", created: 2, resolved: 0, open: 4, unattended: 4,
      areas: [{ name: "Sin área", open: 3 }, { name: "Obras", open: 1 }] });
    expect((m.payload.top as { reportId: string }[])).toHaveLength(3);
    expect((m.payload.top as { reportId: string }[])[0].reportId).toBe(top);
  });

  test("sin movimiento ni pendientes no molesta al alcalde", async () => {
    await recipient("resumen", "alcalde@gam.bo");
    expect(await enqueue()).toBe(0);
  });
});

test("nadie desde la app lee ni maneja los correos", async () => {
  for (const q of [`select * from mail_recipients`, `select * from mail_outbox`, `select * from mail_settings`, `select * from mail_claim()`,
    `select mail_enqueue_week()`, `select mail_week_summary('${IDS.m1}', '2026-12-14')`, `select mail_done('${IDS.m1}', true)`]) {
    await asUser(db, IDS.staff1, async () => { await expect(db.query(q)).rejects.toThrow(/permission denied/); });
  }
});
