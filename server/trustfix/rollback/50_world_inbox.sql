-- Rolls back sql/50_world_inbox.sql.
begin;
drop function if exists public.world_inbox(bigint, bigint);
commit;
