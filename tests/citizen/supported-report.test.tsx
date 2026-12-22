// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { PushToggle } from "@/components/NotificationsScreen";
import { SupportedReportView } from "@/components/SupportedReportView";
import { VoiceNote } from "@/components/VoiceNote";
import type { PushDeps } from "@/lib/push";

vi.mock("@/components/MiniMapClient", () => ({ MiniMapClient: () => null }));

test("quien se sumó ve código, estado, historial y respuesta del municipio", () => {
  render(<SupportedReportView report={{
    trackingCode: "FIX-ABC123", status: "asignado", category: "Bache", area: "Obras Públicas", point: { lat: -17.39, lng: -66.26 }, supports: 3,
    events: [{ status: "recibido", at: "2026-12-20T12:00:00Z" }, { status: "asignado", at: "2026-12-21T12:00:00Z", note: "Va la cuadrilla 3" }],
  }} />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("FIX-ABC123");
  expect(screen.getByText(/3 vecinos afectados/)).toBeInTheDocument();
  expect(screen.getByText("Va la cuadrilla 3")).toBeInTheDocument();
});

test("la nota de voz se puede reproducir, y si falla se dice", () => {
  const { container, rerender } = render(<VoiceNote url="https://x.test/nota.webm" />);
  expect(container.querySelector("audio")).toHaveAttribute("src", "https://x.test/nota.webm");
  rerender(<VoiceNote url={null} />);
  expect(screen.getByRole("alert")).toBeInTheDocument();
});

describe("PushToggle", () => {
  const deps = (over: Partial<PushDeps> = {}): PushDeps => ({
    supported: () => true, permission: () => "default", requestPermission: async () => "granted",
    subscribe: async () => ({ endpoint: "https://p.test/a" }), save: async () => {}, existing: async () => null, remove: async () => {},
    wanted: () => false, setWanted: () => {}, sendTest: async () => {}, waitForPush: async () => "shown", ...over,
  });
  test("al activar dice que quedó activo y permite desactivar", async () => {
    render(<PushToggle deps={() => deps()} />);
    fireEvent.click(screen.getByRole("button", { name: /activar avisos/i }));
    expect(await screen.findByText(/avisos activados/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /desactivar/i }));
    expect(await screen.findByRole("button", { name: /^activar avisos/i })).toBeInTheDocument();
  });
  test.each([
    ["bloqueado", { permission: () => "denied" as const }, /bloqueadas/i],
    ["sin respuesta", { requestPermission: async () => "default" as const }, /falta tu permiso/i],
    ["navegador sin avisos", { supported: () => false }, /en iphone/i],
  ])("cada causa tiene su mensaje: %s", async (_, over, message) => {
    render(<PushToggle deps={() => deps(over)} />);
    fireEvent.click(screen.getByRole("button", { name: /activar avisos/i }));
    expect(await screen.findByText(message)).toBeInTheDocument();
  });
  test("si el navegador quitó el permiso, avisa al abrir y permite activar otra vez", async () => {
    render(<PushToggle deps={() => deps({ wanted: () => true })} />);
    expect(await screen.findByText(/quitó el permiso/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^activar avisos/i })).toBeInTheDocument();
  });
  test("«Probar aviso» dice si llegó o no", async () => {
    const on = { permission: () => "granted" as const, existing: async () => ({ endpoint: "https://p.test/a" }) };
    const { unmount } = render(<PushToggle deps={() => deps(on)} />);
    fireEvent.click(await screen.findByRole("button", { name: /probar aviso/i }));
    expect(await screen.findByText(/llegó a este teléfono/i)).toBeInTheDocument();
    unmount();
    render(<PushToggle deps={() => deps({ ...on, waitForPush: async () => "none" })} />);
    fireEvent.click(await screen.findByRole("button", { name: /probar aviso/i }));
    expect(await screen.findByText(/no llegó a este teléfono/i)).toBeInTheDocument();
  });
  test("si no se pudo guardar, no dice que quedó activo", async () => {
    render(<PushToggle deps={() => deps({ save: async () => { throw new Error("x"); } })} />);
    fireEvent.click(screen.getByRole("button", { name: /activar avisos/i }));
    expect(await screen.findByText(/no se pudieron activar/i)).toBeInTheDocument();
    expect(screen.queryByText(/avisos activados/i)).toBeNull();
  });
});
