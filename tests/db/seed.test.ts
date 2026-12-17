import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("seed loads GAM Colcapirhua with every category routed to an area", async () => {
  const db = new PGlite();
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
    create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;`);
  for (const f of readdirSync("supabase/migrations").sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  const r = await db.query<{ n: string; unrouted: string }>(
    `select m.name as n,
       (select count(*) from categories c where not exists
         (select 1 from area_rules ar where ar.category_id = c.id and ar.municipality_id = m.id))::text as unrouted
     from municipalities m`);
  expect(r.rows).toEqual([{ n: "GAM Colcapirhua", unrouted: "0" }]);
});
