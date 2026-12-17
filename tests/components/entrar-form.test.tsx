// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntrarForm } from "../../src/app/(auth)/entrar/EntrarForm";

afterEach(cleanup);

test("an invalid email shows an alert and does not call sign in", async () => {
  const onEmail = vi.fn();
  render(<EntrarForm onEmail={onEmail} onGoogle={vi.fn()} />);
  await userEvent.type(screen.getByLabelText(/correo/i), "nada");
  await userEvent.click(screen.getByRole("button", { name: /enviar enlace/i }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(onEmail).not.toHaveBeenCalled();
});

test("a valid email calls sign in and confirms the link was sent", async () => {
  const onEmail = vi.fn().mockResolvedValue(undefined);
  render(<EntrarForm onEmail={onEmail} onGoogle={vi.fn()} />);
  await userEvent.type(screen.getByLabelText(/correo/i), "ana@correo.com");
  await userEvent.click(screen.getByRole("button", { name: /enviar enlace/i }));
  expect(onEmail).toHaveBeenCalledWith("ana@correo.com");
  expect(await screen.findByRole("status")).toHaveTextContent(/revisa tu correo/i);
});
