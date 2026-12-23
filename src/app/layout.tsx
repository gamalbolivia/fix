import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppMenu } from "@/components/AppMenu";
import { InstallBanner } from "@/components/InstallBanner";
import { SiteFooter } from "@/components/SiteFooter";
import { RegisterServiceWorker } from "@/components/RegisterServiceWorker";
import { t } from "@/i18n";
import { CAPTURE_INSTALL_SCRIPT } from "@/lib/install";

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
        <script dangerouslySetInnerHTML={{ __html: CAPTURE_INSTALL_SCRIPT }} />
        <div className="fix-hazard" aria-hidden="true" />
        <InstallBanner />
        <AppMenu />
        {children}
        <SiteFooter />
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
