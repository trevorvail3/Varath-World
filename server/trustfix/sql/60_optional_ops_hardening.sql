-- server/trustfix/sql/60_optional_ops_hardening.sql          *** OPTIONAL ***
-- NOT APPLIED TO PRODUCTION. Validated in an isolated local stub only (../VALIDATION.md).
--
-- Findings this addresses (server/ops.sql):
--   F7  ops.sql:22-28 and 39-45  bug_reports / telemetry insert policies are `with check (true)` for
--       anon AND authenticated: (a) `user_id` is not bound to auth.uid(), so anyone can file a report
--       or telemetry row as another player's id; (b) `description`, `state`, `ua`, `kind` have no size
--       limit, so an unauthenticated caller can fill the database (storage exhaustion on a capped plan;
--       plan unconfirmed). There is also no rate limit (not addressed here: needs an Edge Function or
--       the platform's own limits).
--
-- Why OPTIONAL: `bug_reports` and `telemetry` are STUDIO-WIDE tables (the owner's vault records them as
-- `ivstudios/supabase/schema/10_studio.sql`, shared by every game on the project). Varath Idle and Hearthkeep
-- may insert into them with longer text or a user_id different from the caller, and these rules would then reject
-- their inserts. Owner checklist item C-9 (docs/v2/SUPABASE_BOUNDARY.md) must be answered first. The World
-- client's own writes (ops.ts: description <= 2000, ua <= 200, user_id = signed-in id or null) satisfy every rule.
--
-- ADDITIVE in objects: two RESTRICTIVE policies (ANDed with the existing permissive ones, which are not
-- touched) and CHECK constraints added NOT VALID (existing rows are never scanned or rejected; only
-- new/changed rows are checked).
begin;

-- (a) bind user_id: null is allowed (offline/anon players), otherwise it must be the caller.
drop policy if exists tf_bug_reports_bind_user on public.bug_reports;
create policy tf_bug_reports_bind_user on public.bug_reports as restrictive for insert
  to anon, authenticated with check (user_id is null or user_id = auth.uid());
drop policy if exists tf_telemetry_bind_user on public.telemetry;
create policy tf_telemetry_bind_user on public.telemetry as restrictive for insert
  to anon, authenticated with check (user_id is null or user_id = auth.uid());

-- (b) size limits (generous; NOT VALID so legacy rows are not touched).
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'tf_bug_reports_sizes') then
    alter table public.bug_reports add constraint tf_bug_reports_sizes check (
      char_length(description) between 1 and 8000
      and (state is null or pg_column_size(state) <= 131072)
      and (ua is null or char_length(ua) <= 512)
      and (version is null or char_length(version) <= 64)) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tf_telemetry_sizes') then
    alter table public.telemetry add constraint tf_telemetry_sizes check (
      char_length(kind) between 1 and 64
      and (ua is null or char_length(ua) <= 512)
      and (version is null or char_length(version) <= 64)) not valid;
  end if;
end $$;

commit;
