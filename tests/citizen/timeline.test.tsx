// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { Timeline } from "@/components/Timeline";

describe("Timeline", () => {
  test("lists the states in chronological order and marks the last one as current", () => {
    render(<Timeline events={[
      { status: "recibido", at: "2026-12-01T10:00:00Z" },
      { status: "asignado", at: "2026-12-02T10:00:00Z" },
      { status: "en_proceso", at: "2026-12-03T10:00:00Z" },
    ]} />);
    const items = within(screen.getByRole("list", { name: /progreso/i })).getAllByRole("listitem");
    expect(items.map((i) => i.textContent)).toEqual([
      expect.stringContaining("Recibido"), expect.stringContaining("Asignado"), expect.stringContaining("En proceso"),
    ]);
    expect(items[2]).toHaveAttribute("aria-current", "step");
    expect(items[0]).not.toHaveAttribute("aria-current");
  });

  test("sorts events that arrive out of order", () => {
    render(<Timeline events={[
      { status: "asignado", at: "2026-12-02T10:00:00Z" },
      { status: "recibido", at: "2026-12-01T10:00:00Z" },
    ]} />);
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Recibido");
    expect(items[1]).toHaveTextContent("Asignado");
  });

  test("a rejected report shows its final state in plain words", () => {
    render(<Timeline events={[{ status: "recibido", at: "2026-12-01T10:00:00Z" }, { status: "rechazado", at: "2026-12-02T10:00:00Z" }]} />);
    expect(screen.getByText(/No procede/i)).toBeInTheDocument();
  });
});

describe("Timeline: pasos que faltan y motivo", () => {
  test("muestra en gris los pasos que faltan", () => {
    render(<Timeline events={[{ status: "recibido", at: "2026-12-01T10:00:00Z" }]} />);
    const next = within(screen.getByRole("list", { name: /próximos pasos/i })).getAllByRole("listitem");
    expect(next.map((i) => i.textContent)).toEqual(["Asignado", "En proceso", "Resuelto"]);
  });
  test("un rechazo muestra su motivo y no ofrece más pasos", () => {
    render(<Timeline events={[{ status: "recibido", at: "2026-12-01T10:00:00Z" }, { status: "rechazado", at: "2026-12-02T10:00:00Z", note: "Es propiedad privada" }]} />);
    expect(screen.getByText(/Motivo: Es propiedad privada/)).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: /próximos pasos/i })).toBeNull();
  });
});
