// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PhotoCapture } from "../../src/components/PhotoCapture";
import { PhotoError } from "../../src/lib/photo";

afterEach(cleanup);
const f = (n: string) => new File(["x"], n, { type: "image/jpeg" });
const compress = vi.fn(async (file: File) => new Blob([file.name], { type: "image/jpeg" }));

test("at most 4 photos are kept and the limit is explained", async () => {
  const onChange = vi.fn();
  render(<PhotoCapture max={4} onChange={onChange} compress={compress} preview={() => "blob:x"} />);
  await userEvent.upload(screen.getByLabelText(/foto/i), ["1", "2", "3", "4", "5"].map(f));
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(expect.arrayContaining([expect.any(Blob)])));
  expect(onChange.mock.lastCall![0]).toHaveLength(4);
  expect(screen.getByRole("status")).toHaveTextContent(/hasta 4/i);
});

test("an unsupported photo shows an alert and is not added", async () => {
  const onChange = vi.fn();
  const failing = vi.fn(async () => { throw new PhotoError("unsupported"); });
  render(<PhotoCapture max={4} onChange={onChange} compress={failing} preview={() => "blob:x"} />);
  await userEvent.upload(screen.getByLabelText(/foto/i), f("a"));
  expect(await screen.findByRole("alert")).toHaveTextContent(/formato/i);
  expect(onChange).not.toHaveBeenCalledWith(expect.arrayContaining([expect.any(Blob)]));
});
