// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { PanelView, type PanelReport } from "@/components/PanelView";

vi.mock("@/components/Heatmap", () => ({ Heatmap: ({ points }: { points: unknown[] }) => <div data-testid="heatmap">{points.length} puntos</div> }));

const reports: PanelReport[] = [
  { id: "1", trackingCode: "FIX-000001", categoryKey: "bache", categoryLabel: "Bache", areaId: "a1", areaLabel: "Obras", status: "recibido", lat: -17.39, lng: -66.23, createdAt: "2026-12-01T00:00:00Z", respondedAt: null },
  { id: "2", trackingCode: "FIX-000002", categoryKey: "basura", categoryLabel: "Basura", areaId: "a2", areaLabel: "Limpieza", status: "asignado", lat: -17.4, lng: -66.2, createdAt: "2026-12-01T00:00:00Z", respondedAt: "2026-12-01T04:00:00Z" },
  { id: "3", trackingCode: "FIX-000003", categoryKey: "bache", categoryLabel: "Bache", areaId: "a1", areaLabel: "Obras", status: "asignado", lat: -17.41, lng: -66.21, createdAt: "2026-12-01T00:00:00Z", respondedAt: "2026-12-01T08:00:00Z" },
];

const rowsShown = () => within(screen.getByRole("table")).getAllByRole("row").slice(1).map((r) => r.textContent);

describe("PanelView", () => {
  test("shows the heat map and the mean response time", () => {
    render(<PanelView reports={reports} />);
    expect(screen.getByTestId("heatmap")).toHaveTextContent("3 puntos");
    expect(screen.getByText(/tiempo medio de respuesta/i).parentElement).toHaveTextContent("6 h");
  });

  test("filters by status, category and area, and the map follows the filter", () => {
    render(<PanelView reports={reports} />);
    fireEvent.change(screen.getByLabelText(/estado/i), { target: { value: "asignado" } });
    expect(rowsShown()).toHaveLength(2);
    fireEvent.change(screen.getByLabelText(/categoría/i), { target: { value: "bache" } });
    expect(rowsShown()).toHaveLength(1);
    expect(rowsShown()[0]).toContain("FIX-000003");
    expect(screen.getByTestId("heatmap")).toHaveTextContent("1 puntos");
    fireEvent.change(screen.getByLabelText(/área/i), { target: { value: "a2" } });
    expect(screen.getByText(/no hay reclamos con esos filtros/i)).toBeInTheDocument();
  });

  test("an empty municipality shows a message and no average", () => {
    render(<PanelView reports={[]} />);
    expect(screen.getByText(/no hay reclamos con esos filtros/i)).toBeInTheDocument();
    expect(screen.getByText(/tiempo medio de respuesta/i).parentElement).toHaveTextContent("—");
  });
});
