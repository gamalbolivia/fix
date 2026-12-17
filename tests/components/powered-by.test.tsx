// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { PoweredByGaia } from "@/components/PoweredByGaia";

test("el sello dice Powered by GAIA", () => {
  render(<PoweredByGaia />);
  expect(screen.getByText("Powered by")).toBeTruthy();
  expect(screen.getByText("AIA")).toBeTruthy();
});
