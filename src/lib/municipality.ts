import type { LatLng } from "@/domain/duplicates";
import { parsePgPolygon, pointInPolygon } from "@/domain/geo";

export type Municipality = { id: string; name: string; boundary: LatLng[] };

/**
 * Municipio que cubre el punto, o null. Usa trazado de rayo: un punto sobre el borde que comparten
 * dos vecinos cae en uno solo (el lado "mayor"), nunca en ambos ni en ninguno.
 */
export function resolveMunicipalityIn(point: LatLng, municipalities: Municipality[]): Municipality | null {
  return municipalities.find((m) => pointInPolygon(point, m.boundary)) ?? null;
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
