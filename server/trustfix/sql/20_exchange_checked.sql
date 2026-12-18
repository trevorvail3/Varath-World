-- server/trustfix/sql/20_exchange_checked.sql
-- NOT APPLIED TO PRODUCTION. Validated in an isolated local stub only (../VALIDATION.md).
--
-- Findings this addresses (line numbers: server/SUPABASE.md as of this commit):
--   F1  SUPABASE.md:253-259  ge_deposit_gold(amount) credits ANY positive bigint. The comment at
--       line 252 says "the trust boundary: client moves it locally too": the server never
--       checks the gold exists anywhere, so a modified client can mint Exchange gold.
--   F2  SUPABASE.md:272-278  ge_deposit_item(p_item, p_qty) credits any text id and any qty:
--       mints items, and lets arbitrary strings into ge_items / ge_orders / ge_trades.
--   F3  SUPABASE.md:293-372  ge_place_order accepts any p_item text, any price/qty, and an
--       unbounded number of open orders per user (book spam; no rate limit).
--
-- WHAT THIS CAN AND CANNOT DO (honest scope): the game keeps gold/items in the client's own
-- save (SUPABASE.md:252 and trade.ts header: "same trust model as the Grand Exchange"). The
-- server therefore CANNOT prove a deposit is backed by real holdings. These wrappers bound the
-- damage (shape, size, rate, rolling 24 h total, item ids must exist) and write an audit
-- ledger (trustfix.events) so forged inflow is detectable. Real prevention needs
-- server-authoritative saves; that is a design decision, not a SQL patch.
--
-- ADDITIVE: creates five NEW functions in public (the legacy functions are called, never
-- modified): ge_deposit_gold_checked, ge_withdraw_gold_checked, ge_deposit_item_checked,
-- ge_withdraw_item_checked, ge_place_order_checked. Legacy ge_* functions, tables, policies
-- are untouched. The legacy functions stay directly callable until 90_enforce_checked_only.sql.
begin;

create or replace function public.ge_deposit_gold_checked(amount bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := trustfix.require_user();
begin
  if amount is null or amount <= 0 or amount > trustfix.lim('ge_gold_call_max') then raise exception 'bad amount'; end if;
  if not trustfix.rate_ok(uid, 'ge_move', 60, trustfix.lim('ge_moves_per_min')) then raise exception 'too many requests'; end if;
  if coalesce((select sum(gold) from trustfix.events
                where user_id = uid and kind = 'ge_deposit_gold' and at > now() - interval '24 hours'), 0)
       + amount > trustfix.lim('ge_gold_deposit_24h') then
    raise exception 'daily deposit limit reached';
  end if;
  perform trustfix.log_event(uid, 'ge_deposit_gold', null, null, amount);
  perform trustfix.log_event(uid, 'ge_move', null, null, null);
  perform public.ge_deposit_gold(amount);
end $$;

create or replace function public.ge_withdraw_gold_checked(amount bigint)
returns bigint language plpgsql security definer set search_path = '' as $$
declare uid uuid := trustfix.require_user();
begin
  if amount is null or amount <= 0 or amount > trustfix.lim('ge_gold_call_max') then raise exception 'bad amount'; end if;
  if not trustfix.rate_ok(uid, 'ge_move', 60, trustfix.lim('ge_moves_per_min')) then raise exception 'too many requests'; end if;
  perform trustfix.log_event(uid, 'ge_withdraw_gold', null, null, amount);
  perform trustfix.log_event(uid, 'ge_move', null, null, null);
  return public.ge_withdraw_gold(amount);
end $$;

create or replace function public.ge_deposit_item_checked(p_item text, p_qty bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := trustfix.require_user();
begin
  if not trustfix.valid_item(p_item) then raise exception 'unknown item'; end if;
  if p_qty is null or p_qty <= 0 or p_qty > trustfix.lim('ge_item_call_max') then raise exception 'bad qty'; end if;
  if not trustfix.rate_ok(uid, 'ge_move', 60, trustfix.lim('ge_moves_per_min')) then raise exception 'too many requests'; end if;
  perform trustfix.log_event(uid, 'ge_deposit_item', p_item, p_qty, null);
  perform trustfix.log_event(uid, 'ge_move', null, null, null);
  perform public.ge_deposit_item(p_item, p_qty);
end $$;

create or replace function public.ge_withdraw_item_checked(p_item text, p_qty bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := trustfix.require_user();
begin
  if not trustfix.valid_item(p_item) then raise exception 'unknown item'; end if;
  if p_qty is null or p_qty <= 0 or p_qty > trustfix.lim('ge_item_call_max') then raise exception 'bad qty'; end if;
  if not trustfix.rate_ok(uid, 'ge_move', 60, trustfix.lim('ge_moves_per_min')) then raise exception 'too many requests'; end if;
  perform trustfix.log_event(uid, 'ge_withdraw_item', p_item, p_qty, null);
  perform trustfix.log_event(uid, 'ge_move', null, null, null);
  perform public.ge_withdraw_item(p_item, p_qty);
end $$;

create or replace function public.ge_place_order_checked(p_side text, p_item text, p_qty bigint, p_price bigint)
returns bigint language plpgsql security definer set search_path = '' as $$
declare uid uuid := trustfix.require_user();
begin
  if p_side is null or p_side not in ('buy','sell') then raise exception 'bad side'; end if;
  if not trustfix.valid_item(p_item) then raise exception 'unknown item'; end if;
  if p_qty is null or p_qty <= 0 or p_qty > trustfix.lim('ge_item_call_max') then raise exception 'bad qty'; end if;
  if p_price is null or p_price <= 0 or p_price > trustfix.lim('ge_price_max') then raise exception 'bad price'; end if;
  -- qty * price must stay inside bigint (legacy code multiplies them unguarded).
  if p_qty::numeric * p_price::numeric > 9000000000000000000::numeric then raise exception 'order too large'; end if;
  if not trustfix.rate_ok(uid, 'ge_order', 60, trustfix.lim('ge_orders_per_min')) then raise exception 'too many requests'; end if;
  if (select count(*) from public.ge_orders where user_id = uid and status = 'open') >= trustfix.lim('ge_open_orders_max') then
    raise exception 'too many open orders';
  end if;
  perform trustfix.log_event(uid, 'ge_order', p_item, p_qty, p_price);
  return public.ge_place_order(p_side, p_item, p_qty, p_price);
end $$;

-- Callable by signed-in players only. (Supabase default privileges would otherwise let anon execute.)
revoke all on function public.ge_deposit_gold_checked(bigint), public.ge_withdraw_gold_checked(bigint),
  public.ge_deposit_item_checked(text, bigint), public.ge_withdraw_item_checked(text, bigint),
  public.ge_place_order_checked(text, text, bigint, bigint) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.ge_deposit_gold_checked(bigint), public.ge_withdraw_gold_checked(bigint), public.ge_deposit_item_checked(text, bigint), public.ge_withdraw_item_checked(text, bigint), public.ge_place_order_checked(text, text, bigint, bigint) from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function public.ge_deposit_gold_checked(bigint), public.ge_withdraw_gold_checked(bigint), public.ge_deposit_item_checked(text, bigint), public.ge_withdraw_item_checked(text, bigint), public.ge_place_order_checked(text, text, bigint, bigint) to authenticated';
  end if;
end $$;

commit;
