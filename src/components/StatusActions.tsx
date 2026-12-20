"use client";
import { useState } from "react";
import { nextStatuses, type ReportStatus } from "@/domain/status";
import { t } from "@/i18n";

export type StatusPatch = { status?: ReportStatus; areaId?: string; note?: string; resolutionPhotoPath?: string };

type Props = {
  reportId: string;
  status: ReportStatus;
  patch: (id: string, body: StatusPatch) => Promise<{ status: number }>;
  /** Sube la foto de "después" y devuelve su ruta. Sin esto no se ofrece la foto. */
  uploadPhoto?: (reportId: string, file: File) => Promise<string>;
  onChanged?: (to: ReportStatus) => void;
};

/** Cambios que piden algo más antes de aplicarse: el motivo al rechazar, y comentario o foto al resolver. */
const NEEDS_FORM: ReportStatus[] = ["rechazado", "resuelto"];

export function StatusActions({ reportId, status, patch, uploadPhoto, onChanged }: Props) {
  const [current, setCurrent] = useState(status);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<ReportStatus | null>(null);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);

  async function go(to: ReportStatus, extra: { note?: string; photo?: File | null } = {}) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const body: StatusPatch = { status: to };
      const trimmed = extra.note?.trim();
      if (trimmed) body.note = trimmed;
      if (extra.photo && uploadPhoto) body.resolutionPhotoPath = await uploadPhoto(reportId, extra.photo);
      const res = await patch(reportId, body);
      if (res.status === 200) {
        setCurrent(to);
        setPending(null);
        setNote("");
        setPhoto(null);
        onChanged?.(to);
      } else {
        setError(res.status === 409 ? t("invalidTransition") : t("sendFailed"));
      }
    } catch {
      setError(t("sendFailed"));
    } finally {
      setBusy(false);
    }
  }

  function choose(to: ReportStatus) {
    if (NEEDS_FORM.includes(to)) { setPending(to); setError(null); return; }
    void go(to);
  }

  const rejecting = pending === "rechazado";
  return (
    <div className="space-y-3">
      <p role="status">{t(`status_${current}` as const)}</p>
      {!pending && (
        <div className="flex flex-wrap gap-2">
          {nextStatuses(current).map((s) => (
            <button key={s} type="button" disabled={busy} onClick={() => choose(s)}
              className={s === "rechazado" ? "min-h-12 rounded-lg border border-dashed px-4" : "min-h-12 rounded-lg border px-4"}>
              {t(`status_${s}` as const)}
            </button>
          ))}
        </div>
      )}
      {pending && (
        <form noValidate className="fix-card fix-enter space-y-3" onSubmit={(e) => {
          e.preventDefault();
          if (rejecting && !note.trim()) { setError(t("reasonRequired")); return; }
          void go(pending, { note, photo });
        }}>
          <h3 className="font-bold">{t(`status_${pending}` as const)}</h3>
          <label htmlFor="status-note" className="block text-sm font-semibold">{rejecting ? t("reasonLabel") : t("resolveNoteLabel")}</label>
          <textarea id="status-note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)}
            className="block min-h-24 w-full rounded-lg border p-3" required={rejecting} />
          <p className="text-xs opacity-80">{t("noteVisibleHint")}</p>
          {!rejecting && uploadPhoto && (
            <div>
              <label htmlFor="status-photo" className="block text-sm font-semibold">{t("resolvePhotoLabel")}</label>
              <input id="status-photo" type="file" accept="image/*" capture="environment" className="block w-full text-sm"
                onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className="fix-btn">{busy ? t("sending") : t("confirmChange")}</button>
            <button type="button" disabled={busy} className="fix-btn-secondary" onClick={() => { setPending(null); setError(null); }}>{t("cancel")}</button>
          </div>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

type AreaProps = {
  reportId: string;
  areaId: string | null;
  areas: { id: string; label: string }[];
  patch: (id: string, body: StatusPatch) => Promise<{ status: number }>;
};

/** Asignar o cambiar el área municipal responsable desde el detalle del reclamo. */
export function AreaSelect({ reportId, areaId, areas, patch }: AreaProps) {
  const [value, setValue] = useState(areaId ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  async function change(next: string) {
    const before = value;
    setValue(next);
    if (!next) return;
    setState("saving");
    try {
      const res = await patch(reportId, { areaId: next });
      if (res.status !== 200) throw new Error(String(res.status));
      setState("saved");
    } catch {
      setValue(before);
      setState("error");
    }
  }
  return (
    <div className="space-y-1">
      <label htmlFor="area-select" className="block font-semibold">{t("assignArea")}</label>
      <select id="area-select" value={value} disabled={state === "saving"} onChange={(e) => void change(e.target.value)}
        className="block min-h-12 w-full rounded-lg border px-3">
        <option value="">{t("areaPick")}</option>
        {areas.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
      </select>
      {state === "saved" && <p role="status" className="text-sm">{t("areaSaved")}</p>}
      {state === "error" && <p role="alert" className="text-sm">{t("sendFailed")}</p>}
    </div>
  );
}
