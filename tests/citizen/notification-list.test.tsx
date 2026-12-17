// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { NotificationList } from "@/components/NotificationList";

const items = [
  { id: "n1", reportId: "r1", message: "Tu reclamo FIX-ABC123 cambió a: Asignado.", readAt: null },
  { id: "n2", reportId: "r1", message: "Tu reclamo FIX-ABC123 cambió a: Recibido.", readAt: "2026-12-01T00:00:00Z" },
];

describe("NotificationList", () => {
  test("only unread items offer 'marcar como leído'", () => {
    render(<NotificationList items={items} markRead={vi.fn()} />);
    expect(screen.getAllByRole("button", { name: /marcar como leído/i })).toHaveLength(1);
  });

  test("marking read calls the API and removes the button", async () => {
    const markRead = vi.fn(async () => {});
    render(<NotificationList items={items} markRead={markRead} />);
    fireEvent.click(screen.getByRole("button", { name: /marcar como leído/i }));
    await waitFor(() => expect(screen.queryByRole("button", { name: /marcar como leído/i })).toBeNull());
    expect(markRead).toHaveBeenCalledWith("n1");
  });

  test("a failure shows an alert and keeps the button", async () => {
    render(<NotificationList items={items} markRead={async () => { throw new Error("x"); }} />);
    fireEvent.click(screen.getByRole("button", { name: /marcar como leído/i }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /marcar como leído/i })).toBeInTheDocument();
  });

  test("an empty inbox says so", () => {
    render(<NotificationList items={[]} markRead={vi.fn()} />);
    expect(screen.getByText(/todavía no tienes avisos/i)).toBeInTheDocument();
  });
});
