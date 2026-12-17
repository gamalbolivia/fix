-- Historial automático, guardas de estado y almacenamiento de evidencias.

create function report_status_guard() returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status then
    if not ((old.status = 'recibido' and new.status in ('asignado','rechazado'))
         or (old.status = 'asignado' and new.status in ('en_proceso','rechazado'))
         or (old.status = 'en_proceso' and new.status in ('resuelto','rechazado'))) then
      raise exception 'invalid status transition % -> %', old.status, new.status using errcode = 'check_violation';
    end if;
    if new.status = 'resuelto' then new.resolved_at := now(); end if;
  end if;
  return new;
end $$;
create trigger reports_status_guard before update on reports for each row execute function report_status_guard();

create function report_record_event() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into report_events (report_id, from_status, to_status, actor_id) values (new.id, null, new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into report_events (report_id, from_status, to_status, actor_id) values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end $$;
create trigger reports_record_event after insert or update on reports for each row execute function report_record_event();

-- El personal solo cambia estado y área; nunca el contenido del ciudadano.
revoke update on reports from authenticated;
grant update (status, area_id) on reports to authenticated;

-- Evidencias (fotos y notas de voz): privadas; las lee su autor y el personal del municipio.
insert into storage.buckets (id, name, public) values ('evidence', 'evidence', false) on conflict (id) do nothing;

create policy evidence_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'evidence');
-- Reintentar un envío vuelve a subir la nota de voz con upsert: el autor puede reemplazar sus propios archivos.
create policy evidence_update on storage.objects for update to authenticated
  using (bucket_id = 'evidence' and owner = auth.uid()) with check (bucket_id = 'evidence' and owner = auth.uid());
create policy evidence_read on storage.objects for select to authenticated
  using (bucket_id = 'evidence' and (
    owner = auth.uid()
    or exists (select 1 from report_photos p join reports r on r.id = p.report_id
               where p.path = name and r.municipality_id = current_staff_municipality())));
