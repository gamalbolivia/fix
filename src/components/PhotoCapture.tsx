"use client";
import { useEffect, useId, useRef, useState } from "react";
import { t } from "@/i18n";
import { PhotoError, compressImage } from "@/lib/photo";

type Props = {
  max?: number;
  onChange: (photos: Blob[]) => void;
  compress?: (file: File) => Promise<Blob>;
  preview?: (blob: Blob) => string;
  /** GAIA está mirando la primera foto: se muestra un barrido sobre ella. */
  scanning?: boolean;
};
type Item = { blob: Blob; url: string };

export function PhotoCapture({ max = 4, onChange, compress = (f) => compressImage(f), preview = (b) => URL.createObjectURL(b), scanning = false }: Props) {
  const id = useId();
  const [items, setItems] = useState<Item[]>([]);
  const [note, setNote] = useState<{ kind: "status" | "alert"; text: string } | null>(null);
  const itemsRef = useRef<Item[]>([]);
  itemsRef.current = items;

  useEffect(() => () => {
    itemsRef.current.forEach((i) => { if (i.url.startsWith("blob:") && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(i.url); });
  }, []);

  async function onPick(files: FileList | null) {
    if (!files?.length) return;
    const next = [...items];
    let message: typeof note = null;
    for (const file of Array.from(files)) {
      if (next.length >= max) { message = { kind: "status", text: t("photoLimit").replace("{max}", String(max)) }; break; }
      try {
        const blob = await compress(file);
        next.push({ blob, url: preview(blob) });
      } catch (e) {
        const code = e instanceof PhotoError ? e.code : "unsupported";
        message = { kind: "alert", text: code === "too_large" ? t("photoTooLarge") : t("photoUnsupported") };
      }
    }
    setItems(next);
    setNote(message);
    onChange(next.map((i) => i.blob));
  }

  function remove(index: number) {
    const next = items.filter((_, i) => i !== index);
    setItems(next);
    setNote(null);
    onChange(next.map((i) => i.blob));
  }

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor={id} className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed px-4 text-lg font-semibold">
        {t("photoAdd")}
      </label>
      <input id={id} type="file" accept="image/*" capture="environment" multiple className="sr-only" onChange={(e) => { void onPick(e.target.files); e.target.value = ""; }} />
      <ul className="grid grid-cols-2 gap-2">
        {items.map((item, i) => (
          <li key={item.url} className="fix-enter relative overflow-hidden rounded-xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.url} alt={`Evidencia ${i + 1}`} className="h-40 w-full rounded-xl object-cover" />
            {scanning && i === 0 && <span aria-hidden="true" className="fix-scan" />}
            <button type="button" aria-label={`${t("photoRemove")} imagen ${i + 1}`} onClick={() => remove(i)} className="absolute right-2 top-2 min-h-12 min-w-12 rounded-full bg-black/70 text-white">✕</button>
          </li>
        ))}
      </ul>
      {note && <p role={note.kind}>{note.text}</p>}
    </div>
  );
}
