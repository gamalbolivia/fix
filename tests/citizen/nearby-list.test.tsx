// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { NearbyList } from "@/components/NearbyList";

const reports = [
  { id: "a", trackingCode: "FIX-000001", categoryLabel: "Bache", status: "asignado" as const, distanceMeters: 35 },
  { id: "b", trackingCode: "FIX-000002", categoryLabel: "Basura", status: "recibido" as const, distanceMeters: 480 },
];

describe("NearbyList", () => {
  test("shows each report with category, state and distance, nearest first as given", () => {
    render(<NearbyList reports={reports} support={vi.fn()} />);
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Bache");
    expect(items[0]).toHaveTextContent("35 m");
    expect(items[1]).toHaveTextContent("480 m");
  });

  test("each report can be supported", async () => {
    const support = vi.fn(async () => {});
    render(<NearbyList reports={reports} support={support} />);
    fireEvent.click(screen.getAllByRole("button", { name: /me afecta también/i })[1]);
    await waitFor(() => expect(support).toHaveBeenCalledWith("b"));
  });

  test("an empty area says so instead of showing a blank screen", () => {
    render(<NearbyList reports={[]} support={vi.fn()} />);
    expect(screen.getByText(/no hay reclamos cerca/i)).toBeInTheDocument();
  });
});
