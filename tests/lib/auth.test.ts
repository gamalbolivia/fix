import { describe, expect, test, vi } from "vitest";
import { SESSION_COOKIE_OPTIONS, routeDecision, safeNext } from "../../src/lib/auth/routes";
import { signInWithEmail, signInWithGoogle, AuthInputError } from "../../src/lib/auth/actions";

describe("session cookie", () => {
  test("session survives a browser restart: the cookie is persistent for at least 30 days", () => {
    expect(SESSION_COOKIE_OPTIONS.maxAge).toBeGreaterThanOrEqual(30 * 24 * 3600);
    expect(SESSION_COOKIE_OPTIONS.sameSite).toBe("lax");
    expect(SESSION_COOKIE_OPTIONS.path).toBe("/");
  });
});

describe("routeDecision", () => {
  test("citizen routes open an anonymous session when signed out: reporting needs no registration", () => {
    for (const p of ["/", "/reportar", "/mis-reclamos", "/reclamo/abc", "/cerca", "/notificaciones"]) {
      expect(routeDecision(p, false)).toEqual({ action: "anonymous" });
    }
  });
  test("the staff panel still requires a real sign in, keeping the destination", () => {
    for (const p of ["/panel", "/panel/reclamo/1"]) {
      expect(routeDecision(p, false)).toEqual({ action: "redirect", to: `/entrar?next=${encodeURIComponent(p)}` });
    }
  });
  test("an anonymous session cannot enter the staff panel", () => {
    expect(routeDecision("/panel", true, true)).toEqual({ action: "redirect", to: `/entrar?next=${encodeURIComponent("/panel")}` });
    expect(routeDecision("/reportar", true, true)).toEqual({ action: "next" });
  });
  test("public routes never redirect", () => {
    for (const p of ["/entrar", "/privacidad", "/manifest.webmanifest", "/icon.svg", "/sw.js", "/auth/callback"]) {
      expect(routeDecision(p, false)).toEqual({ action: "next" });
    }
  });
  test("signed in users pass, and /entrar sends them to /reportar", () => {
    expect(routeDecision("/mis-reclamos", true)).toEqual({ action: "next" });
    expect(routeDecision("/entrar", true)).toEqual({ action: "redirect", to: "/reportar" });
    expect(routeDecision("/entrar", true, true)).toEqual({ action: "next" });
  });
});

describe("sign in", () => {
  const client = () => ({
    auth: {
      signInWithOtp: vi.fn().mockResolvedValue({ error: null }),
      signInWithOAuth: vi.fn().mockResolvedValue({ error: null }),
    },
  });
  test("signInWithEmail sends a magic link with a redirect back to the callback", async () => {
    const c = client();
    await signInWithEmail(c as never, " Ana@Correo.com ", "https://fix.bo/auth/callback");
    expect(c.auth.signInWithOtp).toHaveBeenCalledWith({ email: "ana@correo.com", options: { emailRedirectTo: "https://fix.bo/auth/callback" } });
  });
  test("signInWithEmail rejects an invalid email without calling the network", async () => {
    const c = client();
    await expect(signInWithEmail(c as never, "no-es-correo", "x")).rejects.toBeInstanceOf(AuthInputError);
    expect(c.auth.signInWithOtp).not.toHaveBeenCalled();
  });
  test("signInWithGoogle starts the OAuth flow with the callback", async () => {
    const c = client();
    await signInWithGoogle(c as never, "https://fix.bo/auth/callback");
    expect(c.auth.signInWithOAuth).toHaveBeenCalledWith({ provider: "google", options: { redirectTo: "https://fix.bo/auth/callback" } });
  });
  test("a provider error is thrown to the caller", async () => {
    const c = client();
    c.auth.signInWithOtp.mockResolvedValue({ error: new Error("rate limited") });
    await expect(signInWithEmail(c as never, "a@b.co", "x")).rejects.toThrow("rate limited");
  });
});

describe("safeNext", () => {
  test("only same-site paths are allowed after sign in", () => {
    expect(safeNext("/mis-reclamos")).toBe("/mis-reclamos");
    expect(safeNext("//evil.com")).toBe("/reportar");
    expect(safeNext("https://evil.com")).toBe("/reportar");
    expect(safeNext("/\\evil.com")).toBe("/reportar");
    expect(safeNext(null)).toBe("/reportar");
  });
});
