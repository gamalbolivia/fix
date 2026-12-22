-- Envío de reclamos a la alcaldía por correo y resumen semanal.
-- Nace apagado (mail_settings.enabled = false) y sin destinatarios: nadie recibe nada hasta cargarlos por SQL.
-- La función "correo" (supabase/functions/correo) reclama los pendientes y los entrega; aquí vive la cola.

create table mail_settings (
  id boolean primary key default true check (id),          -- una sola fila
  enabled boolean not null default false,
  from_email text,
  from_name text not null default 'FixMyCity',
  app_url text not null default 'https://fix-kaia-80b9.vercel.app' check (app_url ~ '^https://[^/]+$')
);
insert into mail_settings default values;

-- Quién recibe. area_id nulo: todas las áreas. "since": solo se envían reclamos creados desde esa fecha.
create table mail_recipients (
  id uuid primary key default gen_random_uuid(),
  municipality_id uuid not null references municipalities(id),
  kind text not null check (kind in ('reclamo', 'resumen')),
  email text not null check (email = lower(email) and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  area_id uuid references areas(id),
  active boolean not null default true,
  since timestamptz not null default now(),
  unique nulls not distinct (municipality_id, kind, email, area_id)
);

create table mail_outbox (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('reclamo', 'resumen')),
  municipality_id uuid not null references municipalities(id),
  recipient text not null,
  report_id uuid references reports(id) on delete cascade,
  week date,
  payload jsonb,                                            -- solo el resumen: cifras fijas de esa semana
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  sent_at timestamptz,
  provider_id text,
  last_error text,
  created_at timestamptz not null default now(),
  check ((kind = 'reclamo' and report_id is not null) or (kind = 'resumen' and week is not null and payload is not null)),
  unique (report_id, recipient),
  unique (municipality_id, week, recipient)
);
create index mail_outbox_due_idx on mail_outbox (next_attempt_at) where status in ('pending', 'sending');

alter table mail_settings enable row level security;
alter table mail_recipients enable row level security;
alter table mail_outbox enable row level security;
revoke all on mail_settings, mail_recipients, mail_outbox from public, anon, authenticated;

-- Toma los correos por enviar. Los reclamos entran a la cola aquí, no con un disparador: un fallo del correo nunca impide reportar.
-- Espera 2 minutos desde la creación porque las fotos se registran justo después del reclamo.
create function mail_claim(batch integer default 10)
returns table (id uuid, kind text, recipient text, from_email text, from_name text, app_url text, payload jsonb)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare s mail_settings%rowtype;
begin
  select * into s from mail_settings;
  if not s.enabled or s.from_email is null then return; end if;

  insert into mail_outbox (kind, municipality_id, recipient, report_id)
  select distinct 'reclamo', r.municipality_id, m.email, r.id
  from mail_recipients m
  join reports r on r.municipality_id = m.municipality_id and (m.area_id is null or m.area_id = r.area_id)
  where m.kind = 'reclamo' and m.active and r.created_at >= m.since and r.created_at < now() - interval '2 minutes'
    and not exists (select 1 from mail_outbox o where o.report_id = r.id and o.recipient = m.email)
  on conflict do nothing;

  -- Una ejecución que se cortó en el último intento no vuelve a la cola.
  update mail_outbox o set status = 'failed', last_error = coalesce(o.last_error, 'interrumpido')
  where o.status = 'sending' and o.attempts >= 10 and o.next_attempt_at <= now();

  return query
  with due as (
    select o.id from mail_outbox o
    where o.status in ('pending', 'sending') and o.attempts < 10 and o.next_attempt_at <= now()
      -- Quitar o pausar a un destinatario detiene también lo que ya estaba en cola.
      and exists (select 1 from mail_recipients m where m.municipality_id = o.municipality_id
                  and m.kind = o.kind and m.email = o.recipient and m.active)
      -- Tope diario por buzón: una avalancha de reportes no inunda a la alcaldía.
      and (o.kind = 'resumen' or (select count(*) from mail_outbox x
            where x.recipient = o.recipient and x.kind = 'reclamo' and x.sent_at > now() - interval '24 hours') < 100)
    order by (o.kind = 'resumen') desc, o.created_at, o.id
    limit greatest(1, least(batch, 50))
    for update skip locked
  ), taken as (
    update mail_outbox o set status = 'sending', attempts = o.attempts + 1, next_attempt_at = now() + interval '15 minutes'
    from due where o.id = due.id
    returning o.id, o.kind, o.recipient, o.report_id, o.payload, o.created_at
  )
  select t.id, t.kind, t.recipient, s.from_email, s.from_name, s.app_url,
    case when t.kind = 'resumen' then t.payload else (
      select jsonb_build_object(
        'reportId', r.id, 'code', r.tracking_code, 'municipality', mu.name, 'category', c.label_es, 'area', a.name,
        'description', r.description, 'lat', r.location[1], 'lng', r.location[0], 'createdAt', r.created_at,
        'hasAudio', r.audio_path is not null,
        -- El contacto del vecino no sale por correo: solo se avisa que está en el panel.
        'hasContact', exists (select 1 from report_contacts k where k.report_id = r.id),
        'photos', coalesce((select jsonb_agg(p.path order by p.path) from report_photos p
                            where p.report_id = r.id and p.kind = 'evidence'), '[]'::jsonb))
      from reports r join municipalities mu on mu.id = r.municipality_id join categories c on c.id = r.category_id
      left join areas a on a.id = r.area_id where r.id = t.report_id) end
  from taken t order by (t.kind = 'resumen') desc, t.created_at, t.id;
end $$;

-- Resultado de un envío. Si falla, espera 10, 20, 40… minutos (máximo 6 horas) y a los 10 intentos se marca fallido.
create function mail_done(mail uuid, ok boolean, provider text default null, error text default null) returns void
language sql security definer set search_path = public as $$
  update mail_outbox set
    status = case when ok then 'sent' when attempts >= 10 then 'failed' else 'pending' end,
    sent_at = case when ok then now() end,
    provider_id = provider,
    last_error = case when ok then null else left(error, 300) end,
    next_attempt_at = now() + least(interval '6 hours', interval '5 minutes' * power(2, least(attempts, 10)))
  where id = mail and status = 'sending'
$$;

-- Cifras de la semana cerrada (lunes a domingo, hora de Bolivia). Abiertos y atrasados: a la fecha.
create function mail_week_summary(muni uuid, week_start date) returns jsonb
language sql stable security definer set search_path = public as $$
  with w as (select week_start::timestamp at time zone 'America/La_Paz' as a, (week_start + 7)::timestamp at time zone 'America/La_Paz' as b),
  r as (
    select r.*, p.updated_at, p.supports, r.status in ('recibido', 'asignado', 'en_proceso') as open
    from reports r join public_reports p on p.id = r.id where r.municipality_id = muni
  )
  select jsonb_build_object(
    'municipality', (select name from municipalities where id = muni),
    'weekStart', week_start, 'weekEnd', week_start + 6,
    'created', (select count(*) from r, w where r.created_at >= w.a and r.created_at < w.b),
    'resolved', (select count(*) from r, w where r.status = 'resuelto' and r.resolved_at >= w.a and r.resolved_at < w.b),
    'open', (select count(*) from r where open),
    'unattended', (select count(*) from r where status = 'recibido'),
    'stale', (select count(*) from r where open and updated_at < now() - interval '30 days'),
    'areas', coalesce((select jsonb_agg(jsonb_build_object('name', t.name, 'open', t.n) order by t.n desc, t.name)
      from (select coalesce(a.name, 'Sin área') as name, count(*) as n from r left join areas a on a.id = r.area_id where r.open group by 1) t), '[]'::jsonb),
    'top', coalesce((select jsonb_agg(jsonb_build_object('reportId', t.id, 'code', t.tracking_code, 'category', t.label_es, 'supports', t.supports, 'days', t.days)
        order by t.supports desc, t.created_at)
      from (select r.id, r.tracking_code, c.label_es, r.supports, r.created_at,
              floor(extract(epoch from now() - r.created_at) / 86400)::int as days
            from r join categories c on c.id = r.category_id where r.open
            order by r.supports desc, r.created_at limit 3) t), '[]'::jsonb))
$$;

-- Pone en cola el resumen de la última semana cerrada. Repetirla no duplica. Sin movimiento ni pendientes, no se envía.
create function mail_enqueue_week(at timestamptz default now()) returns integer
language plpgsql security definer set search_path = public as $$
declare wk date := date_trunc('week', at at time zone 'America/La_Paz')::date - 7; n integer;
begin
  if not (select enabled from mail_settings) then return 0; end if;
  insert into mail_outbox (kind, municipality_id, recipient, week, payload)
  select 'resumen', t.municipality_id, t.email, wk, t.s
  from (select m.municipality_id, m.email, mail_week_summary(m.municipality_id, wk) as s
        from (select distinct municipality_id, email from mail_recipients where kind = 'resumen' and active) m) t
  where (t.s->>'created')::int + (t.s->>'resolved')::int + (t.s->>'open')::int > 0
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function mail_claim(integer), mail_done(uuid, boolean, text, text), mail_week_summary(uuid, date), mail_enqueue_week(timestamptz)
  from public, anon, authenticated;
grant execute on function mail_claim(integer), mail_done(uuid, boolean, text, text) to service_role;
