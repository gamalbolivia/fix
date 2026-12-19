"use client";
import dynamic from "next/dynamic";
import type { LatLng } from "@/domain/duplicates";

const MiniMap = dynamic(() => import("./MiniMap"), { ssr: false, loading: () => <div className="fix-skeleton h-48 w-full rounded-xl" /> });

export function MiniMapClient({ point }: { point: LatLng }) {
  return <MiniMap point={point} />;
}
