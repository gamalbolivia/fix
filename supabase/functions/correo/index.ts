// Función de Supabase (Deno). La llama pg_cron cada 5 minutos; ver supabase/correo-programar.sql.
// Publicar sin verificación de JWT: exige su propia contraseña (x-correo-secret), guardada en Vault.
import { brevoSender, deliver, type Claimed } from "./deliver.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const auth = { apikey: key, authorization: `Bearer ${key}` };

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST", headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`rpc ${name} ${res.status}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

Deno.serve(async (req) => {
  const secret = req.headers.get("x-correo-secret");
  if (req.method !== "POST" || !secret) return new Response("no autorizado", { status: 401 });
  try {
    if (!(await rpc<boolean>("mail_secret_ok", { candidate: secret }))) return new Response("no autorizado", { status: 401 });
    const apiKey = Deno.env.get("BREVO_API_KEY");
    if (!apiKey) return Response.json({ error: "falta BREVO_API_KEY" }, { status: 503 });
    const result = await deliver({
      claim: () => rpc<Claimed[]>("mail_claim", { batch: 5 }),
      done: (mail, ok, provider, error) => rpc("mail_done", { mail, ok, provider, error }),
      photo: async (path) => {
        const res = await fetch(`${url}/storage/v1/object/evidence/${path.split("/").map(encodeURIComponent).join("/")}`, { headers: auth });
        if (!res.ok) throw new Error(`foto ${res.status}`);
        return new Uint8Array(await res.arrayBuffer());
      },
      send: brevoSender(apiKey),
    });
    return Response.json(result);
  } catch (e) {
    console.error("correo:", e instanceof Error ? e.message : "error");
    return Response.json({ error: "interno" }, { status: 500 });
  }
});
