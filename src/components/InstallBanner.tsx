"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { t } from "@/i18n";
import { INSTALL_READY, isInstalled, isIosBrowser, isSnoozed, offersInstall, snooze } from "@/lib/install";

/** Tarjeta «Instalar FixMyCity». Ocupa solo la barra de arriba, para no tapar la pantalla de reporte. */
export function InstallBanner() {
  const path = usePathname();
  const [mode, setMode] = useState<"hidden" | "prompt" | "ios">("hidden");
  const [steps, setSteps] = useState(false);

  useEffect(() => {
    if (isInstalled() || isSnoozed()) return;
    const ready = () => { if (window.__fixInstall && !isSnoozed()) setMode("prompt"); };
    const hide = () => { window.__fixInstall = null; setMode("hidden"); };
    window.addEventListener(INSTALL_READY, ready);
    window.addEventListener("appinstalled", hide);
    if (isIosBrowser(navigator)) setMode("ios");
    else ready();
    return () => { window.removeEventListener(INSTALL_READY, ready); window.removeEventListener("appinstalled", hide); };
  }, []);

  if (mode === "hidden" || !offersInstall(path)) return null;

  const close = () => { snooze(); setMode("hidden"); };
  const install = async () => {
    if (mode === "ios") { setSteps((s) => !s); return; }
    const event = window.__fixInstall;
    // El navegador permite usar cada aviso una sola vez.
    window.__fixInstall = null;
    setMode("hidden");
    if (!event) return;
    try {
      await event.prompt();
      if ((await event.userChoice).outcome === "dismissed") snooze();
    } catch { /* el navegador ya no permite instalar: no hay nada que mostrar */ }
  };

  return (
    <section aria-label={t("installTitle")} className="fix-enter absolute inset-x-2 top-1 z-[1100] mx-auto max-w-md rounded-2xl bg-[#2A2B31] text-white shadow-lg ring-1 ring-white/20">
      <div className="flex min-h-16 items-center gap-2 pl-3">
        <img src="/icon-192.png" alt="" width={40} height={40} className="shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <p className="text-[.9375rem] font-bold leading-tight">{t("installTitle")}</p>
          <p className="text-xs leading-tight text-white/75">{t("installNote")}</p>
        </div>
        <button type="button" onClick={() => void install()} aria-expanded={mode === "ios" ? steps : undefined}
          className="min-h-12 shrink-0 rounded-xl bg-[#FFC400] px-3 text-[.9375rem] font-bold text-[#111111]">{mode === "ios" ? t("installHow") : t("installCta")}</button>
        <button type="button" onClick={close} aria-label={t("installClose")} className="inline-flex min-h-12 w-10 shrink-0 items-center justify-center">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg>
        </button>
      </div>
      {steps ? (
        <ol className="list-decimal space-y-2 border-t border-white/20 py-3 pl-9 pr-4">
          <li>{t("installIosShare")}</li>
          <li>{t("installIosAdd")}</li>
          <li>{t("installIosConfirm")}</li>
        </ol>
      ) : null}
    </section>
  );
}
