// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ReportForm, type ReportFormDeps } from "@/components/ReportForm";
import { PermanentSubmitError, TransientSubmitError, type ReportDraft } from "@/lib/submit";

vi.mock("@/components/PhotoCapture", () => ({
  PhotoCapture: ({ onChange }: { onChange: (b: Blob[]) => void }) => (
    <button onClick={() => onChange([new Blob(["x"], { type: "image/jpeg" })])}>agregar-foto-prueba</button>
  ),
}));
vi.mock("@/components/AudioNote", () => ({ AudioNote: () => null }));
vi.mock("@/components/LocationPicker", () => ({
  LocationPicker: ({ onChange }: { onChange: (p: { lat: number; lng: number }, source?: "auto" | "user") => void }) => (
    <>
      <button onClick={() => onChange({ lat: -17.39, lng: -66.23 })}>marcar-ubicacion-prueba</button>
      <button onClick={() => onChange({ lat: -17.39, lng: -66.23 }, "auto")}>gps-automatico-prueba</button>
    </>
  ),
}));

const categories = [{ key: "bache", label: "Bache" }, { key: "basura", label: "Basura" }];
let deps: ReportFormDeps;
const send = vi.fn();
const enqueue = vi.fn(async (_d: ReportDraft) => {});

beforeEach(() => {
  send.mockReset().mockResolvedValue({ id: "r1", trackingCode: "FIX-A1B2C3", status: "recibido", duplicates: [] });
  enqueue.mockClear();
  deps = {
    suggest: vi.fn(async () => ({ categoryKey: "bache", confidence: 0.9, description: "Bache en la calzada" })),
    nearby: vi.fn(async () => []),
    send,
    enqueue,
    support: vi.fn(async () => {}),
  };
});

async function fill({ category }: { category?: string } = {}) {
  fireEvent.click(screen.getByText("agregar-foto-prueba"));
  fireEvent.click(screen.getByText("marcar-ubicacion-prueba"));
  if (category) fireEvent.click(await screen.findByRole("radio", { name: new RegExp(category, "i") }));
}

describe("ReportForm", () => {
  test("the emergency notice is shown from the start, right below the Send button", () => {
    render(<ReportForm categories={categories} deps={deps} />);
    const notice = screen.getByText(/no atiende emergencias/i);
    expect(screen.getByRole("button", { name: /enviar reporte/i }).nextElementSibling).toBe(notice);
  });

  test("GAIA suggests the category and the description from the photo", async () => {
    render(<ReportForm categories={categories} deps={deps} />);
    await fill();
    await waitFor(() => expect(screen.getByRole("radio", { name: /bache/i })).toBeChecked());
    expect(screen.getByLabelText(/descripción/i)).toHaveValue("Bache en la calzada");
  });

  test("when GAIA cannot decide the citizen picks by hand and can still send", async () => {
    deps.suggest = vi.fn(async () => ({ categoryKey: null }));
    render(<ReportForm categories={categories} deps={deps} />);
    await fill({ category: "basura" });
    fireEvent.click(screen.getByRole("button", { name: /enviar reporte/i }));
    await waitFor(() => expect(send).toHaveBeenCalled());
    expect((send.mock.calls[0] as [ReportDraft])[0]).toMatchObject({ categoryKey: "basura", lat: -17.39, lng: -66.23 });
  });

  test("the Send button stays disabled until there is a photo, a location and a category", async () => {
    deps.suggest = vi.fn(async () => ({ categoryKey: null }));
    render(<ReportForm categories={categories} deps={deps} />);
    expect(screen.getByRole("button", { name: /enviar reporte/i })).toBeDisabled();
    fireEvent.click(screen.getByText("agregar-foto-prueba"));
    fireEvent.click(screen.getByText("marcar-ubicacion-prueba"));
    expect(screen.getByRole("button", { name: /enviar reporte/i })).toBeDisabled();
    fireEvent.click(await screen.findByRole("radio", { name: /bache/i }));
    expect(screen.getByRole("button", { name: /enviar reporte/i })).toBeEnabled();
  });

  test("after sending it asks for an optional email or mobile to follow up, and saves it", async () => {
    const saveContact = vi.fn(async () => {});
    deps.saveContact = saveContact;
    render(<ReportForm categories={categories} deps={deps} />);
    await fill({ category: "bache" });
    fireEvent.click(screen.getByRole("button", { name: /enviar reporte/i }));
    fireEvent.change(await screen.findByLabelText(/celular/i), { target: { value: "71234567" } });
    fireEvent.click(screen.getByRole("button", { name: /guardar contacto/i }));
    await waitFor(() => expect(saveContact).toHaveBeenCalledWith("r1", { phone: "+59171234567" }));
    expect(await screen.findByText(/guardamos tu contacto/i)).toBeInTheDocument();
  });

  test("an invalid contact is rejected without calling the server", async () => {
    const saveContact = vi.fn(async () => {});
    deps.saveContact = saveContact;
    render(<ReportForm categories={categories} deps={deps} />);
    await fill({ category: "bache" });
    fireEvent.click(screen.getByRole("button", { name: /enviar reporte/i }));
    fireEvent.change(await screen.findByLabelText(/correo/i), { target: { value: "mal" } });
    fireEvent.click(screen.getByRole("button", { name: /guardar contacto/i }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(saveContact).not.toHaveBeenCalled();
  });

  test("the confirmation does not promise notifications it cannot send", async () => {
    render(<ReportForm categories={categories} deps={deps} />);
    await fill({ category: "bache" });
    fireEvent.click(screen.getByRole("button", { name: /enviar reporte/i }));
    await screen.findByText("FIX-A1B2C3");
    expect(screen.queryByText(/te avisaremos cuando cambie/i)).toBeNull();
  });

  test("a successful send shows the FIX- code and the progress", async () => {
    render(<ReportForm categories={categories} deps={deps} />);
    await fill({ category: "bache" });
    fireEvent.click(screen.getByRole("button", { name: /enviar reporte/i }));
    expect(await screen.findByText("FIX-A1B2C3")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: /progreso/i })).toHaveTextContent("Recibido");
  });

  test("double tap on Send creates a single report", async () => {
    let resolve!: (v: unknown) => void;
    send.mockImplementation(() => new Promise((r) => { resolve = r; }));
    render(<ReportForm categories={categories} deps={deps} />);
    await fill({ category: "bache" });
    const btn = screen.getByRole("button", { name: /enviar reporte/i });
    fireEvent.click(btn);
    fireEvent.click(btn);
    await waitFor(() => expect(send).toHaveBeenCalled());
    resolve({ id: "r1", trackingCode: "FIX-A1B2C3", status: "recibido", duplicates: [] });
    await screen.findByText("FIX-A1B2C3");
    expect(send).toHaveBeenCalledTimes(1);
  });

  test("without signal the report is saved on the phone as pending", async () => {
    send.mockRejectedValue(new TransientSubmitError("network"));
    render(<ReportForm categories={categories} deps={deps} />);
    await fill({ category: "bache" });
    fireEvent.click(screen.getByRole("button", { name: /enviar reporte/i }));
    expect(await screen.findByText(/pendiente de envío/i)).toBeInTheDocument();
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect((enqueue.mock.calls[0] as unknown as [ReportDraft])[0]).toMatchObject({ categoryKey: "bache" });
  });

  test("the queued draft keeps the same idempotency key as the failed attempt", async () => {
    send.mockRejectedValue(new TransientSubmitError("network"));
    render(<ReportForm categories={categories} deps={deps} />);
    await fill({ category: "bache" });
    fireEvent.click(screen.getByRole("button", { name: /enviar reporte/i }));
    await screen.findByText(/pendiente de envío/i);
    expect((enqueue.mock.calls[0] as unknown as [ReportDraft])[0].idempotencyKey).toBe((send.mock.calls[0] as [ReportDraft])[0].idempotencyKey);
  });

  test("outside coverage tells the citizen and keeps the form with its photo", async () => {
    send.mockRejectedValue(new PermanentSubmitError("outside_coverage"));
    render(<ReportForm categories={categories} deps={deps} />);
    await fill({ category: "bache" });
    fireEvent.click(screen.getByRole("button", { name: /enviar reporte/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/aún no cubre esa zona/i);
    expect(screen.getByRole("button", { name: /enviar reporte/i })).toBeEnabled();
    expect(enqueue).not.toHaveBeenCalled();
  });

  test("a nearby open report is offered as 'me afecta también' instead of creating another", async () => {
    deps.nearby = vi.fn(async () => [{ id: "r9", status: "asignado" as const, lat: -17.39, lng: -66.23, createdAt: "2026-12-01T00:00:00Z" }]);
    render(<ReportForm categories={categories} deps={deps} />);
    await fill({ category: "bache" });
    fireEvent.click(screen.getByRole("button", { name: /enviar reporte/i }));
    fireEvent.click(await screen.findByRole("button", { name: /me afecta también/i }));
    await waitFor(() => expect(deps.support).toHaveBeenCalledWith("r9"));
    expect(send).not.toHaveBeenCalled();
  });

  test("the citizen can still report anyway when the nearby one is a different problem", async () => {
    deps.nearby = vi.fn(async () => [{ id: "r9", status: "recibido" as const, lat: -17.39, lng: -66.23, createdAt: "2026-12-01T00:00:00Z" }]);
    render(<ReportForm categories={categories} deps={deps} />);
    await fill({ category: "bache" });
    fireEvent.click(screen.getByRole("button", { name: /enviar reporte/i }));
    fireEvent.click(await screen.findByRole("button", { name: /reportar de todos modos/i }));
    expect(await screen.findByText("FIX-A1B2C3")).toBeInTheDocument();
  });

  test("if the nearby lookup fails the report is still sent", async () => {
    deps.nearby = vi.fn(async () => { throw new Error("offline"); });
    render(<ReportForm categories={categories} deps={deps} />);
    await fill({ category: "bache" });
    fireEvent.click(screen.getByRole("button", { name: /enviar reporte/i }));
    expect(await screen.findByText("FIX-A1B2C3")).toBeInTheDocument();
  });

  test("the nearby lookup covers every category and shows what the other report is", async () => {
    deps.nearby = vi.fn(async () => [{ id: "r9", status: "asignado" as const, lat: -17.39, lng: -66.23, createdAt: "2026-12-01T00:00:00Z",
      trackingCode: "FIX-ZZZ999", categoryKey: "basura", categoryLabel: "Basura", distanceMeters: 18, supports: 4 }]);
    render(<ReportForm categories={categories} deps={deps} />);
    await fill({ category: "bache" });
    fireEvent.click(screen.getByRole("button", { name: /enviar reporte/i }));
    expect(await screen.findByText(/FIX-ZZZ999/)).toHaveTextContent(/a 18 m · 4 vecinos afectados/);
    fireEvent.click(screen.getByRole("button", { name: /me afecta también/i }));
    expect(await screen.findByRole("link", { name: /avisos/i })).toHaveAttribute("href", "/notificaciones");
  });

  test("after sending the code can be copied or shared", async () => {
    render(<ReportForm categories={categories} deps={deps} />);
    await fill({ category: "bache" });
    fireEvent.click(screen.getByRole("button", { name: /enviar reporte/i }));
    await screen.findByText("FIX-A1B2C3");
    expect(screen.getByRole("button", { name: /copiar código/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /compartir/i })).toBeInTheDocument();
  });

  test("the progress bar counts the finished steps", async () => {
    deps.suggest = vi.fn(async () => ({ categoryKey: null }));
    render(<ReportForm categories={categories} deps={deps} />);
    const bar = screen.getByRole("progressbar", { name: /avance/i });
    expect(bar).toHaveAttribute("aria-valuenow", "0");
    fireEvent.click(screen.getByText("agregar-foto-prueba"));
    fireEvent.click(screen.getByText("marcar-ubicacion-prueba"));
    expect(bar).toHaveAttribute("aria-valuenow", "2");
  });

  test("a location found automatically does not count until the person confirms it", async () => {
    deps.suggest = vi.fn(async () => ({ categoryKey: null }));
    render(<ReportForm categories={categories} deps={deps} />);
    const bar = screen.getByRole("progressbar", { name: /avance/i });
    fireEvent.click(screen.getByText("gps-automatico-prueba"));
    expect(bar).toHaveAttribute("aria-valuenow", "0");
    expect(screen.getByRole("heading", { name: /toma una foto/i })).toHaveAttribute("aria-current", "step");
    fireEvent.click(screen.getByRole("button", { name: /el problema está aquí/i }));
    expect(bar).toHaveAttribute("aria-valuenow", "1");
    expect(screen.queryByRole("button", { name: /el problema está aquí/i })).not.toBeInTheDocument();
  });
});
