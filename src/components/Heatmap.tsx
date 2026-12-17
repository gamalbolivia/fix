"use client";
import dynamic from "next/dynamic";
import { useMemo } from "react";
import { binHeat } from "@/domain/stats";
import type { LatLng } from "@/domain/duplicates";

const HeatLayer = dynamic(() => import("./HeatLayer"), { ssr: false });

export function Heatmap({ points }: { points: LatLng[] }) {
  const cells = useMemo(() => binHeat(points, 150), [points]);
  return <HeatLayer cells={cells} />;
}
