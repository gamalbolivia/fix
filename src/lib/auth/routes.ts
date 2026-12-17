/** Cookie de sesión persistente (no de sesión del navegador): se recuerda al reabrir la app. */
export const SESSION_COOKIE_OPTIONS = {
  maxAge: 60 * 60 * 24 * 400,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
};

const PROTECTED = ["/reportar", "/mis-reclamos", "/reclamo", "/cerca", "/notificaciones", "/panel"];
const DEFAULT_HOME = "/reportar";

export type RouteDecision = { action: "next" } | { action: "redirect"; to: string };

export function routeDecision(pathname: string, hasSession: boolean): RouteDecision {
  const isProtected = PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (isProtected && !hasSession) return { action: "redirect", to: `/entrar?next=${encodeURIComponent(pathname)}` };
  if (pathname === "/entrar" && hasSession) return { action: "redirect", to: DEFAULT_HOME };
  return { action: "next" };
}

/** Evita redirecciones abiertas: solo rutas del mismo sitio. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return DEFAULT_HOME;
  return next;
}
