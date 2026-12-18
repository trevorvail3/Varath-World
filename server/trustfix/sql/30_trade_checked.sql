-- server/trustfix/sql/30_trade_checked.sql
-- NOT APPLIED TO PRODUCTION. Validated in an isolated local stub only (../VALIDATION.md).
--
-- Findings this addresses (server/SUPABASE.md):
--   F4  :546-562  trade_offer(p_id, p_items jsonb, p_gold) stores ANY jsonb (unbounded size and
--       shape, any item text) and any gold (only clamps negatives to 0). A hostile client can
--       post megabyte payloads or malformed offers that the partner's UI must parse.
--   F5  :520-534  trade_request(p_to, p_my_name, p_their_name) takes unbounded names and has no
--       rate limit; each open row blocks BOTH players from other trades ('already trading'),
--       so request spam is a griefing vector.
--   Also (cannot be fixed in SQL): settlement is CLIENT-SIDE (trade.ts header and SUPABASE.md:
--   "each client applies its own half"). Nothing here stops a modified client from receiving
--   the partner's half and not deducting its own. That is a design limit, stated in README.
--
-- ADDITIVE: two NEW public functions that validate, then call the untouched legacy functions.
begin;

create or replace function public.trade_request_checked(p_to uuid, p_my_name text, p_their_name text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare uid uuid := trustfix.require_user(); nmax int := trustfix.lim('trade_name_len_max');
begin
  if p_to is null then raise exception 'bad target'; end if;
  if coalesce(char_length(p_my_name), 0) > nmax or coalesce(char_length(p_their_name), 0) > nmax then raise exception 'name too long'; end if;
  if p_my_name ~ '[[:cntrl:]]' or p_their_name ~ '[[:cntrl:]]' then raise exception 'bad name'; end if;
  if not trustfix.rate_ok(uid, 'trade_req', 60, trustfix.lim('trade_req_per_min')) then raise exception 'too many requests'; end if;
  perform trustfix.log_event(uid, 'trade_req', null, null, null);
  return public.trade_request(p_to, p_my_name, p_their_name);
end $$;

create or replace function public.trade_offer_checked(p_id bigint, p_items jsonb, p_gold bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := trustfix.require_user();
  e jsonb; q text; n int := 0;
  qmax bigint := trustfix.lim('trade_qty_max');
begin
  if p_gold is null or p_gold < 0 or p_gold > trustfix.lim('trade_gold_max') then raise exception 'bad gold'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'bad items'; end if;
  if jsonb_array_length(p_items) > trustfix.lim('trade_items_max') then raise exception 'too many items'; end if;
  for e in select value from jsonb_array_elements(p_items) loop
    n := n + 1;
    if jsonb_typeof(e) <> 'object' then raise exception 'bad item line'; end if;
    if (e - 'item' - 'qty') <> '{}'::jsonb then raise exception 'bad item line'; end if;
    if jsonb_typeof(e -> 'item') <> 'string' or not trustfix.valid_item(e ->> 'item') then raise exception 'unknown item'; end if;
    if jsonb_typeof(e -> 'qty') <> 'number' then raise exception 'bad qty'; end if;
    q := e ->> 'qty';
    if q !~ '^[0-9]{1,10}$' or q::bigint < 1 or q::bigint > qmax then raise exception 'bad qty'; end if;
  end loop;
  perform trustfix.log_event(uid, 'trade_offer', null, n, p_gold);
  perform public.trade_offer(p_id, p_items, p_gold);
end $$;

revoke all on function public.trade_request_checked(uuid, text, text), public.trade_offer_checked(bigint, jsonb, bigint) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.trade_request_checked(uuid, text, text), public.trade_offer_checked(bigint, jsonb, bigint) from anon'; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function public.trade_request_checked(uuid, text, text), public.trade_offer_checked(bigint, jsonb, bigint) to authenticated'; end if;
end $$;

commit;
