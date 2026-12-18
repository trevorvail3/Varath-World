-- server/trustfix/sql/50_world_inbox.sql
-- NOT APPLIED TO PRODUCTION. Validated in an isolated local stub only (../VALIDATION.md).
--
-- NETWORK_INVENTORY.md "Recommended next steps" 1: one multiplexed "inbox" request instead of four
-- pollers (trades, duel_msgs, friendships, world_chat). Measured idle polling is ~1.4 req/s with
-- the pollGovernor; one inbox call per 4 s would be 0.25 req/s for these four feeds.
-- (The 0.25 figure is arithmetic on the poll interval, not a measurement against Supabase.)
--
-- SECURITY INVOKER on purpose: it runs with the CALLER's rights, so every existing RLS policy
-- (trades_read, friendships_read, duel_msgs_read, world_chat_read) applies exactly as it does to
-- the four REST reads it replaces. No privilege is elevated and no policy is bypassed.
-- Mirrors the client queries: trade.ts:64-65, duel.ts:78 and :93, chat.ts:15, friends.ts:72.
--
-- ADDITIVE: one new public function; no table, policy or existing function is touched.
begin;

create or replace function public.world_inbox(p_duel_after bigint default 0, p_chat_after bigint default 0)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  uid uuid := auth.uid();
  v_trade jsonb; v_duel jsonb; v_duel_head bigint; v_chat jsonb; v_friends jsonb;
begin
  if uid is null then raise exception 'not signed in'; end if;
  p_duel_after := greatest(coalesce(p_duel_after, 0), 0);
  p_chat_after := greatest(coalesce(p_chat_after, 0), 0);

  select to_jsonb(t) into v_trade from (
    select * from public.trades
     where (a_user = uid or b_user = uid) and status in ('offered','active','settled')
     order by updated_at desc limit 1) t;

  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'payload', d.payload) order by d.id), '[]'::jsonb) into v_duel
    from (select id, payload from public.duel_msgs where id > p_duel_after order by id asc limit 60) d;
  select max(id) into v_duel_head from public.duel_msgs;

  if p_chat_after = 0 then
    select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'body', c.body, 'at', c.at, 'user_id', c.user_id) order by c.at desc, c.id desc), '[]'::jsonb) into v_chat
      from (select id, name, body, at, user_id from public.world_chat order by at desc limit 60) c;
  else
    select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'body', c.body, 'at', c.at, 'user_id', c.user_id) order by c.id), '[]'::jsonb) into v_chat
      from (select id, name, body, at, user_id from public.world_chat where id > p_chat_after order by id asc limit 60) c;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'requester', f.requester, 'addressee', f.addressee, 'status', f.status) order by f.id), '[]'::jsonb) into v_friends
    from public.friendships f where f.requester = uid or f.addressee = uid;

  return jsonb_build_object('trade', v_trade, 'duel', v_duel, 'duel_head', v_duel_head,
                            'chat', v_chat, 'friends', v_friends, 'server_time', now());
end $$;

revoke all on function public.world_inbox(bigint, bigint) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then execute 'revoke all on function public.world_inbox(bigint, bigint) from anon'; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then execute 'grant execute on function public.world_inbox(bigint, bigint) to authenticated'; end if;
end $$;

commit;
