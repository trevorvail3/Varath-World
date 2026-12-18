-- server/trustfix/owner-inventory.sql
-- READ-ONLY. One SELECT, returns ONE jsonb document. Safe to paste into the Supabase SQL Editor
-- (Dashboard > SQL Editor > New query) and run; it changes nothing and reads no row contents
-- (counts and catalog metadata only: no emails, no saves, no chat).
-- Purpose: answers owner checklist items C-7, C-8, C-9, C-10 in SUPABASE_BOUNDARY.md in one paste.
-- Copy the single result cell back to the session. NOT RUN ANYWHERE against production by the author.
select jsonb_pretty(jsonb_build_object(
  'server_version', current_setting('server_version'),
  'database_size', pg_size_pretty(pg_database_size(current_database())),
  'extensions', (select coalesce(jsonb_agg(extname || ' ' || extversion order by extname), '[]') from pg_extension),
  'schemas', (select coalesce(jsonb_agg(nspname order by nspname), '[]') from pg_namespace where nspname !~ '^(pg_|information_schema)'),
  'public_tables', (select coalesce(jsonb_agg(jsonb_build_object(
        'table', c.relname, 'rls', c.relrowsecurity, 'rls_forced', c.relforcerowsecurity,
        'approx_rows', c.reltuples::bigint, 'size', pg_size_pretty(pg_total_relation_size(c.oid)),
        'policies', (select coalesce(jsonb_agg(p.polname order by p.polname), '[]') from pg_policy p where p.polrelid = c.oid),
        'triggers', (select coalesce(jsonb_agg(t.tgname order by t.tgname), '[]') from pg_trigger t where t.tgrelid = c.oid and not t.tgisinternal)
      ) order by c.relname), '[]')
      from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','p')),
  'public_functions', (select coalesce(jsonb_agg(jsonb_build_object(
        'fn', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
        'security_definer', p.prosecdef, 'owner', pg_get_userbyid(p.proowner),
        'body_md5', md5(p.prosrc),
        'anon_can_execute', has_function_privilege('anon', p.oid, 'EXECUTE'),
        'authenticated_can_execute', has_function_privilege('authenticated', p.oid, 'EXECUTE')
      ) order by p.proname), '[]')
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'),
  'auth_user_count', (select count(*) from auth.users),
  'tables_without_rls_in_public', (select coalesce(jsonb_agg(c.relname order by c.relname), '[]')
      from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  'trustfix_schema_present', exists (select 1 from pg_namespace where nspname = 'trustfix')
)) as owner_inventory;
