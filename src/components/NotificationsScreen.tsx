"use client";
import { useState } from "react";
import { t } from "@/i18n";
import { markRead, subscribePush, type PushDeps } from "@/lib/push";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { NotificationList, type NotificationItem } from "./NotificationList";

function browserPush(): PushDeps {
  return {
    supported: () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window,
    permission: () => Notification.permission,
    requestPermission: () => Notification.requestPermission(),
    async subscribe() {
      const reg = await navigator.serviceWorker.ready;
      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!key) throw new Error("no_vapid_key");
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      return sub.toJSON() as { endpoint: string };
    },
    async save() { /* El envío push real (servidor + claves VAPID) queda para el despliegue; la bandeja interna ya funciona. */ },
  };
}

export function NotificationsScreen({ items }: { items: NotificationItem[] }) {
  const [push, setPush] = useState<"idle" | "on" | "off">("idle");
  return (
    <div className="space-y-4">
      <button type="button" className="min-h-12 rounded-lg border px-4" onClick={async () => setPush((await subscribePush(browserPush())) ? "on" : "off")}>
        {t("pushEnable")}
      </button>
      {push === "on" && <p role="status">{t("pushEnabled")}</p>}
      {push === "off" && <p role="status">{t("pushUnavailable")}</p>}
      <NotificationList items={items} markRead={(id) => markRead(id, createSupabaseBrowserClient())} />
    </div>
  );
}
