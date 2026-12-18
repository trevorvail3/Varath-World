-- Rolls back sql/40_hiscore_guard.sql: drops the trigger and its function. Rows already written keep
-- whatever values they have (including the updated_at the trigger stamped).
begin;
drop trigger if exists tf_guard_hiscore on public.world_hiscores;
drop function if exists trustfix.guard_hiscore();
commit;
