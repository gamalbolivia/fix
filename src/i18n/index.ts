import { es } from "./es";

export function t(key: keyof typeof es): string {
  return es[key];
}
