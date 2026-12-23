/** Lo que el navegador entrega cuando la app se puede instalar (Chrome y derivados en Android). */
export interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window { __fixInstall?: InstallPromptEvent | null }
}

export const INSTALL_READY = "fix-install-ready";
const SNOOZE_KEY = "fix-install-snooze";
/** Quien cierra el aviso no lo vuelve a ver por dos semanas. */
export const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Va en el HTML, antes de React: en un teléfono lento el navegador puede avisar antes de que la página termine de cargar.
 * Fuera de Android no se toca el comportamiento del navegador.
 */
export const CAPTURE_INSTALL_SCRIPT = `if(/Android/i.test(navigator.userAgent))addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__fixInstall=e;dispatchEvent(new Event("${INSTALL_READY}"))});`;

/** iPhone o iPad en un navegador con «Agregar a inicio». Los navegadores internos de otras apps no lo ofrecen. */
export function isIosBrowser(nav: { userAgent: string; maxTouchPoints: number }): boolean {
  const ios = /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);
  return ios && /Safari\//.test(nav.userAgent) && !/FBAN|FBAV|Instagram|WhatsApp|TikTok|musical_ly|GSA\//i.test(nav.userAgent);
}

export function isInstalled(): boolean {
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

export function isSnoozed(now = Date.now()): boolean {
  try { return now < Number(localStorage.getItem(SNOOZE_KEY) ?? 0); } catch { return false; }
}

export function snooze(now = Date.now()): void {
  try { localStorage.setItem(SNOOZE_KEY, String(now + SNOOZE_MS)); } catch { /* sin almacenamiento: solo se cierra en esta visita */ }
}

/** El personal municipal y la pantalla de ingreso no ven el aviso. */
export function offersInstall(path: string): boolean {
  return !/^\/(panel|entrar)(\/|$)/.test(path);
}
