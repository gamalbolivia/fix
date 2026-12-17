-- Usuarios que reportaron en el municipio del personal. Solo personal municipal; el correo
-- real (no anónimo) y el contacto opcional solo se ven aquí, nunca en lo público.
create function staff_users()
returns table (user_id uuid, is_anonymous boolean, email text, phone text, contact_email text,
               joined_at timestamptz, reports_count bigint, open_count bigint, last_report_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.citizen_id,
         coalesce(u.is_anonymous, false),
         case when coalesce(u.is_anonymous, false) then null else u.email end,
         max(c.phone), max(c.email),
         min(u.created_at),
         count(*), count(*) filter (where r.status not in ('resuelto','rechazado')),
         max(r.created_at)
  from reports r
  left join auth.users u on u.id = r.citizen_id
  left join report_contacts c on c.report_id = r.id
  where r.municipality_id = current_staff_municipality()
  group by r.citizen_id, u.is_anonymous, u.email
  order by max(r.created_at) desc
$$;
revoke all on function staff_users() from public, anon;
grant execute on function staff_users() to authenticated;
