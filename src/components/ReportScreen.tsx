"use client";
import { useMemo } from "react";
import type { CategoryOption } from "@/gaia/classifier";
import { createCitizenDeps } from "@/lib/citizen-deps";
import { ReportForm } from "./ReportForm";

export function ReportScreen({ categories }: { categories: CategoryOption[] }) {
  const deps = useMemo(() => createCitizenDeps(), []);
  return <ReportForm categories={categories} deps={deps} />;
}
