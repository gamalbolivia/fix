import { reportMail, weekMail, type Mail, type ReportMail, type WeekMail } from "./render.ts";

type Common = { id: string; recipient: string; from_email: string; from_name: string; app_url: string };
export type Claimed = Common & ({ kind: "reclamo"; payload: ReportMail } | { kind: "resumen"; payload: WeekMail });
export type Attachment = { name: string; content: string };
export type Outgoing = Mail & { id: string; to: string; from: { email: string; name: string }; attachments: Attachment[] };

export type Deps = {
  claim(): Promise<Claimed[]>;
  done(id: string, ok: boolean, provider: string | null, error: string | null): Promise<void>;
  /** Devuelve los bytes de una foto privada. */
  photo(path: string): Promise<Uint8Array>;
  send(mail: Outgoing): Promise<string>;
};

/** Muchos buzones institucionales rechazan correos grandes; lo que no entra se ve en el panel. */
export const MAX_ATTACHED_BYTES = 7 * 1024 * 1024;

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function attach(r: ReportMail, photo: Deps["photo"]): Promise<Attachment[]> {
  const out: Attachment[] = [];
  let total = 0;
  for (const path of r.photos) {
    const bytes = await photo(path);
    if (total + bytes.length > MAX_ATTACHED_BYTES) continue;
    total += bytes.length;
    out.push({ name: `${r.code}-${out.length + 1}.jpg`, content: toBase64(bytes) });
  }
  return out;
}

/** Entrega lo pendiente uno por uno. Un correo que falla vuelve a la cola y no detiene a los demás. */
export async function deliver(deps: Deps): Promise<{ sent: number; failed: number }> {
  const result = { sent: 0, failed: 0 };
  for (const m of await deps.claim()) {
    let provider: string;
    try {
      const attachments = m.kind === "reclamo" ? await attach(m.payload, deps.photo) : [];
      const mail = m.kind === "reclamo" ? reportMail(m.payload, m.app_url, attachments.length) : weekMail(m.payload, m.app_url);
      provider = await deps.send({ ...mail, id: m.id, to: m.recipient, from: { email: m.from_email, name: m.from_name }, attachments });
    } catch (e) {
      result.failed++;
      await deps.done(m.id, false, null, e instanceof Error ? e.message : "error");
      continue;
    }
    // Fuera del try: si solo falla el registro, no se marca como error un correo que ya salió.
    result.sent++;
    await deps.done(m.id, true, provider, null);
  }
  return result;
}

/** Envío por la API de Brevo. El error guarda solo el código: la respuesta puede repetir datos del correo. */
export function brevoSender(apiKey: string, fetcher: typeof fetch = fetch): Deps["send"] {
  return async (m) => {
    const res = await fetcher("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: m.from, to: [{ email: m.to }], subject: m.subject, htmlContent: m.html, textContent: m.text,
        headers: { IdempotencyKey: m.id }, tags: ["fixmycity"],
        ...(m.attachments.length ? { attachment: m.attachments } : {}),
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const body = await res.json().catch(() => ({})) as { messageId?: string; code?: string };
    if (!res.ok) throw new Error(`brevo ${res.status} ${body.code ?? ""}`.trim());
    return body.messageId ?? "";
  };
}
