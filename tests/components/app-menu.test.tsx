// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/cerca" }));
import { AppMenu } from "@/components/AppMenu";

test("el menú abre con tres rayas, marca la página actual y cierra con Escape", () => {
  render(<AppMenu />);
  expect(screen.queryByRole("navigation", { name: "Menú principal" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Abrir menú" }));
  const nav = screen.getByRole("navigation", { name: "Menú principal" });
  expect(nav.querySelectorAll("a")).toHaveLength(7);
  expect(screen.getByRole("link", { name: "Avisos" }).getAttribute("href")).toBe("/notificaciones");
  expect(screen.getByRole("link", { name: "Cerca de mí" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: "Reportar un problema" }).getAttribute("href")).toBe("/");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("navigation", { name: "Menú principal" })).toBeNull();
});
