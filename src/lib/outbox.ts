import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { PermanentSubmitError, type ReportDraft } from "./submit";

export type { ReportDraft };

interface Schema extends DBSchema {
  drafts: { key: number; value: ReportDraft & { seq?: number }; indexes: { byKey: string } };
}

let dbPromise: Promise<IDBPDatabase<Schema>> | null = null;
const db = () =>
  (dbPromise ??= openDB<Schema>("fix-outbox", 1, {
    upgrade(d) {
      const s = d.createObjectStore("drafts", { keyPath: "seq", autoIncrement: true });
      s.createIndex("byKey", "idempotencyKey", { unique: true });
    },
  }));

export async function enqueueReport(draft: ReportDraft): Promise<void> {
  const d = await db();
  const existing = await d.getFromIndex("drafts", "byKey", draft.idempotencyKey);
  await d.put("drafts", existing ? { ...draft, seq: existing.seq } : { ...draft });
}

export const outboxSize = async () => (await db()).count("drafts");
export const clearOutbox = async () => { await (await db()).clear("drafts"); };

let flushing = false;

/**
 * Envía la cola en orden. Un fallo transitorio deja el borrador en la cola; uno permanente
 * (el servidor lo rechazó) lo descarta para no reintentarlo siempre. Ambos cuentan en `failed`.
 */
export async function flushOutbox(send: (d: ReportDraft) => Promise<unknown>): Promise<{ sent: number; failed: number }> {
  if (flushing) return { sent: 0, failed: 0 };
  flushing = true;
  try {
    const d = await db();
    let sent = 0;
    let failed = 0;
    for (const item of await d.getAll("drafts")) {
      try {
        await send(item);
        await d.delete("drafts", item.seq!);
        sent++;
      } catch (e) {
        failed++;
        if (e instanceof PermanentSubmitError) await d.delete("drafts", item.seq!);
      }
    }
    return { sent, failed };
  } finally {
    flushing = false;
  }
}
