-- FIX: esquema base. Sin PostGIS: usa point/polygon nativos (x = longitud, y = latitud).

create type report_status as enum ('recibido','asignado','en_proceso','resuelto','rechazado');

create table municipalities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  boundary polygon not null
);

create table areas (
  id uuid primary key default gen_random_uuid(),
  municipality_id uuid not null references municipalities(id),
  name text not null
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,
  label_es text not null
);

-- Qué área recibe cada categoría en cada municipio.
create table area_rules (
  municipality_id uuid not null references municipalities(id),
  category_id uuid not null references categories(id),
  area_id uuid not null references areas(id),
  primary key (municipality_id, category_id)
);

create table profiles (
  id uuid primary key,
  role text not null default 'citizen' check (role in ('citizen','staff')),
  municipality_id uuid references municipalities(id)
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  tracking_code text unique not null default ('FIX-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6))),
  citizen_id uuid not null,
  municipality_id uuid not null references municipalities(id),
  category_id uuid not null references categories(id),
  area_id uuid references areas(id),
  status report_status not null default 'recibido',
  location point not null,
  description text,
  audio_path text,
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (citizen_id, idempotency_key)
);
create index reports_muni_status_idx on reports (municipality_id, status);

create table report_photos (
  report_id uuid not null references reports(id) on delete cascade,
  path text not null,
  primary key (report_id, path)
);

create table report_events (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references reports(id) on delete cascade,
  from_status report_status,
  to_status report_status not null,
  actor_id uuid,
  created_at timestamptz not null default now()
);

create table report_supports (
  report_id uuid not null references reports(id) on delete cascade,
  user_id uuid not null,
  primary key (report_id, user_id)
);

-- Ayudantes que leen profiles sin recursión de RLS.
create function current_staff_municipality() returns uuid
language sql stable security definer set search_path = public as
$$ select municipality_id from profiles where id = auth.uid() and role = 'staff' $$;

-- Vista pública: sin ciudadano ni descripción. Corre con los permisos del dueño a propósito.
create view public_reports as
  select id, tracking_code, municipality_id, category_id, status, location, created_at
  from reports;

alter table profiles enable row level security;
alter table reports enable row level security;
alter table report_photos enable row level security;
alter table report_events enable row level security;
alter table report_supports enable row level security;

create policy profiles_self on profiles for select using (id = auth.uid());

create policy reports_own_select on reports for select using (citizen_id = auth.uid());
create policy reports_staff_select on reports for select using (municipality_id = current_staff_municipality());
create policy reports_insert on reports for insert with check (citizen_id = auth.uid());
create policy reports_staff_update on reports for update
  using (municipality_id = current_staff_municipality())
  with check (municipality_id = current_staff_municipality());

create policy photos_visible on report_photos for select
  using (exists (select 1 from reports r where r.id = report_id
    and (r.citizen_id = auth.uid() or r.municipality_id = current_staff_municipality())));
create policy photos_insert on report_photos for insert
  with check (exists (select 1 from reports r where r.id = report_id and r.citizen_id = auth.uid()));

create policy events_visible on report_events for select
  using (exists (select 1 from reports r where r.id = report_id
    and (r.citizen_id = auth.uid() or r.municipality_id = current_staff_municipality())));
create policy events_staff_insert on report_events for insert
  with check (exists (select 1 from reports r where r.id = report_id
    and r.municipality_id = current_staff_municipality()));

create policy supports_self on report_supports for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select on municipalities, areas, categories, area_rules, public_reports to authenticated, anon;
grant select on profiles to authenticated;
grant select, insert, update on reports to authenticated;
grant select, insert on report_photos, report_events to authenticated;
grant select, insert, delete on report_supports to authenticated;
