"use client";
import { useState } from "react";
import { nextStatuses, type ReportStatus } from "@/domain/status";
import { t } from "@/i18n";

type Props = {
  reportId: string;
  status: ReportStatus;
  patch: (id: string, body: { status?: ReportStatus; areaId?: string }) => Promise<{ status: number }>;
};

export function StatusActions({ reportId, status, patch }: Props) {
  const [current, setCurrent] = useState(status);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function go(to: ReportStatus) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await patch(reportId, { status: to });
      if (res.status === 200) setCurrent(to);
      else setError(res.status === 409 ? t("invalidTransition") : t("sendFailed"));
    } catch {
      setError(t("sendFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <p role="status">{t(`status_${current}` as const)}</p>
      <div className="flex flex-wrap gap-2">
        {nextStatuses(current).map((s) => (
          <button key={s} type="button" disabled={busy} onClick={() => void go(s)} className="min-h-12 rounded-lg border px-4">
            {t(`status_${s}` as const)}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
