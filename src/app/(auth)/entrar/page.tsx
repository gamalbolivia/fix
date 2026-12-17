"use client";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { signInWithEmail, signInWithGoogle } from "@/lib/auth/actions";
import { safeNext } from "@/lib/auth/routes";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { t } from "@/i18n";
import { EntrarForm } from "./EntrarForm";

function Entrar() {
  const next = safeNext(useSearchParams().get("next"));
  const callback = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  return (
    <EntrarForm
      onEmail={(email) => signInWithEmail(createSupabaseBrowserClient(), email, callback())}
      onGoogle={() => signInWithGoogle(createSupabaseBrowserClient(), callback())}
    />
  );
}

export default function EntrarPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6">
      <h1 className="text-3xl font-bold">{t("signInTitle")}</h1>
      <Suspense><Entrar /></Suspense>
    </main>
  );
}
