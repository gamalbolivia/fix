// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocationPicker } from "../../src/components/useLocationPicker";
import { LocationPicker } from "../../src/components/LocationPicker";

afterEach(cleanup);
const denied = () => Promise.reject({ code: 1 });

describe("LocationPicker with a point chosen on the map", () => {
  test("an initial point skips the automatic GPS lookup", async () => {
    const geolocate = vi.fn(async () => ({ lat: 1, lng: 1, accuracy: 5 }));
    render(<LocationPicker value={{ lat: -17.39, lng: -66.15 }} onChange={() => {}} geolocate={geolocate} MapView={() => null} skipAutoLocate />);
    await new Promise((r) => setTimeout(r, 20));
    expect(geolocate).not.toHaveBeenCalled();
  });
});

describe("useLocationPicker", () => {
  test("granted GPS sets the value and accuracy", async () => {
    const { result } = renderHook(() => useLocationPicker({ geolocate: async () => ({ lat: -17.39, lng: -66.27, accuracy: 12 }) }));
    await act(async () => { await result.current.locate(); });
    expect(result.current.status).toBe("located");
    expect(result.current.value).toEqual({ lat: -17.39, lng: -66.27 });
    expect(result.current.accuracy).toBe(12);
  });

  test("denied permission lets the user place the pin manually", async () => {
    const { result } = renderHook(() => useLocationPicker({ geolocate: denied }));
    await act(async () => { await result.current.locate(); });
    expect(result.current.status).toBe("denied");
    expect(result.current.value).toBeNull();
    act(() => result.current.placeManually({ lat: -17.4, lng: -66.28 }));
    expect(result.current.status).toBe("manual");
    expect(result.current.value).toEqual({ lat: -17.4, lng: -66.28 });
  });
});

describe("LocationPicker", () => {
  const StubMap = ({ onPlace }: { value: unknown; onPlace: (p: { lat: number; lng: number }) => void }) => (
    <button onClick={() => onPlace({ lat: -17.4, lng: -66.28 })}>Colocar marcador</button>
  );

  test("when GPS is denied it explains and a manual pin still reports a location", async () => {
    const onChange = vi.fn();
    render(<LocationPicker value={null} onChange={onChange} geolocate={denied} MapView={StubMap} />);
    expect(await screen.findByRole("status")).toHaveTextContent(/ubicación/i);
    await userEvent.click(screen.getByText("Colocar marcador"));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith({ lat: -17.4, lng: -66.28 }, "user"));
  });

  test("the search box lists results and choosing one reports its location", async () => {
    const onChange = vi.fn();
    const geocodeFn = async () => [{ label: "Av. América", lat: -17.39, lng: -66.15 }];
    render(<LocationPicker value={null} onChange={onChange} geolocate={denied} MapView={StubMap} geocodeFn={geocodeFn} />);
    await userEvent.type(screen.getByRole("searchbox"), "america");
    await userEvent.click(await screen.findByText("Av. América"));
    expect(onChange).toHaveBeenCalledWith({ lat: -17.39, lng: -66.15 }, "user");
  });
});
