-- test/00_stub_supabase.sql: a MINIMAL STAND-IN for the parts of Supabase the World SQL touches.
-- It is NOT Supabase. It does not prove production behaviour. Known differences are listed in ../VALIDATION.md.
-- Reproduced from general knowledge of Supabase's public docs; unverified against this project.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
-- A NON-superuser stand-in for Supabase's `postgres` role: it owns the objects the SQL creates, so the
-- security-definer functions and table-owner RLS bypass behave as they would for a non-superuser owner.
create role postgres_sim nologin;
grant create on database postgres to postgres_sim;
alter schema public owner to postgres_sim;

create schema auth;
create table auth.users (
  id         uuid primary key default gen_random_uuid(),
  email      text,
  created_at timestamptz not null default now()
);
-- Supabase's auth.uid(): the `sub` claim of the request JWT as set by PostgREST.
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
                  (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid
$$;
grant usage on schema auth to postgres_sim, anon, authenticated, service_role;
grant select, references on auth.users to postgres_sim;
grant execute on function auth.uid() to anon, authenticated, service_role;

-- Supabase's default grants on the public schema (RLS, not GRANTs, is what gates rows).
grant usage on schema public to anon, authenticated, service_role;
alter default privileges for role postgres_sim in schema public grant all on tables    to anon, authenticated, service_role;
alter default privileges for role postgres_sim in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges for role postgres_sim in schema public grant execute on functions to anon, authenticated, service_role;
