"use client";
import { useRef, useState } from "react";
import { t } from "@/i18n";

type Props = { reportId: string; support: (reportId: string) => Promise<void>; onDone?: () => void };

export function SupportButton({ reportId, support, onDone }: Props) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const busy = useRef(false);

  async function onClick() {
    if (busy.current) return;
    busy.current = true;
    setState("busy");
    try {
      await support(reportId);
      setState("done");
      onDone?.();
    } catch {
      setState("error");
      busy.current = false;
    }
  }

  if (state === "done") return <p role="status">{t("supportThanks")}</p>;
  return (
    <div>
      <button type="button" onClick={onClick} disabled={state === "busy"} className="min-h-12 rounded-lg border px-4">
        {t("supportCta")}
      </button>
      {state === "error" && <p role="alert">{t("supportFailed")}</p>}
    </div>
  );
}
