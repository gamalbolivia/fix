import { describe, expect, test, vi } from "vitest";
import { sendNotification } from "web-push";
import { isPushEndpoint, pushStatusChange, sendTestPush, vapidSender } from "@/server/push";

vi.mock("web-push", () => ({ sendNotification: vi.fn(async () => ({})) }));

const target = (endpoint: string) => ({ endpoint, p256dh: "p", auth: "a", message: "Tu reclamo FIX-ABC123 cambió a: Asignado." });
const db = (targets: unknown[]) => ({ rpc: vi.fn(async (name: string, _args?: unknown) => ({ data: name === "push_targets" ? targets : null, error: null })) });

describe("pushStatusChange", () => {
  test("envía el mensaje con el enlace al reclamo", async () => {
    const send = vi.fn(async () => {});
    const d = db([target("https://fcm.googleapis.com/fcm/send/1")]);
    expect(await pushStatusChange("r1", d as never, send)).toBe(1);
    expect(send).toHaveBeenCalledWith(expect.anything(), JSON.stringify({ title: "FixMyCity", body: "Tu reclamo FIX-ABC123 cambió a: Asignado.", url: "/reclamo/r1" }));
  });

  test("nunca llama a un servidor que no sea de avisos", async () => {
    const send = vi.fn(async () => {});
    expect(await pushStatusChange("r1", db([target("https://169.254.169.254/x"), target("https://evil.test/fcm.googleapis.com")]) as never, send)).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });

  test("un teléfono que ya no existe se borra y los demás reciben el aviso", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const dead = "https://fcm.googleapis.com/dead";
    const d = db([target(dead), target("https://web.push.apple.com/ok")]);
    const send = vi.fn(async (t: { endpoint: string }) => { if (t.endpoint === dead) throw Object.assign(new Error("gone"), { statusCode: 410 }); });
    expect(await pushStatusChange("r1", d as never, send)).toBe(1);
    expect(d.rpc).toHaveBeenCalledWith("drop_dead_push", { report: "r1", dead_endpoint: dead });
  });

  test("sin claves no hace nada, y un error de la base no se propaga", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const d = db([]);
    expect(vapidSender({})).toBeNull();
    expect(await pushStatusChange("r1", d as never, null)).toBe(0);
    expect(d.rpc).not.toHaveBeenCalled();
    expect(await pushStatusChange("r1", { rpc: async () => ({ data: null, error: { code: "x" } }) } as never, async () => {})).toBe(0);
  });
});

test.each([
  ["https://updates.push.services.mozilla.com/wpush/v2/x", true], ["https://wns2-bl2p.notify.windows.com/w/?t=1", true],
  ["http://fcm.googleapis.com/x", false], ["https://fcm.googleapis.com:8443/x", false], ["https://fcm.googleapis.com.evil.test/", false], ["nada", false],
])("isPushEndpoint(%s) es %s", (url, ok) => { expect(isPushEndpoint(url)).toBe(ok); });

test("el envío real sale con prioridad alta, para que Android no lo retenga con la pantalla apagada", async () => {
  await vapidSender({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: "pub", VAPID_PRIVATE_KEY: "priv" })!(target("https://fcm.googleapis.com/fcm/send/1"), "{}");
  expect(sendNotification).toHaveBeenCalledWith(expect.objectContaining({ endpoint: "https://fcm.googleapis.com/fcm/send/1" }), "{}", expect.objectContaining({ urgency: "high" }));
});

describe("sendTestPush", () => {
  const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/1", keys: { p256dh: "p", auth: "a" } };
  test("envía un texto fijo al teléfono que lo pide", async () => {
    const send = vi.fn(async (_t: unknown, _p: string) => {});
    expect(await sendTestPush({ ...sub, message: "otro texto" }, send)).toBe(200);
    expect(send.mock.calls[0]![1]).toContain("Aviso de prueba");
    expect(send.mock.calls[0]![1]).not.toContain("otro texto");
  });
  test("rechaza datos incompletos y direcciones que no son de un servicio de avisos", async () => {
    const send = vi.fn(async () => {});
    for (const b of [null, {}, { endpoint: sub.endpoint }, { ...sub, endpoint: "https://evil.test/x" }]) expect(await sendTestPush(b, send)).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });
  test("distingue teléfono dado de baja, falla del envío y falta de claves", async () => {
    expect(await sendTestPush(sub, async () => { throw { statusCode: 410 }; })).toBe(410);
    expect(await sendTestPush(sub, async () => { throw { statusCode: 403 }; })).toBe(502);
    expect(await sendTestPush(sub, null)).toBe(503);
  });
});
