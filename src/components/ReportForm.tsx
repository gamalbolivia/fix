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
import { ShareCode } from "./ShareCode";
import { Timeline } from "./Timeline";

export type NearbyReport = {
  id: string; status: ReportStatus; lat: number; lng: number; createdAt: string;
  trackingCode?: string; categoryKey?: string; categoryLabel?: string; distanceMeters?: number; supports?: number;
};

/** Ícono por categoría (las categorías nuevas usan el genérico). */
export const CATEGORY_ICON: Record<string, string> = {
  bache: "🕳️", basura: "🗑️", alumbrado: "💡", fuga_agua: "💧", alcantarillado: "🚧", otro: "📍",
};
export type SentReport = { id: string; trackingCode: string; status: ReportStatus };

export type ReportFormDeps = {
  suggest(photo: Blob): Promise<Suggestion>;
  /** Reclamos abiertos muy cerca. Se buscan todas las categorías: los de la misma categoría van primero. */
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

function StepTitle({ id, n, done, active, children }: { id: string; n: number; done: boolean; active: boolean; children: React.ReactNode }) {
  // El número se mantiene siempre visible; un paso listo se rellena y lleva una marca ✓ pequeña,
  // y el siguiente paso pendiente se resalta como el paso actual.
  return (
    <h2 id={id} className="flex items-center gap-3 text-lg font-bold" aria-current={active ? "step" : undefined}>
      <span aria-hidden="true" className={`fix-step-num ${done ? "fix-step-done" : ""} ${active ? "fix-step-active" : ""}`}>{n}</span>
      {children}
    </h2>
  );
}

/** Pequeña vibración al enviar (si el teléfono lo permite y no pidió reducir movimiento). */
function celebrate() {
  if (typeof window === "undefined" || typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  try { navigator.vibrate(40); } catch { /* sin vibración */ }
}

export function ReportForm({ categories, deps, initialLocation = null }: { categories: CategoryOption[]; deps: ReportFormDeps; initialLocation?: LatLng | null }) {
  const [photos, setPhotos] = useState<Blob[]>([]);
  const [audio, setAudio] = useState<Blob | null>(null);
  const [location, setLocation] = useState<LatLng | null>(initialLocation);
  // La ubicación que llega sola por GPS no cuenta como paso listo hasta que la persona la confirma.
  const [placeConfirmed, setPlaceConfirmed] = useState(initialLocation !== null);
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
  const [supported, setSupported] = useState(false);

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

  const placeDone = location !== null && placeConfirmed;
  const ready = photos.length > 0 && placeDone && categoryKey !== "";
  const done = [photos.length > 0, placeDone, categoryKey !== ""];
  const doneCount = done.filter(Boolean).length;
  // Paso actual: el primero que falta (aunque un paso posterior ya esté listo, p. ej. la ubicación automática).
  const activeIndex = done.indexOf(false);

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
      celebrate();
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
        <p role="status" className="text-lg font-bold">{t("reportSent")}</p>
        <div className="fix-stamp-wrap">
          <p className="text-sm">{t("trackingCodeLabel")}</p>
          <p className="fix-plate fix-stamp">{phase.report.trackingCode}</p>
        </div>
        <ShareCode code={phase.report.trackingCode} />
        <Timeline events={[{ status: phase.report.status, at: new Date().toISOString() }]} />
        {deps.saveContact && <ContactForm reportId={phase.report.id} save={deps.saveContact} />}
        <a href="/mis-reclamos" className="fix-btn-secondary">{t("myReportsLink")}</a>
      </section>
    );
  }
  if (phase.name === "queued") {
    return (
      <section className="fix-card fix-enter space-y-3">
        <p role="status">{t("reportPending")}</p>
        <a href="/mis-reclamos" className="fix-btn-secondary">{t("myReportsLink")}</a>
      </section>
    );
  }
  if (phase.name === "duplicates") {
    if (supported) {
      return (
        <section className="fix-card fix-pop space-y-3" aria-live="polite">
          <p role="status" className="text-lg font-bold">{t("supportThanks")}</p>
          <p className="text-sm">{t("supportFollow")}</p>
          <a href="/notificaciones" className="fix-btn">{t("notificationsTitle")}</a>
          <a href="/cerca" className="fix-btn-secondary">{t("nearby")}</a>
        </section>
      );
    }
    return (
      <section className="fix-enter space-y-3">
        <h2 role="status" className="text-xl font-bold">{t("nearbyFound")}</h2>
        <p className="text-sm">{t("nearbyFoundHint")}</p>
        <ul className="space-y-3">
          {phase.nearby.map((n) => (
            <li key={n.id} className="fix-card space-y-2">
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                <span aria-hidden="true" className="text-2xl">{CATEGORY_ICON[n.categoryKey ?? ""] ?? "📍"}</span>
                {n.categoryLabel ?? categories.find((c) => c.key === categoryKey)?.label}
                <span className="font-normal">· {t(`status_${n.status}` as const)}</span>
              </p>
              <p className="text-sm opacity-80">
                {[n.trackingCode, n.distanceMeters !== undefined ? t("metersAway").replace("{n}", String(Math.round(n.distanceMeters))) : null,
                  t("supportsCount").replace("{n}", String(n.supports ?? 0))].filter(Boolean).join(" · ")}
              </p>
              <SupportButton reportId={n.id} support={deps.support} onDone={() => setSupported(true)} />
            </li>
          ))}
        </ul>
        <button type="button" className="fix-btn-secondary w-full" onClick={() => void onSubmit(true)}>{t("nearbyAnyway")}</button>
      </section>
    );
  }

  const sending = phase.name === "sending";
  return (
    <form onSubmit={(e) => { e.preventDefault(); void onSubmit(); }} className="space-y-6">
      <div className="space-y-1">
        <div className="flex gap-1" role="progressbar" aria-label={t("formProgress")} aria-valuemin={0} aria-valuemax={3} aria-valuenow={doneCount}>
          {/* La barra se llena de izquierda a derecha según cuántos pasos están listos, no según cuál. */}
          {done.map((_, i) => <span key={i} className={`fix-progress-seg ${i < doneCount ? "fix-progress-on" : ""}`} />)}
        </div>
        <p className="text-xs opacity-80">{t("formProgressText").replace("{n}", String(doneCount))}</p>
      </div>

      <section aria-labelledby="step-photo" className="space-y-3">
        <StepTitle id="step-photo" n={1} done={done[0]} active={activeIndex === 0}>{t("stepPhoto")}</StepTitle>
        <PhotoCapture onChange={setPhotos} scanning={suggesting} />
        {suggesting && <p role="status" className="fix-gaia-status">{t("suggestLoading")}</p>}
      </section>

      <section aria-labelledby="step-place" className="space-y-3">
        <StepTitle id="step-place" n={2} done={done[1]} active={activeIndex === 1}>{t("stepPlace")}</StepTitle>
        <LocationPicker value={location} skipAutoLocate={initialLocation !== null}
          onChange={(p, source = "user") => { setLocation(p); setPlaceConfirmed(source === "user"); }} />
        {location !== null && !placeConfirmed && (
          <button type="button" className="fix-btn w-full" onClick={() => setPlaceConfirmed(true)}>{t("confirmPlace")}</button>
        )}
      </section>

      <section aria-labelledby="step-what" className="space-y-4">
        <StepTitle id="step-what" n={3} done={done[2]} active={activeIndex === 2}>{t("stepWhat")}</StepTitle>
        <fieldset>
          <legend className="mb-2 font-semibold">{t("categoryLabel")}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {categories.map((c) => {
              const checked = categoryKey === c.key;
              return (
                <label key={c.key} className={`fix-tile ${checked ? "fix-tile-on" : ""}`}>
                  <input type="radio" name="category" value={c.key} checked={checked} className="sr-only"
                    onChange={() => { touchedCategory.current = true; setSuggested(false); setCategoryKey(c.key); }} />
                  <span aria-hidden="true" className="text-2xl">{CATEGORY_ICON[c.key] ?? "📍"}</span>
                  <span>{c.label}</span>
                  {checked && suggested && <span className="fix-gaia-tag">GAIA</span>}
                </label>
              );
            })}
          </div>
          {suggested && <p className="mt-2 text-sm">{t("categorySuggested")}</p>}
        </fieldset>
        <div>
          <label htmlFor="description">{t("descriptionLabel")}</label>
          <textarea id="description" maxLength={500} value={description} className="block min-h-24 w-full rounded-lg border p-3"
            onChange={(e) => { touchedDescription.current = true; setDescription(e.target.value); }} />
        </div>
        <AudioNote onChange={setAudio} />
      </section>

      {phase.name === "editing" && phase.error && <p role="alert">{phase.error}</p>}
      <button type="submit" disabled={!ready || sending} className={`fix-btn w-full ${sending ? "fix-sending" : ""}`}>
        {sending ? t("sending") : t("sendReport")}
      </button>
      <p className="rounded-lg border p-3 text-sm">{t("emergencyNote")}</p>
    </form>
  );
}
