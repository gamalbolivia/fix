import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const IDS = {
  m1: "00000000-0000-0000-0000-0000000000a1",
  m2: "00000000-0000-0000-0000-0000000000a2",
  citizenA: "00000000-0000-0000-0000-0000000000c1",
  citizenB: "00000000-0000-0000-0000-0000000000c2",
  staff1: "00000000-0000-0000-0000-0000000000d1",
  catBache: "00000000-0000-0000-0000-0000000000b1",
};

/** Simula lo que Supabase ya trae: roles y auth.uid(). */
export const SUPABASE_STUB = `
create role anon nologin; create role authenticated nologin; create role service_role nologin;
create schema auth;
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table auth.users (id uuid primary key, email text, is_anonymous boolean not null default false, created_at timestamptz not null default now());
grant usage on schema auth to authenticated, anon;
grant usage on schema public to authenticated, anon, service_role;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean default false);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated, anon;
grant select, insert, update on storage.objects to authenticated;
grant select on storage.buckets to authenticated;
`;

export async function freshDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  const dir = "supabase/migrations";
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(dir, f), "utf8"));
  }
  await db.exec(`
    insert into municipalities(id, name, boundary) values
      ('${IDS.m1}', 'Uno', polygon '((0,0),(0,1),(1,1),(1,0))'),
      ('${IDS.m2}', 'Dos', polygon '((2,2),(2,3),(3,3),(3,2))');
    insert into categories(id, key, label_es) values ('${IDS.catBache}', 'bache', 'Bache');
    insert into profiles(id, role, municipality_id) values
      ('${IDS.citizenA}', 'citizen', null), ('${IDS.citizenB}', 'citizen', null),
      ('${IDS.staff1}', 'staff', '${IDS.m1}');
  `);
  return db;
}

export async function asUser<T = void>(db: PGlite, userId: string, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${userId}', false);`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}
