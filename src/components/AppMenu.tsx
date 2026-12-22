"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { Logo } from "./Logo";

const LINKS = [
  { href: "/", label: t("menuReport") },
  { href: "/cerca", label: t("nearby") },
  { href: "/mis-reclamos", label: t("menuMine") },
  { href: "/notificaciones", label: t("notificationsTitle") },
  { href: "/transparencia", label: t("transparencyTitle") },
  { href: "/ayuda", label: t("helpLink") },
  { href: "/privacidad", label: t("privacyTitle") },
] as const;

export function AppMenu() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const onClick = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onClick); };
  }, [open]);

  const current = (href: string) => (href === "/" ? path === "/" || path === "/reportar" : path.startsWith(href));
  return (
    <header className="relative z-[1000] bg-black text-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-2" ref={box}>
        <a href="/" aria-label={`${t("appName")} — ${t("menuReport")}`}><Logo /></a>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="app-menu"
          aria-label={open ? t("menuClose") : t("menuOpen")} className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-lg border border-white/30 bg-black text-white hover:border-[#FFC400] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFC400]">
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round">
            {open ? <path d="M5 5l14 14M19 5L5 19" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
        {open ? (
          <nav id="app-menu" aria-label="Menú principal" className="absolute right-4 top-full mt-1 w-64 rounded-xl border-2 border-black bg-white p-1 text-[#111111] shadow-lg">
            <ul>
              {LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} aria-current={current(l.href) ? "page" : undefined}
                    className={`block min-h-12 rounded-md px-3 py-3 font-semibold ${current(l.href) ? "bg-[#FFC400] text-[#111]" : ""}`}>{l.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>
    </header>
  );
}
