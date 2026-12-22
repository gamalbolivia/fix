import type { SupabaseClient } from "@supabase/supabase-js";

export type PushSub = { endpoint: string; keys?: Record<string, string> };

export type PushDeps = {
  supported(): boolean;
  permission(): NotificationPermission;
  requestPermission(): Promise<NotificationPermission>;
  subscribe(): Promise<PushSub>;
  save(sub: PushSub): Promise<void>;
  /** Suscripción que ya tiene este teléfono, si hay. */
  existing(): Promise<PushSub | null>;
  /** Quita la suscripción del teléfono y de la base de datos. */
  remove(sub: PushSub): Promise<void>;
  /** ¿La persona activó los avisos en este navegador y no los desactivó? */
  wanted(): boolean;
  setWanted(on: boolean): void;
  /** Pide al servidor un aviso de prueba para este teléfono. Lanza si no se pudo enviar. */
  sendTest(sub: PushSub): Promise<void>;
  /** Empieza a esperar la señal de que el aviso llegó al navegador. "shown": el navegador lo mostró; "blocked": llegó y no pudo; "none": no llegó a tiempo. */
  waitForPush(): Promise<"shown" | "blocked" | "none">;
};

const WANTED = "fix-push";

/** Conexión real con el navegador y la base de datos. */
export function browserPush(client: SupabaseClient, key: string): PushDeps {
  const current = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();
  return {
    supported: () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window,
    permission: () => Notification.permission,
    requestPermission: () => Notification.requestPermission(),
    async subscribe() {
      const reg = await navigator.serviceWorker.ready;
      return (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })).toJSON() as PushSub;
    },
    async save(sub) {
      const { error } = await client.rpc("save_push_subscription", { endpoint: sub.endpoint, p256dh: sub.keys?.p256dh, auth_key: sub.keys?.auth });
      if (error) throw error;
    },
    existing: async () => ((await current())?.toJSON() as PushSub | undefined) ?? null,
    async remove(sub) {
      const { error } = await client.rpc("delete_push_subscription", { endpoint: sub.endpoint });
      if (error) throw error;
      await (await current())?.unsubscribe();
    },
    // Sin almacenamiento (modo privado) solo se pierde la recuperación automática.
    wanted: () => { try { return localStorage.getItem(WANTED) === "1"; } catch { return false; } },
    setWanted: (on) => { try { if (on) localStorage.setItem(WANTED, "1"); else localStorage.removeItem(WANTED); } catch { /* ver arriba */ } },
    async sendTest(sub) {
      const res = await fetch("/api/push/test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub) });
      if (!res.ok) throw new Error(String(res.status));
    },
    waitForPush: () => new Promise((resolve) => {
      const done = (r: "shown" | "blocked" | "none") => { clearTimeout(timer); navigator.serviceWorker.removeEventListener("message", onMessage); resolve(r); };
      const onMessage = (e: MessageEvent) => { if (e.data?.type === "push-received") done(e.data.shown ? "shown" : "blocked"); };
      const timer = setTimeout(() => done("none"), 25_000);
      navigator.serviceWorker.addEventListener("message", onMessage);
    }),
  };
}

/**
 * Estado de los avisos al abrir la pantalla. Vuelve a guardar la suscripción por si la sesión cambió, y si el navegador
 * la borró pero mantiene el permiso, la crea otra vez. "revoked": estaban activados y el navegador quitó el permiso. Nunca lanza.
 */
export async function pushStatus(deps: PushDeps): Promise<"on" | "off" | "revoked"> {
  try {
    if (!deps.supported()) return "off";
    if (deps.permission() !== "granted") return deps.wanted() ? "revoked" : "off";
    const sub = (await deps.existing()) ?? (deps.wanted() ? await deps.subscribe() : null);
    if (!sub) return "off";
    await deps.save(sub);
    deps.setWanted(true);
    return "on";
  } catch {
    return "off";
  }
}

/** Devuelve true si el teléfono dejó de recibir avisos. Nunca lanza. */
export async function unsubscribePush(deps: PushDeps): Promise<boolean> {
  try {
    const sub = await deps.existing();
    if (sub) await deps.remove(sub);
    deps.setWanted(false);
    return true;
  } catch {
    return false;
  }
}

/** Dónde se quedó el aviso de prueba: no salió, no llegó al navegador, llegó y no se pudo mostrar, o se mostró. */
export type PushTest = "shown" | "blocked" | "none" | "failed";

/** Prueba el recorrido completo, del servidor a este teléfono. Nunca lanza. */
export async function testPush(deps: PushDeps): Promise<PushTest> {
  try {
    const sub = await deps.existing();
    if (!sub) return "failed";
    const arrived = deps.waitForPush();
    await deps.sendTest(sub);
    return await arrived;
  } catch {
    return "failed";
  }
}

/** Cómo terminó el intento de activar: cada causa se arregla de otra manera, así que la pantalla la dice. */
export type PushResult = "on" | "unsupported" | "blocked" | "dismissed" | "failed";

/** Aviso push opcional: la bandeja interna funciona igual si el ciudadano no lo activa. Nunca lanza. */
export async function subscribePush(deps: PushDeps): Promise<PushResult> {
  try {
    if (!deps.supported()) return "unsupported";
    let permission = deps.permission();
    if (permission === "default") permission = await deps.requestPermission();
    if (permission === "denied") return "blocked";
    if (permission !== "granted") return "dismissed";
    await deps.save(await deps.subscribe());
    deps.setWanted(true);
    return "on";
  } catch {
    return "failed";
  }
}

export async function markRead(id: string, client: SupabaseClient): Promise<void> {
  const { error } = await client.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
}
