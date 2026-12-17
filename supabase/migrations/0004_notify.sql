-- Bandeja interna: un cambio de estado avisa al autor y a quienes pulsaron "me afecta también".
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  report_id uuid not null references reports(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_user_idx on notifications (user_id, created_at desc);

alter table notifications enable row level security;
create policy notifications_own_select on notifications for select using (user_id = auth.uid());
create policy notifications_own_update on notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select on notifications to authenticated;
grant update (read_at) on notifications to authenticated;

create function status_label_es(s report_status) returns text language sql immutable as $$
  select case s
    when 'recibido' then 'Recibido'
    when 'asignado' then 'Asignado'
    when 'en_proceso' then 'En proceso'
    when 'resuelto' then 'Resuelto'
    when 'rechazado' then 'No procede'
  end
$$;

create function notify_status_change() returns trigger language plpgsql security definer set search_path = public as $$
declare code text; author uuid;
begin
  if new.from_status is null then return new; end if;  -- alta del reporte: nadie a quien avisar
  select tracking_code, citizen_id into code, author from reports where id = new.report_id;
  insert into notifications (user_id, report_id, message)
  select distinct u, new.report_id, 'Tu reclamo ' || code || ' cambió a: ' || status_label_es(new.to_status) || '.'
  from (select author as u union select user_id from report_supports where report_id = new.report_id) recipients;
  return new;
end $$;
create trigger report_events_notify after insert on report_events for each row execute function notify_status_change();
