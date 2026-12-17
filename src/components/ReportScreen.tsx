"use client";
import { useMemo } from "react";
import type { LatLng } from "@/domain/duplicates";
import type { CategoryOption } from "@/gaia/classifier";
import { createCitizenDeps } from "@/lib/citizen-deps";
import { ReportForm } from "./ReportForm";

export function ReportScreen({ categories, initialLocation = null }: { categories: CategoryOption[]; initialLocation?: LatLng | null }) {
  const deps = useMemo(() => createCitizenDeps(), []);
  return <ReportForm categories={categories} deps={deps} initialLocation={initialLocation} />;
}
