"use client";
import { useCallback, useState } from "react";
import type { LatLng } from "@/domain/duplicates";

export type Fix = LatLng & { accuracy?: number };
export type PickerStatus = "idle" | "locating" | "located" | "denied" | "manual" | "unavailable";

export function browserGeolocate(): Promise<Fix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return reject({ code: 2 });
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) => reject(e),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 },
    );
  });
}

export function useLocationPicker(opts: { geolocate?: () => Promise<Fix> } = {}) {
  const geolocate = opts.geolocate ?? browserGeolocate;
  const [value, setValue] = useState<LatLng | null>(null);
  const [status, setStatus] = useState<PickerStatus>("idle");
  const [accuracy, setAccuracy] = useState<number | null>(null);

  const locate = useCallback(async (): Promise<LatLng | null> => {
    setStatus("locating");
    try {
      const f = await geolocate();
      const point = { lat: f.lat, lng: f.lng };
      setValue(point);
      setAccuracy(f.accuracy ?? null);
      setStatus("located");
      return point;
    } catch (e) {
      setStatus((e as { code?: number })?.code === 1 ? "denied" : "unavailable");
      return null;
    }
  }, [geolocate]);

  const placeManually = useCallback((p: LatLng) => {
    setValue(p);
    setAccuracy(null);
    setStatus("manual");
  }, []);

  return { value, status, accuracy, locate, placeManually };
}
