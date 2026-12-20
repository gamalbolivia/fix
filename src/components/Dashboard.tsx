"use client";
import { useMemo, useState } from "react";
import { buildDashboard, type Count } from "@/domain/dashboard";
import { STATUS_COLOR } from "@/domain/nearby-view";
import { t } from "@/i18n";
import { PanelView, type PanelReport } from "./PanelView";

export type PanelUser = {
  userId: string; isAnonymous: boolean; email: string | null; phone: string | null; contactEmail: string | null;
  reportsCount: number; openCount: number; lastReportAt: string; joinedAt: string | null;
};

const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("es-BO", { day: "numeric", month: "short", year: "numeric" }) : "—");

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="fix-card">
      <p className="text-sm opacity-80">{label}</p>
      <p className="text-3xl font-bold">{value}</p>
      {hint ? <p className="text-xs opacity-70">{hint}</p> : null}
    </div>
  );
}

function Bars({ title, rows, color = "#F26B0F" }: { title: string; rows: Count[]; color?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section className="fix-card space-y-2" aria-label={title}>
      <h3 className="font-bold">{title}</h3>
      {!rows.length ? <p className="text-sm">Sin datos todavía.</p> : (
        <ul className="space-y-1">
          {rows.slice(0, 8).map((r) => (
            <li key={r.label} className="text-sm">
              <div className="flex justify-between"><span>{r.label}</span><strong>{r.count}</strong></div>
              <div className="h-2 rounded bg-white/20"><div className="h-2 rounded" style={{ width: `${(r.count / max) * 100}%`, background: color }} /></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DailyChart({ daily }: { daily: { date: string; count: number }[] }) {
  const max = Math.max(1, ...daily.map((d) => d.count));
  const w = 300, h = 90, bw = w / daily.length;
  return (
    <section className="fix-card space-y-2" aria-label="Reclamos por día">
      <h3 className="font-bold">Reclamos por día (últimos 30)</h3>
      <svg viewBox={`0 0 ${w} ${h + 14}`} role="img" aria-label="Gráfico de reclamos por día" className="w-full">
        {daily.map((d, i) => {
          const bh = (d.count / max) * h;
          return <rect key={d.date} x={i * bw + 1} y={h - bh} width={bw - 2} height={Math.max(bh, d.count ? 2 : 0)} fill="#FFC400" stroke="#111" strokeWidth={0.5}><title>{`${d.date}: ${d.count}`}</title></rect>;
        })}
        <line x1="0" y1={h} x2={w} y2={h} stroke="currentColor" strokeWidth="0.6" />
        <text x="0" y={h + 11} fontSize="7" fill="currentColor">{daily[0]?.date.slice(5)}</text>
        <text x={w} y={h + 11} fontSize="7" textAnchor="end" fill="currentColor">{daily[daily.length - 1]?.date.slice(5)}</text>
      </svg>
    </section>
  );
}

function Summary({ reports, now }: { reports: PanelReport[]; now: number }) {
  const d = useMemo(() => buildDashboard(reports.map((r) => ({
    id: r.id, status: r.status, categoryLabel: r.categoryLabel, areaLabel: r.areaLabel,
    createdAt: r.createdAt, respondedAt: r.respondedAt, updatedAt: r.updatedAt ?? r.respondedAt ?? r.createdAt,
    resolvedAt: r.resolvedAt ?? null, fixConfirmed: r.fixConfirmed ?? null,
  })), now), [reports, now]);
  const hours = (h: number | null) => (h === null ? "—" : h >= 48 ? `${Math.round(h / 24)} días` : `${Math.round(h * 10) / 10} h`);
  const trend = d.last7 - d.prev7;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Kpi label="Reclamos" value={String(d.total)} hint={`${d.last7} en 7 días (${trend >= 0 ? "+" : ""}${trend} vs. semana previa)`} />
        <Kpi label="Abiertos" value={String(d.open)} hint={d.stale ? `${d.stale} sin novedades +30 días` : "Ninguno estancado"} />
        <Kpi label="Resueltos" value={d.resolutionRate === null ? "—" : `${Math.round(d.resolutionRate * 100)}%`} hint={`${d.resolved} resueltos`} />
        <Kpi label={t("meanResponse")} value={d.meanResponseHours === null ? "—" : `${Math.round(d.meanResponseHours * 10) / 10} h`} />
        <Kpi label={t("meanResolution")} value={hours(d.meanResolutionHours)} hint="Desde que llega hasta que se resuelve" />
        <Kpi label={t("confirmedKpi")} value={d.confirmedRate === null ? "—" : `${Math.round(d.confirmedRate * 100)}%`}
          hint={d.reopened ? `${d.reopened} reabiertos porque no se arregló` : "Vecinos que confirmaron el arreglo"} />
      </div>
      <DailyChart daily={d.daily} />
      <div className="grid gap-3 md:grid-cols-3">
        <section className="fix-card space-y-2" aria-label="Por estado">
          <h3 className="font-bold">Por estado</h3>
          <ul className="space-y-1">
            {d.byStatus.map((s) => (
              <li key={s.status} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2"><span aria-hidden="true" className="inline-block h-3 w-3 rounded-full border border-black" style={{ background: STATUS_COLOR[s.status] }} />{t(`status_${s.status}` as never)}</span>
                <strong>{s.count}</strong>
              </li>
            ))}
          </ul>
        </section>
        <Bars title="Por categoría" rows={d.byCategory} />
        <Bars title="Por área" rows={d.byArea} color="#111111" />
      </div>
    </div>
  );
}

function Users({ users }: { users: PanelUser[] }) {
  const registered = users.filter((u) => !u.isAnonymous).length;
  const withContact = users.filter((u) => u.phone || u.contactEmail).length;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Kpi label="Usuarios" value={String(users.length)} />
        <Kpi label="Registrados" value={String(registered)} hint={`${users.length - registered} anónimos`} />
        <Kpi label="Dejaron contacto" value={String(withContact)} />
      </div>
      {!users.length ? <p>Aún no hay usuarios.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr><th>Usuario</th><th>Tipo</th><th>Contacto</th><th>Reclamos</th><th>Abiertos</th><th>Último</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.userId}>
                  <td>{u.email ?? `Anónimo ${u.userId.slice(0, 6)}`}</td>
                  <td>{u.isAnonymous ? "Anónimo" : "Registrado"}</td>
                  <td>{[u.phone, u.contactEmail].filter(Boolean).join(" · ") || "—"}</td>
                  <td>{u.reportsCount}</td><td>{u.openCount}</td><td>{fmtDate(u.lastReportAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const TABS = [["resumen", "Resumen"], ["reclamos", "Reclamos"], ["usuarios", "Usuarios"]] as const;

export function Dashboard({ reports, users, now }: { reports: PanelReport[]; users: PanelUser[]; now: number }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("resumen");
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Secciones del panel" className="flex gap-2">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)}
            className={tab === k ? "fix-btn" : "fix-btn-secondary"}>{label}</button>
        ))}
      </div>
      {tab === "resumen" ? <Summary reports={reports} now={now} /> : null}
      {tab === "reclamos" ? <PanelView reports={reports} /> : null}
      {tab === "usuarios" ? <Users users={users} /> : null}
    </div>
  );
}
