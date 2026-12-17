-- Endurecimiento para Supabase: el servicio da por defecto TODOS los privilegios a anon y authenticated
-- sobre cada tabla nueva. Se retiran y se vuelven a conceder solo los necesarios.

revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

-- Datos de referencia: lectura pública, con RLS activo.
alter table municipalities enable row level security;
alter table areas enable row level security;
alter table categories enable row level security;
alter table area_rules enable row level security;
create policy municipalities_read on municipalities for select using (true);
create policy areas_read on areas for select using (true);
create policy categories_read on categories for select using (true);
create policy area_rules_read on area_rules for select using (true);

grant select on municipalities, areas, categories, area_rules, public_reports to anon, authenticated;
grant select on profiles, notifications to authenticated;
grant update (read_at) on notifications to authenticated;
grant select, insert on reports, report_photos, report_events to authenticated;
grant update (status, area_id) on reports to authenticated;
grant select, insert, delete on report_supports to authenticated;

-- Las funciones de disparador no se llaman por RPC; el ayudante de RLS solo lo usa quien inició sesión.
revoke execute on function notify_status_change() from public, anon, authenticated;
revoke execute on function report_record_event() from public, anon, authenticated;
revoke execute on function current_staff_municipality() from public, anon;
grant execute on function current_staff_municipality() to authenticated;

alter function nearby_reports(double precision, double precision, double precision, text) set search_path = public;
alter function report_status_guard() set search_path = public;
alter function status_label_es(report_status) set search_path = public;
