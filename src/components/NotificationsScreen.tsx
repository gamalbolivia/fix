"use client";
import { useEffect, useState } from "react";
import { t } from "@/i18n";
import { browserPush, markRead, pushIsOn, subscribePush, unsubscribePush, type PushDeps, type PushResult } from "@/lib/push";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { NotificationList, type NotificationItem } from "./NotificationList";

export function NotificationsScreen({ items }: { items: NotificationItem[] }) {
  // Sin clave pública no hay forma de enviar avisos al teléfono: no se ofrece un botón que no haría nada.
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  return (
    <div className="space-y-4">
      {key && <PushToggle deps={() => browserPush(createSupabaseBrowserClient(), key)} />}
      <NotificationList items={items} markRead={(id) => markRead(id, createSupabaseBrowserClient())} />
    </div>
  );
}

const FAILURE = { unsupported: "pushUnsupported", blocked: "pushBlocked", dismissed: "pushDismissed", failed: "pushUnavailable" } as const;

export function PushToggle({ deps }: { deps: () => PushDeps }) {
  const [state, setState] = useState<"off" | "busy" | PushResult>("off");
  useEffect(() => {
    let alive = true;
    void pushIsOn(deps()).then((on) => { if (alive && on) setState("on"); });
    return () => { alive = false; };
    // Solo al abrir la pantalla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function enable() {
    setState("busy");
    setState(await subscribePush(deps()));
  }
  async function disable() {
    setState("busy");
    setState((await unsubscribePush(deps())) ? "off" : "on");
  }

  if (state === "on") {
    return (
      <div className="space-y-2">
        <p role="status">{t("pushEnabled")}</p>
        <button type="button" className="min-h-12 rounded-lg border px-4" onClick={() => void disable()}>{t("pushDisable")}</button>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <button type="button" disabled={state === "busy"} className="min-h-12 rounded-lg border px-4" onClick={() => void enable()}>{t("pushEnable")}</button>
      {state !== "off" && state !== "busy" && <p role="status">{t(FAILURE[state])}</p>}
    </div>
  );
}
