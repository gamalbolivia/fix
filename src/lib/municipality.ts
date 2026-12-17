import type { LatLng } from "@/domain/duplicates";
import { parsePgPolygon, pointInPolygon } from "@/domain/geo";

function polygonArea(poly: LatLng[]): number {
  let sum = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) sum += poly[j].lng * poly[i].lat - poly[i].lng * poly[j].lat;
  return Math.abs(sum) / 2;
}

export type Municipality = { id: string; name: string; boundary: LatLng[] };

/**
 * Municipio que cubre el punto, o null. Usa trazado de rayo: un punto sobre el borde que comparten
 * dos vecinos cae en uno solo (el lado "mayor"), nunca en ambos ni en ninguno.
 */
export function resolveMunicipalityIn(point: LatLng, municipalities: Municipality[]): Municipality | null {
  // Si varios cubren el punto (p. ej. una zona de prueba amplia sobre un municipio real), gana el más pequeño.
  const hits = municipalities.filter((m) => pointInPolygon(point, m.boundary));
  hits.sort((a, b) => polygonArea(a.boundary) - polygonArea(b.boundary));
  return hits[0] ?? null;
}

async function loadFromSupabase(): Promise<Municipality[]> {
  const { createSupabaseBrowserClient } = await import("./supabase/client");
  const { data, error } = await createSupabaseBrowserClient().from("municipalities").select("id, name, boundary");
  if (error) throw error;
  return (data ?? []).map((m) => ({ id: m.id as string, name: m.name as string, boundary: parsePgPolygon(String(m.boundary)) }));
}

export async function resolveMunicipality(
  point: LatLng,
  load: () => Promise<Municipality[]> = loadFromSupabase,
): Promise<Municipality | null> {
  return resolveMunicipalityIn(point, await load());
}
