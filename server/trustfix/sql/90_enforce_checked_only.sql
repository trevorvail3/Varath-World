-- server/trustfix/sql/90_enforce_checked_only.sql             *** PHASE B: ENFORCEMENT, OPTIONAL ***
-- NOT APPLIED TO PRODUCTION. Validated in an isolated local stub only (../VALIDATION.md).
--
-- WHY: files 20 and 30 add validated functions, but a modified client can still call the LEGACY
-- functions (ge_deposit_gold, ge_deposit_item, ge_place_order, trade_request, trade_offer, ...) directly
-- through /rest/v1/rpc, bypassing every check. This file removes EXECUTE on those legacy entry points
-- from anon/authenticated/PUBLIC. The *_checked wrappers still work because they run as the function
-- owner (security definer).
--
-- THIS IS NOT PURELY ADDITIVE: it changes privileges on EXISTING World functions. It is therefore
-- separate, reversible (rollback/90 restores the exact prior grants recorded here), and MUST NOT run
-- until a client build that calls the *_checked names is live and old cached builds are acceptable to
-- break (the legacy client calls the legacy names). The client change (src/client/exchange.ts and
-- trade.ts: call ge_*_checked / trade_*_checked) is NOT part of this package.
--
-- Prior grants are recorded in trustfix.acl_backup so the rollback restores what existed, not a guess.
-- ge_cancel_order, trade_respond, trade_confirm, trade_cancel, trade_ack are left alone: they take no
-- client-supplied amounts or item ids.
begin;

create table if not exists trustfix.acl_backup (
  fn      text not null,      -- regprocedure text, e.g. public.ge_deposit_gold(bigint)
  grantee text not null,      -- 'public' | role name
  had     boolean not null,
  primary key (fn, grantee)
);
alter table trustfix.acl_backup enable row level security;
revoke all on trustfix.acl_backup from public;

do $$
declare
  f text; r text;
  fns text[] := array[
    'public.ge_deposit_gold(bigint)', 'public.ge_withdraw_gold(bigint)',
    'public.ge_deposit_item(text,bigint)', 'public.ge_withdraw_item(text,bigint)',
    'public.ge_place_order(text,text,bigint,bigint)',
    'public.trade_request(uuid,text,text)', 'public.trade_offer(bigint,jsonb,bigint)'];
  roles text[] := array['anon','authenticated'];
  had boolean;
begin
  foreach f in array fns loop
    if to_regprocedure(f) is null then raise exception 'legacy function % not found; refusing to enforce', f; end if;
    -- record once (do not overwrite a backup taken by an earlier run)
    insert into trustfix.acl_backup(fn, grantee, had)
      select f, 'public', exists (select 1 from pg_proc p, lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                                   where p.oid = to_regprocedure(f) and a.grantee = 0 and a.privilege_type = 'EXECUTE')
      on conflict do nothing;
    foreach r in array roles loop
      if exists (select 1 from pg_roles where rolname = r) then
        had := has_function_privilege(r, to_regprocedure(f), 'EXECUTE');
        insert into trustfix.acl_backup(fn, grantee, had) values (f, r, had) on conflict do nothing;
      end if;
    end loop;
    execute format('revoke execute on function %s from public', f);
    foreach r in array roles loop
      if exists (select 1 from pg_roles where rolname = r) then execute format('revoke execute on function %s from %I', f, r); end if;
    end loop;
  end loop;
end $$;

commit;
