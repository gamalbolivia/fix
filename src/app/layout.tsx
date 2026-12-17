import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppMenu } from "@/components/AppMenu";
import { PoweredByGaia } from "@/components/PoweredByGaia";
import { RegisterServiceWorker } from "@/components/RegisterServiceWorker";
import { t } from "@/i18n";

export const metadata: Metadata = {
  title: t("appName"),
  description: t("tagline"),
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#FFC400" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-dvh antialiased">
        <div className="fix-hazard" aria-hidden="true" />
        <AppMenu />
        {children}
        <PoweredByGaia />
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
