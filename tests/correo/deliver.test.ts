import { describe, expect, test, vi } from "vitest";
import { brevoSender, deliver, MAX_ATTACHED_BYTES, type Claimed, type Deps, type Outgoing } from "../../supabase/functions/correo/deliver.ts";
import { reportMail, weekMail, type ReportMail, type WeekMail } from "../../supabase/functions/correo/render.ts";

const APP = "https://fix.example";
const report: ReportMail = {
  reportId: "r1", code: "FIX-ABC123", municipality: "GAM Uno", category: "Bache", area: "Obras Públicas",
  description: `<img src=x onerror="alert(1)">`, lat: -17.39, lng: -66.23, createdAt: "2026-12-21T03:30:00Z",
  hasAudio: true, hasContact: true, photos: ["k/a.jpg", "k/b.jpg"],
};
const week: WeekMail = {
  municipality: "GAM Uno", weekStart: "2026-12-14", weekEnd: "2026-12-20", created: 1, resolved: 0, open: 3, unattended: 1, stale: 0,
  areas: [{ name: "Obras", open: 3 }], top: [{ reportId: "r1", code: "FIX-ABC123", category: "Bache", supports: 1, days: 0 }],
};
const item = (id: string): Claimed => ({ id, kind: "reclamo", recipient: "a@gam.bo", from_email: "fix@example.com", from_name: "FixMyCity", app_url: APP, payload: report });

describe("contenido", () => {
  test("el texto del vecino no puede meter HTML", () => {
    const m = reportMail(report, APP, 2);
    expect(m.html).not.toContain("<img");
    expect(m.html).toContain("&lt;img");
  });
  test("lleva código, fecha de Bolivia, mapa, panel y aviso de voz y contacto", () => {
    const m = reportMail(report, APP, 1);
    expect(m.subject).toBe("Nuevo reclamo FIX-ABC123: Bache (Obras Públicas)");
    expect(m.text).toMatch(/20 de diciembre/);
    expect(m.text).toContain("https://www.google.com/maps?q=-17.39,-66.23");
    expect(m.text).toContain(`${APP}/panel/reclamo/r1`);
    expect(m.text).toMatch(/1 foto adjunta.*\n1 foto más está en el panel/);
    expect(m.text).toMatch(/nota de voz/);
    expect(m.text).toMatch(/dejó un contacto/);
  });
  test("resumen con singular correcto y sin alertas vacías", () => {
    const m = weekMail(week, APP);
    expect(m.subject).toBe("Resumen semanal: 1 reclamo nuevo, 0 resueltos");
    expect(m.text).toContain("del 14 de diciembre al 20 de diciembre");
    expect(m.text).toContain("1 reclamo todavía no tiene respuesta");
    expect(m.text).toContain("1 vecino más afectado, de hoy");
    expect(m.text).not.toMatch(/30 días/);
  });
});

describe("entrega", () => {
  const deps = (over: Partial<Deps> = {}) => {
    const sent: Outgoing[] = [];
    const done = vi.fn(async () => {});
    return { sent, done, d: { claim: async () => [item("1"), item("2")], done, photo: async () => new Uint8Array([1, 2, 3]),
      send: async (m: Outgoing) => { sent.push(m); return "msg"; }, ...over } as Deps };
  };
  test("adjunta las fotos y registra cada envío", async () => {
    const { d, sent, done } = deps();
    expect(await deliver(d)).toEqual({ sent: 2, failed: 0 });
    expect(sent[0].attachments).toEqual([{ name: "FIX-ABC123-1.jpg", content: "AQID" }, { name: "FIX-ABC123-2.jpg", content: "AQID" }]);
    expect(done).toHaveBeenCalledWith("1", true, "msg", null);
  });
  test("un fallo no detiene a los demás", async () => {
    let n = 0;
    const { d, done } = deps({ send: async () => { if (n++ === 0) throw new Error("brevo 500"); return "msg"; } });
    expect(await deliver(d)).toEqual({ sent: 1, failed: 1 });
    expect(done).toHaveBeenNthCalledWith(1, "1", false, null, "brevo 500");
  });
  test("las fotos que exceden el tamaño quedan en el panel", async () => {
    const { d, sent } = deps({ claim: async () => [item("1")], photo: async () => new Uint8Array(MAX_ATTACHED_BYTES - 1) });
    await deliver(d);
    expect(sent[0].attachments).toHaveLength(1);
    expect(sent[0].text).toContain("1 foto más está en el panel");
  });
});

describe("Brevo", () => {
  const mail: Outgoing = { id: "m1", to: "a@gam.bo", from: { email: "fix@example.com", name: "FixMyCity" }, subject: "s", html: "h", text: "t", attachments: [] };
  test("arma la petición", async () => {
    const f = vi.fn(async () => Response.json({ messageId: "<1@brevo>" }, { status: 201 }));
    expect(await brevoSender("k", f as typeof fetch)(mail)).toBe("<1@brevo>");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(JSON.parse(init.body as string)).toMatchObject({ sender: { email: "fix@example.com" }, to: [{ email: "a@gam.bo" }], htmlContent: "h", headers: { IdempotencyKey: "m1" } });
    expect(JSON.parse(init.body as string)).not.toHaveProperty("attachment");
  });
  test("un error guarda el código, no el contenido", async () => {
    const f = async () => Response.json({ code: "not_enough_credits", message: "a@gam.bo" }, { status: 400 });
    await expect(brevoSender("k", f as typeof fetch)(mail)).rejects.toThrow(/^brevo 400 not_enough_credits$/);
  });
});
