import { osmPublicProvider } from "./osm";

export interface MapProvider {
  tileUrl: string;
  attribution: string;
}

/** Elige el proveedor de mapas. Una URL de teselas en el entorno reemplaza a OSM público sin tocar código. */
export function getMapProvider(env: { NEXT_PUBLIC_MAP_TILE_URL?: string }): MapProvider {
  if (!env.NEXT_PUBLIC_MAP_TILE_URL) return osmPublicProvider;
  return { tileUrl: env.NEXT_PUBLIC_MAP_TILE_URL, attribution: osmPublicProvider.attribution };
}
