"use client";
import { useState } from "react";
import Link from "next/link";
import { t } from "@/i18n";

export type NotificationItem = { id: string; reportId: string; message: string; readAt: string | null };
type Props = { items: NotificationItem[]; markRead: (id: string) => Promise<void> };

export function NotificationList({ items, markRead }: Props) {
  const [read, setRead] = useState<Set<string>>(new Set(items.filter((i) => i.readAt).map((i) => i.id)));
  const [failed, setFailed] = useState(false);
  if (!items.length) return <p>{t("notificationsEmpty")}</p>;
  return (
    <>
      {failed && <p role="alert">{t("loadFailed")}</p>}
      <ul className="space-y-3">
        {items.map((n) => (
          <li key={n.id} className={`rounded-lg border p-3 ${read.has(n.id) ? "opacity-70" : "font-semibold"}`}>
            <Link href={`/reclamo/${n.reportId}`}>{n.message}</Link>
            {!read.has(n.id) && (
              <button type="button" className="mt-2 block min-h-12 rounded-lg border px-4"
                onClick={() => markRead(n.id).then(() => setRead((s) => new Set(s).add(n.id)), () => setFailed(true))}>
                {t("markRead")}
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
