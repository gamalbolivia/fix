"use client";
import { useEffect, useRef, useState } from "react";
import { ContactError, parseContact, type Contact } from "@/domain/contact";
import type { LatLng } from "@/domain/duplicates";
import type { ReportStatus } from "@/domain/status";
import type { CategoryOption, Suggestion } from "@/gaia/classifier";
import { t } from "@/i18n";
import { PermanentSubmitError, TransientSubmitError, type ReportDraft } from "@/lib/submit";
import { AudioNote } from "./AudioNote";
import { LocationPicker } from "./LocationPicker";
import { PhotoCapture } from "./PhotoCapture";
import { SupportButton } from "./SupportButton";
import { Timeline } from "./Timeline";

export type NearbyReport = { id: string; status: ReportStatus; lat: number; lng: number; createdAt: string };
export type SentReport = { id: string; trackingCode: string; status: ReportStatus };

export type ReportFormDeps = {
  suggest(photo: Blob): Promise<Suggestion>;
  nearby(point: LatLng, categoryKey: string): Promise<NearbyReport[]>;
  send(draft: ReportDraft): Promise<SentReport & Record<string, unknown>>;
  enqueue(draft: ReportDraft): Promise<void>;
  support(reportId: string): Promise<void>;
  /** Contacto opcional para seguimiento (se guarda privado, ligado al reclamo). */
  saveContact?(reportId: string, contact: Contact): Promise<void>;
};

type Phase =
  | { name: "editing"; error?: string }
  | { name: "sending" }
  | { name: "duplicates"; nearby: NearbyReport[] }
  | { name: "sent"; report: SentReport }
  | { name: "queued" };

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(36).slice(2)}`);

function ContactForm({ reportId, save }: { reportId: string; save: (id: string, c: Contact) => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "invalid" | "failed">("idle");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    let contact: Contact;
    try { contact = parseContact({ email, phone }); } catch (err) { if (err instanceof ContactError) return setState("invalid"); throw err; }
    setState("saving");
    try { await save(reportId, contact); setState("saved"); } catch { setState("failed"); }
  }
  if (state === "saved") return <p role="status">{t("contactSaved")}</p>;
  return (
    <form onSubmit={submit} className="fix-card space-y-3" noValidate>
      <h2 className="text-lg font-bold">{t("contactTitle")}</h2>
      <p className="text-sm">{t("contactHint")}</p>
      <label htmlFor="contact-phone" className="block text-sm font-semibold">{t("contactPhone")}</label>
      <input id="contact-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="min-h-12 w-full rounded-xl border-2 px-4 text-lg" />
      <label htmlFor="contact-email" className="block text-sm font-semibold">{t("contactEmail")}</label>
      <input id="contact-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="min-h-12 w-full rounded-xl border-2 px-4 text-lg" />
      {state === "invalid" && <p role="alert">{t("contactInvalid")}</p>}
      {state === "failed" && <p role="alert">{t("contactFailed")}</p>}
      <button type="submit" disabled={state === "saving"} className="fix-btn w-full">{t("contactSave")}</button>
    </form>
  );
}

export function ReportForm({ categories, deps, initialLocation = null }: { categories: CategoryOption[]; deps: ReportFormDeps; initialLocation?: LatLng | null }) {
  const [photos, setPhotos] = useState<Blob[]>([]);
  const [audio, setAudio] = useState<Blob | null>(null);
  const [location, setLocation] = useState<LatLng | null>(initialLocation);
  const [categoryKey, setCategoryKey] = useState("");
  const [description, setDescription] = useState("");
  const [suggested, setSuggested] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [phase, setPhase] = useState<Phase>({ name: "editing" });
  const idempotencyKey = useRef(newKey());
  const inFlight = useRef(false);
  const touchedCategory = useRef(false);
  const touchedDescription = useRef(false);
  const suggestedFor = useRef<Blob | null>(null);

  // GAIA mira la primera foto; si falla o duda, el ciudadano elige a mano.
  useEffect(() => {
    const first = photos[0];
    if (!first || suggestedFor.current === first) return;
    suggestedFor.current = first;
    let cancelled = false;
    setSuggesting(true);
    deps.suggest(first)
      .catch((): Suggestion => ({ categoryKey: null }))
      .then((s) => {
        if (cancelled) return;
        if (s.categoryKey && !touchedCategory.current) { setCategoryKey(s.categoryKey); setSuggested(true); }
        if (s.categoryKey && !touchedDescription.current) setDescription(s.description);
      })
      .finally(() => { if (!cancelled) setSuggesting(false); });
    return () => { cancelled = true; };
  }, [photos, deps]);

  const ready = photos.length > 0 && location !== null && categoryKey !== "";

  function draft(): ReportDraft {
    return {
      idempotencyKey: idempotencyKey.current, categoryKey, lat: location!.lat, lng: location!.lng,
      description: description.trim() || undefined, photos, audio: audio ?? undefined,
    };
  }

  async function dispatch() {
    const d = draft();
    setPhase({ name: "sending" });
    try {
      const report = await deps.send(d);
      setPhase({ name: "sent", report });
    } catch (e) {
      if (e instanceof PermanentSubmitError) {
        setPhase({ name: "editing", error: e.code === "outside_coverage" ? t("outsideCoverage") : t("sendFailed") });
      } else {
        // Sin señal o servidor caído: se guarda en el teléfono con la misma clave y sale solo después.
        try { await deps.enqueue(d); setPhase({ name: "queued" }); }
        catch { setPhase({ name: "editing", error: t("sendFailed") }); }
        if (!(e instanceof TransientSubmitError)) console.warn("fix: unexpected send error", e);
      }
    } finally {
      inFlight.current = false;
    }
  }

  async function onSubmit(skipNearby = false) {
    if (!ready || inFlight.current) return;
    inFlight.current = true;
    if (!skipNearby) {
      setPhase({ name: "sending" });
      const near = await deps.nearby(location!, categoryKey).catch(() => [] as NearbyReport[]);
      if (near.length) { inFlight.current = false; setPhase({ name: "duplicates", nearby: near }); return; }
    }
    await dispatch();
  }

  if (phase.name === "sent") {
    return (
      <section aria-live="polite" className="space-y-4">
        <p role="status">{t("reportSent")}</p>
        <p className="text-sm">{t("trackingCodeLabel")}</p>
        <p className="text-2xl font-bold">{phase.report.trackingCode}</p>
        <Timeline events={[{ status: phase.report.status, at: new Date().toISOString() }]} />
        {deps.saveContact && <ContactForm reportId={phase.report.id} save={deps.saveContact} />}
        <a href="/mis-reclamos" className="fix-btn-secondary">{t("myReportsLink")}</a>
      </section>
    );
  }
  if (phase.name === "queued") return <p role="status">{t("reportPending")}</p>;
  if (phase.name === "duplicates") {
    return (
      <section className="space-y-3">
        <p role="status">{t("nearbyFound")}</p>
        {phase.nearby.map((n) => <SupportButton key={n.id} reportId={n.id} support={deps.support} />)}
        <button type="button" className="min-h-12 rounded-lg border px-4" onClick={() => void onSubmit(true)}>{t("nearbyAnyway")}</button>
      </section>
    );
  }

  const sending = phase.name === "sending";
  return (
    <form onSubmit={(e) => { e.preventDefault(); void onSubmit(); }} className="space-y-5">
      <p className="rounded-lg border p-3 text-sm">{t("emergencyNote")}</p>
      <PhotoCapture onChange={setPhotos} />
      {suggesting && <p role="status">{t("suggestLoading")}</p>}
      <div>
        <label htmlFor="category">{t("categoryLabel")}</label>
        <select id="category" value={categoryKey} className="block min-h-12 w-full rounded-lg border px-3"
          onChange={(e) => { touchedCategory.current = true; setSuggested(false); setCategoryKey(e.target.value); }}>
          <option value="">{t("categoryPick")}</option>
          {categories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
        {suggested && <p className="text-sm">{t("categorySuggested")}</p>}
      </div>
      <div>
        <label htmlFor="description">{t("descriptionLabel")}</label>
        <textarea id="description" maxLength={500} value={description} className="block min-h-24 w-full rounded-lg border p-3"
          onChange={(e) => { touchedDescription.current = true; setDescription(e.target.value); }} />
      </div>
      <AudioNote onChange={setAudio} />
      <LocationPicker value={location} onChange={setLocation} skipAutoLocate={initialLocation !== null} />
      {phase.name === "editing" && phase.error && <p role="alert">{phase.error}</p>}
      <button type="submit" disabled={!ready || sending} className="fix-btn w-full">
        {sending ? t("sending") : t("sendReport")}
      </button>
    </form>
  );
}
