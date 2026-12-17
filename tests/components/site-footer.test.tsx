// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { SiteFooter } from "@/components/SiteFooter";

test("el pie dice Built by GAIA, Powered by KAIA-BOLIVIA S.R.L. y el texto de GAIA", () => {
  render(<SiteFooter />);
  expect(screen.getByText("Built by")).toBeTruthy();
  expect(screen.getByText("Powered by")).toBeTruthy();
  expect(screen.getByText(/Government Artificial Intelligence Agent\) es parte del ecosistema agéntico desarrollado por/)).toBeTruthy();
});
