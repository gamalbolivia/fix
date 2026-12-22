import type { SupabaseClient } from "@supabase/supabase-js";
import { sendNotification } from "web-push";

export type PushTarget = { endpoint: string; p256dh: string; auth: string; message: string };
export type SendPush = (target: PushTarget, payload: string) => Promise<void>;

/** Servicios de avisos de los navegadores. La dirección la envía el teléfono: no se llama a ningún otro servidor. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];

export function isPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && url.port === "" && PUSH_HOSTS.some((h) => h.test(url.hostname));
  } catch {
    return false;
  }
}

/** Envío real con las claves VAPID, o null si el despliegue no las tiene. */
export function vapidSender(env: Record<string, string | undefined> = process.env): SendPush | null {
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return null;
  const vapidDetails = { subject: env.VAPID_SUBJECT || "https://fix-kaia-80b9.vercel.app", publicKey, privateKey };
  // Prioridad alta: con la normal, Android puede retener el aviso mientras la pantalla está apagada.
  return async (t, payload) => {
    await sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, payload, { vapidDetails, TTL: 86_400, timeout: 8_000, urgency: "high" });
  };
}

/** Avisa a los teléfonos de quien reportó y de quienes se sumaron. Nunca lanza: el cambio de estado ya quedó guardado. */
export async function pushStatusChange(reportId: string, db: SupabaseClient, send: SendPush | null = vapidSender()): Promise<number> {
  if (!send) return 0;
  try {
    const { data, error } = await db.rpc("push_targets", { report: reportId });
    if (error) throw error;
    const targets = ((data ?? []) as PushTarget[]).filter((t) => isPushEndpoint(t.endpoint));
    const sent = await Promise.all(targets.map(async (t): Promise<number> => {
      try {
        await send(t, JSON.stringify({ title: "FixMyCity", body: t.message, url: `/reclamo/${reportId}` }));
        return 1;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.rpc("drop_dead_push", { report: reportId, dead_endpoint: t.endpoint });
        else console.error("fix: push failed", code ?? "sin respuesta");
        return 0;
      }
    }));
    return sent.reduce((a, b) => a + b, 0);
  } catch (e) {
    console.error("fix: push failed", (e as { code?: string }).code ?? "");
    return 0;
  }
}

/** Envía un aviso de prueba a la suscripción que manda el propio teléfono. Devuelve el código HTTP de la respuesta. */
export async function sendTestPush(body: unknown, send: SendPush | null = vapidSender()): Promise<number> {
  const b = (body ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } | null };
  const { endpoint } = b;
  const p256dh = b.keys?.p256dh, auth = b.keys?.auth;
  if (typeof endpoint !== "string" || typeof p256dh !== "string" || typeof auth !== "string") return 400;
  if (endpoint.length > 1000 || !isPushEndpoint(endpoint)) return 400;
  if (!send) return 503;
  try {
    const message = "Aviso de prueba. Así te avisaremos cuando cambie tu reclamo.";
    await send({ endpoint, p256dh, auth, message }, JSON.stringify({ title: "FixMyCity", body: message, url: "/notificaciones" }));
    return 200;
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) return 410;
    console.error("fix: test push failed", code ?? "sin respuesta");
    return 502;
  }
}
