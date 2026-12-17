export type ReportStatus = "recibido" | "asignado" | "en_proceso" | "resuelto" | "rechazado";

const transitions: Record<ReportStatus, ReportStatus[]> = {
  recibido: ["asignado", "rechazado"],
  asignado: ["en_proceso", "rechazado"],
  en_proceso: ["resuelto", "rechazado"],
  resuelto: [],
  rechazado: [],
};

export function nextStatuses(from: ReportStatus): ReportStatus[] {
  return transitions[from];
}

export function canTransition(from: ReportStatus, to: ReportStatus): boolean {
  return transitions[from].includes(to);
}
