import type { MapProvider } from "./provider";

/** Servidores públicos de OpenStreetMap: solo para piloto (política de uso aceptable). */
export const osmPublicProvider: MapProvider = {
  tileUrl: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution: "© colaboradores de OpenStreetMap",
};
