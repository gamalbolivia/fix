"use client";
import { useState } from "react";
import { t } from "@/i18n";

type Props = {
  reportId: string;
  /** Respuesta ya dada: true (sí), false (no) o null (sin responder). */
  answered: boolean | null;
  confirm: (reportId: string, fixed: boolean) => Promise<void>;
};

/** "¿Se arregló?": si el vecino dice que no, el reclamo vuelve a "En proceso". */
export function ConfirmFix({ reportId, answered, confirm }: Props) {
  const [state, setState] = useState<"ask" | "busy" | "yes" | "no" | "error">(answered === true ? "yes" : answered === false ? "no" : "ask");

  async function answer(fixed: boolean) {
    setState("busy");
    try { await confirm(reportId, fixed); setState(fixed ? "yes" : "no"); } catch { setState("error"); }
  }

  if (state === "yes") return <p role="status" className="fix-card fix-pop">{t("fixConfirmedYes")}</p>;
  if (state === "no") return <p role="status" className="fix-card fix-pop">{t("fixConfirmedNo")}</p>;
  return (
    <section className="fix-sign space-y-3" aria-labelledby="confirm-fix-title">
      <h2 id="confirm-fix-title" className="text-xl font-black">{t("fixQuestion")}</h2>
      <p className="text-sm">{t("fixQuestionHint")}</p>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" disabled={state === "busy"} onClick={() => void answer(true)}
          className="min-h-12 rounded-xl border-2 border-black bg-black px-4 font-bold text-[#F5F5F0]">{t("fixYes")}</button>
        <button type="button" disabled={state === "busy"} onClick={() => void answer(false)}
          className="min-h-12 rounded-xl border-2 border-black bg-transparent px-4 font-bold text-black">{t("fixNo")}</button>
      </div>
      {state === "error" && <p role="alert" className="font-semibold">{t("sendFailed")}</p>}
    </section>
  );
}
