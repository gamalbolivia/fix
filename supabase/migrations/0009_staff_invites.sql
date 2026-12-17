-- Personal municipal por invitación: al registrarse con un correo invitado, recibe perfil staff.
-- Las invitaciones se cargan por SQL del administrador (no hay acceso desde la app).
create table staff_invites (
  email text primary key check (email = lower(email)),
  municipality_id uuid not null references municipalities(id)
);
alter table staff_invites enable row level security;
revoke all on staff_invites from public, anon, authenticated;

create function apply_staff_invite() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email is not null and not coalesce(new.is_anonymous, false) then
    insert into profiles(id, role, municipality_id)
      select new.id, 'staff', i.municipality_id from staff_invites i where i.email = lower(new.email)
    on conflict (id) do update set role = 'staff', municipality_id = excluded.municipality_id;
  end if;
  return new;
end $$;
create trigger staff_invite_on_signup after insert on auth.users for each row execute function apply_staff_invite();
