-- Mejoras: motivo de cada cambio de estado, foto de "después", confirmación del vecino
-- ("¿Se arregló?"), apoyos visibles y tablero público por área.

-- 1) Motivo o comentario del personal en cada cambio de estado.
--    El personal escribe reports.status_note junto con el nuevo estado; el disparador lo copia al evento.
alter table reports add column status_note text check (status_note is null or length(status_note) <= 500);
alter table report_events add column note text;

-- 2) Confirmación del vecino cuando la alcaldía marca resuelto.
alter table reports add column fix_confirmed boolean;          -- null: sin respuesta; true: se arregló; false: no se arregló
alter table reports add column fix_confirmed_at timestamptz;
alter table reports add column reopen_count integer not null default 0;

-- 3) Fotos: las del vecino (evidencia) y la del personal al resolver (después).
alter table report_photos add column kind text not null default 'evidence' check (kind in ('evidence', 'resolution'));

create or replace function report_status_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status is distinct from old.status then
    -- Reapertura: solo la hace confirm_fix() cuando el vecino dice que no se arregló.
    if old.status = 'resuelto' and new.status = 'en_proceso' and current_setting('fix.reopen', true) = '1' then
      new.resolved_at := null;
      return new;
    end if;
    if not ((old.status = 'recibido' and new.status in ('asignado','rechazado'))
         or (old.status = 'asignado' and new.status in ('en_proceso','rechazado'))
         or (old.status = 'en_proceso' and new.status in ('resuelto','rechazado'))) then
      raise exception 'invalid status transition % -> %', old.status, new.status using errcode = 'check_violation';
    end if;
    -- Un motivo viejo no sirve para el cambio nuevo.
    if new.status_note is not distinct from old.status_note then new.status_note := null; end if;
    if new.status = 'rechazado' and coalesce(btrim(new.status_note), '') = '' then
      raise exception 'rejection needs a reason' using errcode = 'check_violation';
    end if;
    if new.status = 'resuelto' then
      new.resolved_at := now();
      new.fix_confirmed := null;
      new.fix_confirmed_at := null;
    end if;
  end if;
  return new;
end $$;

create or replace function report_record_event() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into report_events (report_id, from_status, to_status, actor_id) values (new.id, null, new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into report_events (report_id, from_status, to_status, actor_id, note)
      values (new.id, old.status, new.status, auth.uid(), nullif(btrim(new.status_note), ''));
  end if;
  return new;
end $$;
revoke execute on function report_record_event() from public, anon, authenticated;

grant update (status, area_id, status_note) on reports to authenticated;

-- El aviso al vecino incluye el motivo cuando lo hay.
create or replace function notify_status_change() returns trigger language plpgsql security definer set search_path = public as $$
declare code text; author uuid;
begin
  if new.from_status is null then return new; end if;
  select tracking_code, citizen_id into code, author from reports where id = new.report_id;
  insert into notifications (user_id, report_id, message)
  select distinct u, new.report_id,
    'Tu reclamo ' || code || ' cambió a: ' || status_label_es(new.to_status) || '.'
      || coalesce(' Motivo: ' || new.note, '')
  from (select author as u union select user_id from report_supports where report_id = new.report_id) recipients;
  return new;
end $$;
revoke execute on function notify_status_change() from public, anon, authenticated;

-- "¿Se arregló?": solo quien reportó, solo si está resuelto. Si dice que no, vuelve a "en proceso".
create function confirm_fix(report uuid, fixed boolean) returns report_status
language plpgsql security definer set search_path = public as $$
declare r reports%rowtype;
begin
  select * into r from reports where id = report for update;
  if not found or r.citizen_id is distinct from auth.uid() then
    raise exception 'not found' using errcode = 'no_data_found';
  end if;
  if r.status <> 'resuelto' then
    raise exception 'not resolved' using errcode = 'check_violation';
  end if;
  if fixed then
    update reports set fix_confirmed = true, fix_confirmed_at = now() where id = report;
    return 'resuelto';
  end if;
  perform set_config('fix.reopen', '1', true);
  update reports set status = 'en_proceso', status_note = 'El vecino indicó que no se arregló.',
    fix_confirmed = false, fix_confirmed_at = now(), reopen_count = reopen_count + 1 where id = report;
  perform set_config('fix.reopen', '', true);
  return 'en_proceso';
end $$;
revoke all on function confirm_fix(uuid, boolean) from public, anon;
grant execute on function confirm_fix(uuid, boolean) to authenticated;

-- 4) Foto de "después": la sube el personal del municipio; la ven el personal y quien reportó.
--    El vecino solo agrega evidencia, nunca una foto de "después".
drop policy photos_insert on report_photos;
create policy photos_insert on report_photos for insert
  with check (kind = 'evidence' and exists (select 1 from reports r where r.id = report_id and r.citizen_id = auth.uid()));
create policy photos_staff_insert on report_photos for insert
  with check (kind = 'resolution' and exists (select 1 from reports r where r.id = report_id
    and r.municipality_id = current_staff_municipality()));
create policy evidence_read_author on storage.objects for select to authenticated
  using (bucket_id = 'evidence' and exists (select 1 from report_photos p join reports r on r.id = p.report_id
    where p.path = name and r.citizen_id = auth.uid()));

-- 5) Apoyos: el personal los ve para priorizar; el público solo ve cuántos hay.
create policy supports_staff_select on report_supports for select
  using (exists (select 1 from reports r where r.id = report_id and r.municipality_id = current_staff_municipality()));

drop function if exists nearby_reports(double precision, double precision, double precision, text);
drop view if exists public_reports;
create view public_reports as
  select r.id, r.tracking_code, r.municipality_id, r.category_id, r.status, r.location, r.created_at,
         coalesce((select max(e.created_at) from report_events e where e.report_id = r.id), r.created_at) as updated_at,
         (select count(*) from report_supports s where s.report_id = r.id) as supports
  from reports r;
grant select on public_reports to anon, authenticated;

create function nearby_reports(lat double precision, lng double precision, radius_m double precision, category_key text default null)
returns table (id uuid, tracking_code text, status report_status, lat double precision, lng double precision, distance_m double precision,
               created_at timestamptz, category_key text, category_label text, updated_at timestamptz, supports bigint)
language sql stable set search_path = public as $$
  select * from (
    select p.id, p.tracking_code, p.status, p.location[1] as lat, p.location[0] as lng,
      2 * 6371000 * asin(sqrt(
        power(sin(radians(p.location[1] - nearby_reports.lat) / 2), 2) +
        cos(radians(nearby_reports.lat)) * cos(radians(p.location[1])) *
        power(sin(radians(p.location[0] - nearby_reports.lng) / 2), 2)
      )) as distance_m,
      p.created_at, c.key as category_key, c.label_es as category_label, p.updated_at, p.supports
    from public_reports p
    join categories c on c.id = p.category_id
    where (nearby_reports.category_key is null or c.key = nearby_reports.category_key)
  ) t
  where t.distance_m <= nearby_reports.radius_m
  order by t.distance_m
$$;
grant execute on function nearby_reports(double precision, double precision, double precision, text) to authenticated, anon;

-- 6) Tablero público de rendición de cuentas: solo cifras por municipio y área, sin datos personales.
create function public_area_stats()
returns table (municipality text, area text, total bigint, open bigint, resolved bigint, stale bigint,
               confirmed bigint, reopened bigint, mean_resolution_hours double precision)
language sql stable security definer set search_path = public as $$
  select m.name, coalesce(a.name, 'Sin asignar'),
         count(*),
         count(*) filter (where p.status in ('recibido','asignado','en_proceso')),
         count(*) filter (where p.status = 'resuelto'),
         count(*) filter (where p.status in ('recibido','asignado','en_proceso') and p.updated_at < now() - interval '30 days'),
         count(*) filter (where r.fix_confirmed is true),
         count(*) filter (where r.reopen_count > 0),
         avg(extract(epoch from (r.resolved_at - r.created_at)) / 3600) filter (where r.resolved_at is not null)
  from reports r
  join public_reports p on p.id = r.id
  join municipalities m on m.id = r.municipality_id
  left join areas a on a.id = r.area_id
  group by m.name, a.name
  order by m.name, count(*) desc
$$;
revoke all on function public_area_stats() from public;
grant execute on function public_area_stats() to anon, authenticated;
