// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { Brand } from "@/components/Brand";

describe("Brand", () => {
  test("shows FixMyCity as a sub-brand of GAIA", () => {
    render(<Brand />);
    expect(screen.getByText("FixMyCity · una submarca de GAIA")).toBeInTheDocument();
  });
});

describe("app shell", () => {
  test("the root layout registers the service worker so the offline queue works", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout).toMatch(/<RegisterServiceWorker\s*\/>/);
  });
});
