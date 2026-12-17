// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { SupportButton } from "@/components/SupportButton";
import { supportReport } from "@/lib/support";

describe("supportReport", () => {
  test("inserts the citizen's support for the report", async () => {
    const insert = vi.fn(async () => ({ error: null }));
    const client = { auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) }, from: vi.fn(() => ({ insert })) };
    await supportReport("r1", client as never);
    expect(client.from).toHaveBeenCalledWith("report_supports");
    expect(insert).toHaveBeenCalledWith({ report_id: "r1", user_id: "u1" });
  });

  test("supporting twice is not an error (already supported)", async () => {
    const insert = vi.fn(async () => ({ error: { code: "23505" } }));
    const client = { auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) }, from: () => ({ insert }) };
    await expect(supportReport("r1", client as never)).resolves.toBeUndefined();
  });

  test("other database errors are raised", async () => {
    const client = { auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) }, from: () => ({ insert: async () => ({ error: { code: "XX000", message: "boom" } }) }) };
    await expect(supportReport("r1", client as never)).rejects.toBeTruthy();
  });
});

describe("SupportButton", () => {
  test("shows thanks after supporting and ignores a second tap", async () => {
    const support = vi.fn(async () => {});
    render(<SupportButton reportId="r1" support={support} />);
    const btn = screen.getByRole("button", { name: /me afecta también/i });
    fireEvent.click(btn);
    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(/gracias/i));
    expect(support).toHaveBeenCalledTimes(1);
  });

  test("a failure is visible and the button can be tried again", async () => {
    const support = vi.fn(async () => { throw new Error("net"); });
    render(<SupportButton reportId="r1" support={support} />);
    fireEvent.click(screen.getByRole("button", { name: /me afecta también/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: /me afecta también/i })).toBeEnabled();
  });
});
