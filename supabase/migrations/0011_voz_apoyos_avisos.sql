-- Correcciones: nota de voz para el personal, seguimiento para quien pulsó "Me afecta también"
-- y avisos en el teléfono (push).

-- 1) Nota de voz: su ruta está en reports.audio_path, no en report_photos, y la política anterior no la cubría.
create policy evidence_read_audio on storage.objects for select to authenticated
  using (bucket_id = 'evidence' and exists (select 1 from reports r
    where r.audio_path = name and r.municipality_id = current_staff_municipality()));

-- 2) Quien se sumó a un reclamo puede seguirlo. Ve tipo, lugar, estado e historial;
--    nunca la descripción, las fotos, la nota de voz ni el contacto de quien reportó.
create function supported_report(report uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'tracking_code', r.tracking_code,
    'status', r.status,
    'category', c.label_es,
    'area', a.name,
    'lat', r.location[1],
    'lng', r.location[0],
    'supports', (select count(*) from report_supports s where s.report_id = r.id),
    'events', coalesce((select jsonb_agg(jsonb_build_object('status', e.to_status, 'at', e.created_at, 'note', e.note) order by e.created_at)
                        from report_events e where e.report_id = r.id), '[]'::jsonb))
  from reports r
  join categories c on c.id = r.category_id
  left join areas a on a.id = r.area_id
  where r.id = supported_report.report
    and exists (select 1 from report_supports s where s.report_id = r.id and s.user_id = auth.uid())
$$;
revoke all on function supported_report(uuid) from public, anon;
grant execute on function supported_report(uuid) to authenticated;

-- 3) Teléfonos que activaron los avisos. Nadie lee la tabla desde la app: todo pasa por las funciones de abajo.
create table push_subscriptions (
  endpoint text primary key check (endpoint like 'https://%' and length(endpoint) <= 1000),
  user_id uuid not null,
  p256dh text not null check (length(p256dh) between 1 and 200),
  auth text not null check (length(auth) between 1 and 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on push_subscriptions (user_id, created_at desc);
alter table push_subscriptions enable row level security;
revoke all on push_subscriptions from public, anon, authenticated;

-- El mismo teléfono puede volver con otra sesión: la suscripción pasa a la sesión actual.
create function save_push_subscription(endpoint text, p256dh text, auth_key text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'unauthenticated' using errcode = 'insufficient_privilege'; end if;
  insert into push_subscriptions as p (endpoint, user_id, p256dh, auth)
    values (save_push_subscription.endpoint, me, save_push_subscription.p256dh, auth_key)
    on conflict on constraint push_subscriptions_pkey
    do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  -- Como máximo cinco teléfonos por persona.
  delete from push_subscriptions p where p.user_id = me and p.endpoint not in (
    select q.endpoint from push_subscriptions q where q.user_id = me order by q.created_at desc, q.endpoint limit 5);
end $$;
revoke all on function save_push_subscription(text, text, text) from public, anon;
grant execute on function save_push_subscription(text, text, text) to authenticated;

create function delete_push_subscription(endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from push_subscriptions p where p.endpoint = delete_push_subscription.endpoint and p.user_id = auth.uid()
$$;
revoke all on function delete_push_subscription(text) from public, anon;
grant execute on function delete_push_subscription(text) to authenticated;

-- A quién avisar del último cambio de un reclamo. Solo para el personal de ese municipio, y sin decir de quién es cada teléfono.
create function push_targets(report uuid) returns table (endpoint text, p256dh text, auth text, message text)
language sql stable security definer set search_path = public as $$
  select p.endpoint, p.p256dh, p.auth, n.message
  from reports r
  join (select distinct on (user_id) user_id, notifications.message from notifications
        where report_id = push_targets.report order by user_id, created_at desc) n on true
  join push_subscriptions p on p.user_id = n.user_id
  where r.id = push_targets.report and r.municipality_id = current_staff_municipality()
$$;
revoke all on function push_targets(uuid) from public, anon;
grant execute on function push_targets(uuid) to authenticated;

-- Borra un teléfono que ya no existe (el servicio de avisos respondió 404 o 410).
create function drop_dead_push(report uuid, dead_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from push_subscriptions p where p.endpoint = dead_endpoint
    and exists (select 1 from push_targets(drop_dead_push.report) t where t.endpoint = dead_endpoint)
$$;
revoke all on function drop_dead_push(uuid, text) from public, anon;
grant execute on function drop_dead_push(uuid, text) to authenticated;
