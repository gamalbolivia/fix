// Contenido de los correos a la alcaldía. Sin dependencias: lo usan la función de Supabase (Deno) y las pruebas.

export type ReportMail = {
  reportId: string; code: string; municipality: string; category: string; area: string | null;
  description: string | null; lat: number; lng: number; createdAt: string;
  hasAudio: boolean; hasContact: boolean; photos: string[];
};
export type WeekMail = {
  municipality: string; weekStart: string; weekEnd: string;
  created: number; resolved: number; open: number; unattended: number; stale: number;
  areas: { name: string; open: number }[];
  top: { reportId: string; code: string; category: string; supports: number; days: number }[];
};
export type Mail = { subject: string; html: string; text: string };

/** Lo que escribe el vecino es texto, nunca HTML. */
export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const when = (iso: string) => new Intl.DateTimeFormat("es-BO", {
  day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/La_Paz",
}).format(new Date(iso));
const day = (ymd: string) => new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${ymd}T00:00:00Z`));

const button = (href: string, label: string, primary = true) =>
  `<a href="${esc(href)}" style="display:inline-block;margin:0 8px 8px 0;padding:14px 20px;border:2px solid #111111;border-radius:8px;background:${primary ? "#FFC400" : "#FFFFFF"};color:#111111;font-weight:bold;text-decoration:none">${label}</a>`;

function layout(preview: string, body: string): string {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#F2F2EE;color:#111111;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5">
<div style="display:none;max-height:0;overflow:hidden">${esc(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:12px;overflow:hidden">
<tr><td style="background:#0D0D0D;padding:18px 24px;border-bottom:6px solid #FFC400;font-size:22px;font-weight:bold;color:#FFFFFF"><span style="color:#FFC400">Fix</span>MyCity</td></tr>
<tr><td style="padding:24px">${body}</td></tr>
<tr><td style="padding:16px 24px;background:#F7F7F3;font-size:13px;color:#555555">FixMyCity es una herramienta ciudadana. Recibir los reclamos no tiene costo para el municipio.<br>Built by GAIA · Powered by KAIA-BOLIVIA S.R.L.</td></tr>
</table></td></tr></table></body></html>`;
}

export function reportMail(r: ReportMail, appUrl: string, attached: number): Mail {
  const panel = `${appUrl}/panel/reclamo/${r.reportId}`;
  const map = `https://www.google.com/maps?q=${r.lat},${r.lng}`;
  const missing = r.photos.length - attached;
  const extras = [
    attached ? `${plural(attached, "foto adjunta", "fotos adjuntas")} a este correo.` : "",
    missing > 0 ? `${plural(missing, "foto más está", "fotos más están")} en el panel.` : "",
    r.hasAudio ? "El vecino dejó una nota de voz: escúchala en el panel." : "",
    r.hasContact ? "El vecino dejó un contacto: está en el panel." : "",
  ].filter(Boolean);
  const facts: [string, string][] = [["Código", r.code], ["Área", r.area ?? "Sin asignar"], ["Fecha", when(r.createdAt)]];
  const html = layout(`${r.category} en ${r.municipality}. Código ${r.code}.`, `
<h1 style="margin:0 0 4px;font-size:24px;line-height:1.25">Nuevo reclamo: ${esc(r.category)}</h1>
<p style="margin:0 0 16px;color:#555555">${esc(r.municipality)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px">${facts.map(([k, v]) =>
    `<tr><td style="padding:4px 16px 4px 0;color:#555555">${k}</td><td style="padding:4px 0;font-weight:bold">${esc(v)}</td></tr>`).join("")}</table>
${r.description ? `<p style="margin:0 0 4px;color:#555555">El vecino escribió:</p><p style="margin:0 0 16px;padding:12px 16px;background:#F7F7F3;border-left:4px solid #FFC400;white-space:pre-line">${esc(r.description)}</p>` : ""}
${extras.length ? `<p style="margin:0 0 20px">${extras.join("<br>")}</p>` : ""}
<div>${button(map, "Ver el lugar en el mapa")}${button(panel, "Responder en el panel", false)}</div>
<p style="margin:8px 0 0;font-size:13px;color:#555555">El panel pide entrar con un correo autorizado del municipio.</p>`);
  const text = [
    `Nuevo reclamo: ${r.category}`, r.municipality, "", ...facts.map(([k, v]) => `${k}: ${v}`), "",
    ...(r.description ? ["El vecino escribió:", r.description, ""] : []), ...extras, "",
    `Lugar: ${map}`, `Responder en el panel: ${panel}`, "", "FixMyCity · KAIA-BOLIVIA S.R.L.",
  ].join("\n");
  return { subject: oneLine(`Nuevo reclamo ${r.code}: ${r.category}${r.area ? ` (${r.area})` : ""}`), html, text };
}

export function weekMail(w: WeekMail, appUrl: string): Mail {
  const range = `${day(w.weekStart)} al ${day(w.weekEnd)}`;
  const tiles: [number, string][] = [[w.created, "nuevos"], [w.resolved, "resueltos"], [w.open, "abiertos hoy"]];
  const alerts = [
    w.unattended ? `${plural(w.unattended, "reclamo todavía no tiene", "reclamos todavía no tienen")} respuesta del municipio.` : "",
    w.stale ? `${plural(w.stale, "reclamo lleva", "reclamos llevan")} más de 30 días sin novedades.` : "",
  ].filter(Boolean);
  const topMeta = (t: WeekMail["top"][number]) =>
    [t.supports ? plural(t.supports, "vecino más afectado", "vecinos más afectados") : "", t.days ? `hace ${plural(t.days, "día", "días")}` : "de hoy"].filter(Boolean).join(", ");
  const h2 = (s: string) => `<h2 style="margin:24px 0 8px;font-size:18px">${s}</h2>`;
  const html = layout(`${w.created} nuevos, ${w.resolved} resueltos, ${w.open} abiertos.`, `
<h1 style="margin:0 0 4px;font-size:24px;line-height:1.25">Resumen semanal de reclamos</h1>
<p style="margin:0 0 16px;color:#555555">${esc(w.municipality)}, del ${range}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${tiles.map(([n, l]) =>
    `<td width="33%" style="padding:12px 8px;background:#F7F7F3;border-top:4px solid #FFC400;text-align:center"><div style="font-size:30px;font-weight:bold;line-height:1.2">${n}</div><div style="font-size:14px;color:#555555">${l}</div></td>`).join("")}</tr></table>
${alerts.length ? `<p style="margin:16px 0 0;font-weight:bold">${alerts.join("<br>")}</p>` : ""}
${w.top.length ? h2("Por dónde empezar") + w.top.map((t) =>
    `<p style="margin:0 0 10px"><a href="${esc(`${appUrl}/panel/reclamo/${t.reportId}`)}" style="color:#111111;font-weight:bold">${esc(t.category)} · ${esc(t.code)}</a><br><span style="color:#555555">${topMeta(t)}</span></p>`).join("") : ""}
${w.areas.length ? h2("Abiertos por área") + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${w.areas.map((a) =>
    `<tr><td style="padding:6px 0;border-bottom:1px solid #E5E5DF">${esc(a.name)}</td><td align="right" style="padding:6px 0;border-bottom:1px solid #E5E5DF;font-weight:bold">${a.open}</td></tr>`).join("")}</table>` : ""}
<div style="margin-top:24px">${button(`${appUrl}/panel`, "Abrir el panel")}${button(`${appUrl}/transparencia`, "Ver la página pública", false)}</div>`);
  const text = [
    "Resumen semanal de reclamos", `${w.municipality}, del ${range}`, "", ...tiles.map(([n, l]) => `${n} ${l}`), "", ...alerts, "",
    ...(w.top.length ? ["Por dónde empezar:", ...w.top.map((t) => `- ${t.category} ${t.code}: ${topMeta(t)}. ${appUrl}/panel/reclamo/${t.reportId}`), ""] : []),
    ...(w.areas.length ? ["Abiertos por área:", ...w.areas.map((a) => `- ${a.name}: ${a.open}`), ""] : []),
    `Panel: ${appUrl}/panel`, `Página pública: ${appUrl}/transparencia`, "", "FixMyCity · KAIA-BOLIVIA S.R.L.",
  ].join("\n");
  return { subject: oneLine(`Resumen semanal: ${plural(w.created, "reclamo nuevo", "reclamos nuevos")}, ${plural(w.resolved, "resuelto", "resueltos")}`), html, text };
}
