// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import PrivacidadPage from "@/app/privacidad/page";

describe("privacy page", () => {
  test("is written for FIX and says what is collected, who sees it, and how GAIA uses photos", () => {
    render(<PrivacidadPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/privacidad/i);
    const text = document.body.textContent ?? "";
    expect(text).toMatch(/correo/i);
    expect(text).toMatch(/ubicación/i);
    expect(text).toMatch(/fotos/i);
    expect(text).toMatch(/GAIA/);
    expect(text).toMatch(/no vendemos/i);
  });
});
