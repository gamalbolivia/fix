"use client";
import { useState, type FormEvent } from "react";
import { AuthInputError } from "@/lib/auth/actions";
import { t } from "@/i18n";

type Props = { onEmail: (email: string) => Promise<void>; onGoogle: () => Promise<void> };

export function EntrarForm({ onEmail, onGoogle }: Props) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "invalid" | "failed">("idle");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setState("invalid");
    setState("sending");
    try { await onEmail(email); setState("sent"); }
    catch (err) { setState(err instanceof AuthInputError ? "invalid" : "failed"); }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <label htmlFor="email" className="text-base font-semibold">{t("emailLabel")}</label>
      <input id="email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="min-h-12 rounded-xl border px-4 text-lg" />
      <button type="submit" disabled={state === "sending"} className="min-h-12 rounded-xl px-6 text-lg font-semibold" style={{ background: "var(--fix-primary)", color: "var(--fix-on-primary)" }}>{t("sendLink")}</button>
      <button type="button" onClick={() => void onGoogle()} className="min-h-12 rounded-xl border px-6 text-lg font-semibold">{t("signInGoogle")}</button>
      {state === "invalid" && <p role="alert">{t("invalidEmail")}</p>}
      {state === "failed" && <p role="alert">{t("signInFailed")}</p>}
      {state === "sent" && <p role="status">{t("linkSent")}</p>}
    </form>
  );
}
