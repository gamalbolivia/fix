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
};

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
  };
}

/** ¿Este teléfono ya recibe avisos? Vuelve a guardar la suscripción por si la sesión cambió. Nunca lanza. */
export async function pushIsOn(deps: PushDeps): Promise<boolean> {
  try {
    if (!deps.supported() || deps.permission() !== "granted") return false;
    const sub = await deps.existing();
    if (!sub) return false;
    await deps.save(sub);
    return true;
  } catch {
    return false;
  }
}

/** Devuelve true si el teléfono dejó de recibir avisos. Nunca lanza. */
export async function unsubscribePush(deps: PushDeps): Promise<boolean> {
  try {
    const sub = await deps.existing();
    if (sub) await deps.remove(sub);
    return true;
  } catch {
    return false;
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
    return "on";
  } catch {
    return "failed";
  }
}

export async function markRead(id: string, client: SupabaseClient): Promise<void> {
  const { error } = await client.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
}
