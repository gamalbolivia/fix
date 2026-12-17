/** Cookie de sesión persistente (no de sesión del navegador): se recuerda al reabrir la app. */
export const SESSION_COOKIE_OPTIONS = {
  maxAge: 60 * 60 * 24 * 400,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
};

/** Rutas del vecino: se entra con una sesión anónima, sin registro. */
const CITIZEN = ["/", "/reportar", "/mis-reclamos", "/reclamo", "/cerca", "/notificaciones"];
/** Rutas que exigen una cuenta real (personal municipal). */
const STAFF = ["/panel"];
const DEFAULT_HOME = "/reportar";

export type RouteDecision = { action: "next" } | { action: "anonymous" } | { action: "redirect"; to: string };

const matches = (list: string[], pathname: string) => list.some((p) => pathname === p || (p !== "/" && pathname.startsWith(`${p}/`)));

export function routeDecision(pathname: string, hasSession: boolean, isAnonymous = false): RouteDecision {
  const toLogin: RouteDecision = { action: "redirect", to: `/entrar?next=${encodeURIComponent(pathname)}` };
  if (matches(STAFF, pathname)) return hasSession && !isAnonymous ? { action: "next" } : toLogin;
  if (matches(CITIZEN, pathname)) return hasSession ? { action: "next" } : { action: "anonymous" };
  if (pathname === "/entrar" && hasSession && !isAnonymous) return { action: "redirect", to: DEFAULT_HOME };
  return { action: "next" };
}

/** Evita redirecciones abiertas: solo rutas del mismo sitio. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return DEFAULT_HOME;
  return next;
}
