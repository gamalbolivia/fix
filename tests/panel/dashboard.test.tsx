// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { expect, test } from "vitest";
import { Dashboard, type PanelUser } from "@/components/Dashboard";
import type { PanelReport } from "@/components/PanelView";

const NOW = Date.parse("2026-12-17T12:00:00Z");
const reports: PanelReport[] = [{
  id: "1", trackingCode: "FIX-AAA111", categoryKey: "bache", categoryLabel: "Bache", areaId: "a", areaLabel: "Obras",
  status: "recibido", lat: -17.4, lng: -66.2, createdAt: "2026-12-15T10:00:00Z", respondedAt: null, contact: "+59171234567",
}];
const users: PanelUser[] = [{ userId: "abcdef123", isAnonymous: true, email: null, phone: "+59171234567", contactEmail: null, reportsCount: 1, openCount: 1, lastReportAt: "2026-12-15T10:00:00Z", joinedAt: null }];

test("muestra el resumen y cambia a usuarios", async () => {
  render(<Dashboard reports={reports} users={users} now={NOW} />);
  expect(screen.getByText("Abiertos")).toBeTruthy();
  fireEvent.click(screen.getByRole("tab", { name: "Usuarios" }));
  expect(screen.getByText("Anónimo abcdef")).toBeTruthy();
  expect(screen.getAllByText("+59171234567").length).toBeGreaterThan(0);
});
