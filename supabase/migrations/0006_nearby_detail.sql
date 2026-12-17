-- La vista pública suma la fecha de la última novedad (último evento del reclamo).
-- Sigue sin exponer ciudadano ni descripción.
create or replace view public_reports as
  select r.id, r.tracking_code, r.municipality_id, r.category_id, r.status, r.location, r.created_at,
         coalesce((select max(e.created_at) from report_events e where e.report_id = r.id), r.created_at) as updated_at
  from reports r;

drop function if exists nearby_reports(double precision, double precision, double precision, text);
create function nearby_reports(lat double precision, lng double precision, radius_m double precision, category_key text default null)
returns table (id uuid, tracking_code text, status report_status, lat double precision, lng double precision, distance_m double precision,
               created_at timestamptz, category_key text, category_label text, updated_at timestamptz)
language sql stable set search_path = public as $$
  select * from (
    select p.id, p.tracking_code, p.status, p.location[1] as lat, p.location[0] as lng,
      2 * 6371000 * asin(sqrt(
        power(sin(radians(p.location[1] - nearby_reports.lat) / 2), 2) +
        cos(radians(nearby_reports.lat)) * cos(radians(p.location[1])) *
        power(sin(radians(p.location[0] - nearby_reports.lng) / 2), 2)
      )) as distance_m,
      p.created_at, c.key as category_key, c.label_es as category_label, p.updated_at
    from public_reports p
    join categories c on c.id = p.category_id
    where (nearby_reports.category_key is null or c.key = nearby_reports.category_key)
  ) t
  where t.distance_m <= nearby_reports.radius_m
  order by t.distance_m
$$;
grant execute on function nearby_reports(double precision, double precision, double precision, text) to authenticated, anon;
