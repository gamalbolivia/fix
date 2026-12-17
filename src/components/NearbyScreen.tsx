"use client";
import { useEffect, useState } from "react";
import { browserGeolocate } from "@/components/useLocationPicker";
import { t } from "@/i18n";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { supportReport } from "@/lib/support";
import { NearbyList, type NearbyItem } from "./NearbyList";

type State = { kind: "loading" } | { kind: "ready"; items: NearbyItem[] } | { kind: "error" };

export function NearbyScreen({ labels }: { labels: Record<string, string> }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    const client = createSupabaseBrowserClient();
    setState({ kind: "loading" });
    (async () => {
      const here = await browserGeolocate();
      const { data, error } = await client.rpc("nearby_reports", { lat: here.lat, lng: here.lng, radius_m: 1000, category_key: null });
      if (error) throw error;
      if (!alive) return;
      setState({
        kind: "ready",
        items: (data ?? []).map((r: { id: string; tracking_code: string; status: NearbyItem["status"]; distance_m: number }) => ({
          id: r.id, trackingCode: r.tracking_code, categoryLabel: labels[r.id] ?? "", status: r.status, distanceMeters: r.distance_m,
        })),
      });
    })().catch(() => { if (alive) setState({ kind: "error" }); });
    return () => { alive = false; };
  }, [labels, attempt]);

  if (state.kind === "loading") return <p role="status">{t("loading")}</p>;
  if (state.kind === "error") {
    return (<div><p role="alert">{t("loadFailed")}</p><button type="button" className="min-h-12 rounded-lg border px-4" onClick={() => setAttempt((n) => n + 1)}>{t("retry")}</button></div>);
  }
  return <NearbyList reports={state.items} support={(id) => supportReport(id, createSupabaseBrowserClient())} />;
}
