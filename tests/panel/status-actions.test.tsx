// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { StatusActions } from "@/components/StatusActions";

describe("StatusActions", () => {
  test("offers only the transitions the state machine allows", () => {
    render(<StatusActions reportId="r1" status="asignado" patch={vi.fn()} />);
    const names = screen.getAllByRole("button").map((b) => b.textContent);
    expect(names).toEqual(["En proceso", "No procede"]);
  });

  test("a closed report has no actions", () => {
    render(<StatusActions reportId="r1" status="resuelto" patch={vi.fn()} />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  test("applies the change, then shows the new state", async () => {
    const patch = vi.fn(async () => ({ status: 200 }));
    render(<StatusActions reportId="r1" status="recibido" patch={patch} />);
    fireEvent.click(screen.getByRole("button", { name: "Asignado" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Asignado"));
    expect(patch).toHaveBeenCalledWith("r1", { status: "asignado" });
    expect(screen.getByRole("button", { name: "En proceso" })).toBeInTheDocument();
  });

  test("a 409 from the server is explained and the state does not change", async () => {
    render(<StatusActions reportId="r1" status="recibido" patch={async () => ({ status: 409 })} />);
    fireEvent.click(screen.getByRole("button", { name: "Asignado" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/no es válido/i);
    expect(screen.getByRole("button", { name: "Asignado" })).toBeInTheDocument();
  });
});

describe("StatusActions: motivo y foto", () => {
  test("No procede pide un motivo antes de enviar y lo manda al servidor", async () => {
    const patch = vi.fn(async () => ({ status: 200 }));
    render(<StatusActions reportId="r1" status="recibido" patch={patch} />);
    fireEvent.click(screen.getByRole("button", { name: "No procede" }));
    fireEvent.click(screen.getByRole("button", { name: /confirmar cambio/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/escribe el motivo/i);
    expect(patch).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/motivo/i), { target: { value: "Es propiedad privada" } });
    fireEvent.click(screen.getByRole("button", { name: /confirmar cambio/i }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith("r1", { status: "rechazado", note: "Es propiedad privada" }));
  });

  test("al resolver se puede subir la foto de después", async () => {
    const patch = vi.fn(async () => ({ status: 200 }));
    const uploadPhoto = vi.fn(async () => "resolution/r1/x.jpg");
    render(<StatusActions reportId="r1" status="en_proceso" patch={patch} uploadPhoto={uploadPhoto} />);
    fireEvent.click(screen.getByRole("button", { name: "Resuelto" }));
    const file = new File(["x"], "after.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText(/foto de cómo quedó/i), { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: /confirmar cambio/i }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith("r1", { status: "resuelto", resolutionPhotoPath: "resolution/r1/x.jpg" }));
    expect(uploadPhoto).toHaveBeenCalledWith("r1", file);
  });

  test("cancelar vuelve a las opciones sin cambiar nada", () => {
    const patch = vi.fn();
    render(<StatusActions reportId="r1" status="recibido" patch={patch} />);
    fireEvent.click(screen.getByRole("button", { name: "No procede" }));
    fireEvent.click(screen.getByRole("button", { name: /cancelar/i }));
    expect(screen.getByRole("button", { name: "Asignado" })).toBeInTheDocument();
    expect(patch).not.toHaveBeenCalled();
  });
});
