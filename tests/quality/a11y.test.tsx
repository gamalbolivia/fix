// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { axe } from "vitest-axe";
import { describe, expect, test, vi } from "vitest";
import AyudaPage from "@/app/ayuda/page";
import PrivacidadPage from "@/app/privacidad/page";
import { EntrarForm } from "@/app/(auth)/entrar/EntrarForm";
import { NearbyList } from "@/components/NearbyList";
import { NotificationList } from "@/components/NotificationList";
import { PanelView } from "@/components/PanelView";
import { ReportForm } from "@/components/ReportForm";
import { StatusActions } from "@/components/StatusActions";
import { Timeline } from "@/components/Timeline";

vi.mock("@/components/Heatmap", () => ({ Heatmap: () => <div role="img" aria-label="Mapa de calor de reclamos" /> }));
vi.mock("@/components/MapView", () => ({ default: () => <div role="img" aria-label="Mapa" /> }));
vi.mock("next/dynamic", () => ({ default: () => () => <div role="img" aria-label="Mapa" /> }));
vi.mock("next/link", () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));

/** Solo fallas graves o críticas (el plan: "sin violaciones graves"). */
async function serious(container: HTMLElement) {
  const results = await axe(container, { rules: { "color-contrast": { enabled: false } } }); // jsdom no calcula estilos; el contraste se prueba en tests/brand.test.ts
  return results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.help}`);
}

const deps = {
  suggest: async () => ({ categoryKey: null }), nearby: async () => [], send: async () => ({ id: "r", trackingCode: "FIX-000001", status: "recibido" as const }),
  enqueue: async () => {}, support: async () => {},
};

describe("accessibility (axe, serious and critical)", () => {
  test("help and FAQ", async () => { expect(await serious(render(<AyudaPage />).container)).toEqual([]); });
  test("privacy", async () => { expect(await serious(render(<PrivacidadPage />).container)).toEqual([]); });
  test("sign-in form", async () => {
    expect(await serious(render(<EntrarForm onEmail={async () => {}} onGoogle={async () => {}} />).container)).toEqual([]);
  });
  test("report form", async () => {
    expect(await serious(render(<ReportForm categories={[{ key: "bache", label: "Bache" }]} deps={deps} />).container)).toEqual([]);
  });
  test("nearby list", async () => {
    const r = render(<NearbyList support={async () => {}} reports={[{ id: "a", trackingCode: "FIX-000001", categoryLabel: "Bache", status: "asignado", distanceMeters: 30 }]} />);
    expect(await serious(r.container)).toEqual([]);
  });
  test("my report timeline", async () => {
    expect(await serious(render(<Timeline events={[{ status: "recibido", at: "2026-12-01T10:00:00Z" }, { status: "asignado", at: "2026-12-02T10:00:00Z" }]} />).container)).toEqual([]);
  });
  test("notifications", async () => {
    const r = render(<NotificationList markRead={async () => {}} items={[{ id: "n", reportId: "r", message: "Tu reclamo FIX-000001 cambió a: Asignado.", readAt: null }]} />);
    expect(await serious(r.container)).toEqual([]);
  });
  test("municipal panel", async () => {
    const r = render(<PanelView reports={[{ id: "1", trackingCode: "FIX-000001", categoryKey: "bache", categoryLabel: "Bache", areaId: "a", areaLabel: "Obras", status: "recibido", lat: -17.39, lng: -66.23, createdAt: "2026-12-01T00:00:00Z", respondedAt: null }]} />);
    expect(await serious(r.container)).toEqual([]);
  });
  test("panel status actions", async () => {
    expect(await serious(render(<StatusActions reportId="r" status="recibido" patch={async () => ({ status: 200 })} />).container)).toEqual([]);
  });
});
