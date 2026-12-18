-- Rolls back sql/90_enforce_checked_only.sql: re-grants EXECUTE exactly where trustfix.acl_backup
-- recorded that it existed. Safe to run twice. Does nothing if the backup table is absent.
begin;
do $$
declare x record;
begin
  if to_regclass('trustfix.acl_backup') is null then return; end if;
  for x in select fn, grantee from trustfix.acl_backup where had loop
    if to_regprocedure(x.fn) is not null and (x.grantee = 'public' or exists (select 1 from pg_roles where rolname = x.grantee)) then
      if x.grantee = 'public' then execute format('grant execute on function %s to public', x.fn);
      else execute format('grant execute on function %s to %I', x.fn, x.grantee); end if;
    end if;
  end loop;
  drop table trustfix.acl_backup;
end $$;
commit;
