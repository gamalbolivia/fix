"use client";
import type { ReportStatus } from "@/domain/status";
import { StatusActions } from "./StatusActions";

async function patch(id: string, body: { status?: ReportStatus; areaId?: string }) {
  const res = await fetch(`/api/panel/reports/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: res.status };
}

export function StatusActionsClient({ reportId, status }: { reportId: string; status: ReportStatus }) {
  return <StatusActions reportId={reportId} status={status} patch={patch} />;
}
