-- Contacto opcional para seguimiento. Privado: solo lo ve quien reportó y el personal de su municipio.
create table report_contacts (
  report_id uuid primary key references reports(id) on delete cascade,
  email text,
  phone text,
  created_at timestamptz not null default now(),
  check (email is not null or phone is not null)
);
alter table report_contacts enable row level security;

create policy contacts_insert on report_contacts for insert
  with check (exists (select 1 from reports r where r.id = report_id and r.citizen_id = auth.uid()));
create policy contacts_select on report_contacts for select
  using (exists (select 1 from reports r where r.id = report_id
    and (r.citizen_id = auth.uid() or r.municipality_id = current_staff_municipality())));
create policy contacts_update on report_contacts for update
  using (exists (select 1 from reports r where r.id = report_id and r.citizen_id = auth.uid()))
  with check (exists (select 1 from reports r where r.id = report_id and r.citizen_id = auth.uid()));

revoke all on report_contacts from anon, authenticated;
grant select, insert on report_contacts to authenticated;
grant update (email, phone) on report_contacts to authenticated;
