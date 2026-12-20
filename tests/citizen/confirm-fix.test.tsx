// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { ConfirmFix } from "@/components/ConfirmFix";

describe("¿Se arregló?", () => {
  test("pregunta y guarda la respuesta del vecino", async () => {
    const confirm = vi.fn(async () => {});
    render(<ConfirmFix reportId="r1" answered={null} confirm={confirm} />);
    fireEvent.click(screen.getByRole("button", { name: /no, sigue igual/i }));
    await waitFor(() => expect(confirm).toHaveBeenCalledWith("r1", false));
    expect(await screen.findByRole("status")).toHaveTextContent(/reabrimos/i);
  });
  test("si ya respondió no vuelve a preguntar", () => {
    render(<ConfirmFix reportId="r1" answered={true} confirm={vi.fn()} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(/gracias por confirmar/i);
  });
  test("un error se avisa y se puede reintentar", async () => {
    render(<ConfirmFix reportId="r1" answered={null} confirm={async () => { throw new Error("x"); }} />);
    fireEvent.click(screen.getByRole("button", { name: /sí, se arregló/i }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sí, se arregló/i })).toBeEnabled();
  });
});
