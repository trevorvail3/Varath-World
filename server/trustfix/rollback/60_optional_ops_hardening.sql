-- Rolls back sql/60_optional_ops_hardening.sql.
begin;
drop policy if exists tf_bug_reports_bind_user on public.bug_reports;
drop policy if exists tf_telemetry_bind_user on public.telemetry;
alter table public.bug_reports drop constraint if exists tf_bug_reports_sizes;
alter table public.telemetry   drop constraint if exists tf_telemetry_sizes;
commit;
