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

const setStatus = (s: string, note: string | null = null) =>
  db.query(`update reports set status = $2, status_note = $3 where id = $1`, [reportId, s, note]);

async function resolve() {
  await asUser(db, IDS.staff1, async () => { for (const s of ["asignado", "en_proceso", "resuelto"]) await setStatus(s); });
}

describe("motivo de los cambios de estado", () => {
  test("rechazar sin motivo no se permite", async () => {
    await asUser(db, IDS.staff1, async () => {
      await expect(setStatus("rechazado")).rejects.toThrow(/reason/);
      await expect(setStatus("rechazado", "   ")).rejects.toThrow(/reason/);
    });
  });

  test("el motivo queda en el historial y llega en el aviso al vecino", async () => {
    await asUser(db, IDS.staff1, async () => { await setStatus("rechazado", "Está en propiedad privada"); });
    const e = await db.query<{ note: string | null }>(`select note from report_events where report_id = $1 and to_status = 'rechazado'`, [reportId]);
    expect(e.rows[0].note).toBe("Está en propiedad privada");
    const n = await db.query<{ message: string }>(`select message from notifications where report_id = $1`, [reportId]);
    expect(n.rows[0].message).toMatch(/Motivo: Está en propiedad privada/);
  });

  test("un motivo viejo no se repite en el siguiente cambio", async () => {
    await asUser(db, IDS.staff1, async () => {
      await setStatus("asignado", "Va la cuadrilla 3");
      await db.query(`update reports set status = 'en_proceso' where id = $1`, [reportId]);
    });
    const e = await db.query<{ note: string | null }>(`select note from report_events where report_id = $1 and to_status = 'en_proceso'`, [reportId]);
    expect(e.rows[0].note).toBeNull();
  });
});

describe("¿Se arregló?", () => {
  test("si el vecino dice que sí, queda confirmado", async () => {
    await resolve();
    await asUser(db, IDS.citizenA, async () => {
      const r = await db.query<{ confirm_fix: string }>(`select confirm_fix($1, true)`, [reportId]);
      expect(r.rows[0].confirm_fix).toBe("resuelto");
      const row = await db.query<{ fix_confirmed: boolean }>(`select fix_confirmed from reports where id = $1`, [reportId]);
      expect(row.rows[0].fix_confirmed).toBe(true);
    });
  });

  test("si dice que no, el reclamo vuelve a en proceso y queda en el historial", async () => {
    await resolve();
    await asUser(db, IDS.citizenA, async () => {
      await db.query(`select confirm_fix($1, false)`, [reportId]);
      const row = await db.query<{ status: string; reopen_count: number; resolved_at: string | null }>(
        `select status, reopen_count, resolved_at from reports where id = $1`, [reportId]);
      expect(row.rows[0]).toMatchObject({ status: "en_proceso", reopen_count: 1, resolved_at: null });
    });
    const e = await db.query<{ from_status: string; note: string }>(
      `select from_status, note from report_events where report_id = $1 and to_status = 'en_proceso' and from_status = 'resuelto'`, [reportId]);
    expect(e.rows[0].note).toMatch(/no se arregló/);
  });

  test("otra persona no puede confirmar ni reabrir", async () => {
    await resolve();
    await asUser(db, IDS.citizenB, async () => {
      await expect(db.query(`select confirm_fix($1, false)`, [reportId])).rejects.toThrow(/not found/);
    });
  });

  test("no se puede confirmar algo que no está resuelto, ni reabrir sin la función", async () => {
    await asUser(db, IDS.citizenA, async () => {
      await expect(db.query(`select confirm_fix($1, true)`, [reportId])).rejects.toThrow(/not resolved/);
    });
    await resolve();
    await asUser(db, IDS.staff1, async () => {
      await expect(setStatus("en_proceso")).rejects.toThrow(/invalid status transition/);
    });
  });

  test("el vecino no puede escribir la confirmación directamente", async () => {
    await resolve();
    await asUser(db, IDS.citizenA, async () => {
      await expect(db.query(`update reports set fix_confirmed = true where id = $1`, [reportId])).rejects.toThrow(/permission denied/i);
    });
  });
});

describe("fotos de después y apoyos", () => {
  test("el personal agrega la foto de después; el vecino no puede", async () => {
    await asUser(db, IDS.staff1, async () => {
      await db.query(`insert into report_photos(report_id, path, kind) values ($1, 'resolution/x.jpg', 'resolution')`, [reportId]);
    });
    await asUser(db, IDS.citizenA, async () => {
      await expect(db.query(`insert into report_photos(report_id, path, kind) values ($1, 'resolution/y.jpg', 'resolution')`, [reportId]))
        .rejects.toThrow(/row-level security/i);
      await db.query(`insert into report_photos(report_id, path) values ($1, 'evidence/a.jpg')`, [reportId]);
      const p = await db.query<{ kind: string }>(`select kind from report_photos where report_id = $1 order by path`, [reportId]);
      expect(p.rows.map((x) => x.kind)).toEqual(["evidence", "resolution"]);
    });
  });

  test("los apoyos se cuentan en lo público y el personal los ve", async () => {
    await asUser(db, IDS.citizenB, async () => {
      await db.query(`insert into report_supports(report_id, user_id) values ($1, $2)`, [reportId, IDS.citizenB]);
      const n = await db.query<{ supports: number }>(`select supports from nearby_reports(0.5, 0.5, 100)`);
      expect(Number(n.rows[0].supports)).toBe(1);
    });
    await asUser(db, IDS.staff1, async () => {
      const s = await db.query(`select * from report_supports where report_id = $1`, [reportId]);
      expect(s.rows).toHaveLength(1);
    });
  });

  test("el tablero público da cifras por área sin datos personales", async () => {
    await resolve();
    await db.exec(`set role anon`);
    try {
      const s = await db.query<Record<string, unknown>>(`select * from public_area_stats()`);
      expect(s.rows[0]).toMatchObject({ municipality: "Uno", area: "Sin asignar" });
      expect(Number(s.rows[0].resolved)).toBe(1);
      expect(Object.keys(s.rows[0])).not.toContain("citizen_id");
    } finally {
      await db.exec(`reset role`);
    }
  });
});
