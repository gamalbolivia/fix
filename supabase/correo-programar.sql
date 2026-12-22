-- Se ejecuta UNA vez en el proyecto de Supabase, después de la migración 0012 y de publicar la función "correo".
-- No es una migración: usa extensiones propias de Supabase (pg_cron, pg_net, vault).
-- Antes: en Edge Functions > Secrets, crear BREVO_API_KEY.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Contraseña al azar entre la base y la función. No la ve ni la escribe nadie.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'correo_secret')
where not exists (select 1 from vault.secrets where name = 'correo_secret');

create or replace function public.mail_secret_ok(candidate text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'correo_secret' and decrypted_secret = candidate)
$$;
revoke all on function public.mail_secret_ok(text) from public, anon, authenticated;
grant execute on function public.mail_secret_ok(text) to service_role;

-- Cada 5 minutos entrega lo pendiente (solo si el envío está encendido).
select cron.schedule('correo-entregar', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://mgzmadgvibgmabztyydt.supabase.co/functions/v1/correo',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-correo-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'correo_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 60000)
  where (select enabled from public.mail_settings)
$$);

-- Lunes 8:00 en Bolivia (12:00 UTC): resumen de la semana cerrada.
select cron.schedule('correo-resumen', '0 12 * * 1', $$ select public.mail_enqueue_week() $$);

-- Para encender (cambiar los valores entre <>):
--   update mail_settings set from_email = '<remitente verificado en Brevo>', enabled = true;
--   insert into mail_recipients (municipality_id, kind, email) values
--     ('<municipio>', 'reclamo', '<correo>'), ('<municipio>', 'resumen', '<correo>');
-- Para apagar todo de inmediato:
--   update mail_settings set enabled = false;
