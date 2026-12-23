// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

let path = "/";
vi.mock("next/navigation", () => ({ usePathname: () => path }));
import { InstallBanner } from "@/components/InstallBanner";
import { CAPTURE_INSTALL_SCRIPT, SNOOZE_MS, isIosBrowser, isSnoozed } from "@/lib/install";

const ANDROID = "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const card = () => screen.queryByRole("region", { name: "Instalar FixMyCity" });
const useAgent = (ua: string) => vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ua);

function offer(outcome: "accepted" | "dismissed" = "accepted") {
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt: vi.fn(async () => undefined), userChoice: Promise.resolve({ outcome }) });
  act(() => { window.dispatchEvent(event); });
  return event;
}

let captured = false;
beforeEach(() => {
  path = "/"; localStorage.clear(); window.__fixInstall = null; useAgent(ANDROID);
  // El mismo guion que va en el HTML; se registra una sola vez, como en la página.
  if (!captured) { new Function(CAPTURE_INSTALL_SCRIPT)(); captured = true; }
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

test("en Android sale cuando el navegador permite instalar y «Instalar» abre su ventana", async () => {
  render(<InstallBanner />);
  expect(card()).toBeNull();
  const event = offer();
  expect(event.defaultPrevented).toBe(true);
  expect(card()).not.toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Instalar" }));
  await waitFor(() => expect(event.prompt).toHaveBeenCalledOnce());
  expect(card()).toBeNull();
  expect(isSnoozed()).toBe(false);
});

test("también sale si el navegador avisó antes de que cargara la página", () => {
  offer();
  render(<InstallBanner />);
  expect(card()).not.toBeNull();
});

test("cerrarla la oculta dos semanas", () => {
  render(<InstallBanner />);
  offer();
  fireEvent.click(screen.getByRole("button", { name: "Cerrar aviso de instalación" }));
  expect(card()).toBeNull();
  offer();
  expect(card()).toBeNull();
  expect(isSnoozed(Date.now() + SNOOZE_MS + 1000)).toBe(false);
});

test("si la persona cancela en la ventana del navegador, tampoco se insiste", async () => {
  render(<InstallBanner />);
  offer("dismissed");
  fireEvent.click(screen.getByRole("button", { name: "Instalar" }));
  await waitFor(() => expect(isSnoozed()).toBe(true));
});

test("no sale en el panel, en el ingreso ni con la app ya instalada", () => {
  offer();
  for (const p of ["/panel", "/panel/reclamo/1", "/entrar"]) { path = p; render(<InstallBanner />); expect(card()).toBeNull(); cleanup(); }
  path = "/";
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  render(<InstallBanner />);
  expect(card()).toBeNull();
});

test("en iPhone enseña los pasos, porque Safari no deja instalar con un botón", () => {
  useAgent(IPHONE);
  render(<InstallBanner />);
  const how = screen.getByRole("button", { name: "Ver cómo" });
  expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  fireEvent.click(how);
  expect(screen.getAllByRole("listitem")).toHaveLength(3);
});

test("reconoce iPhone y iPad, y descarta computadoras y navegadores internos", () => {
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
  expect(isIosBrowser({ userAgent: IPHONE, maxTouchPoints: 5 })).toBe(true);
  expect(isIosBrowser({ userAgent: mac, maxTouchPoints: 5 })).toBe(true);
  expect(isIosBrowser({ userAgent: mac, maxTouchPoints: 0 })).toBe(false);
  expect(isIosBrowser({ userAgent: ANDROID, maxTouchPoints: 5 })).toBe(false);
  expect(isIosBrowser({ userAgent: IPHONE.replace("Safari/604.1", "Safari/604.1 Instagram 400.0"), maxTouchPoints: 5 })).toBe(false);
});
