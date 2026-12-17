import type { SupabaseClient } from "@supabase/supabase-js";

export type PushSub = { endpoint: string; keys?: Record<string, string> };

export type PushDeps = {
  supported(): boolean;
  permission(): NotificationPermission;
  requestPermission(): Promise<NotificationPermission>;
  subscribe(): Promise<PushSub>;
  save(sub: PushSub): Promise<void>;
};

/** Aviso push opcional: la bandeja interna funciona igual si el ciudadano no lo activa. Nunca lanza. */
export async function subscribePush(deps: PushDeps): Promise<boolean> {
  try {
    if (!deps.supported()) return false;
    let permission = deps.permission();
    if (permission === "denied") return false;
    if (permission !== "granted") permission = await deps.requestPermission();
    if (permission !== "granted") return false;
    await deps.save(await deps.subscribe());
    return true;
  } catch {
    return false;
  }
}

export async function markRead(id: string, client: SupabaseClient): Promise<void> {
  const { error } = await client.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
}
