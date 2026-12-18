-- Rolls back sql/20_exchange_checked.sql: drops only the five *_checked Exchange functions.
begin;
drop function if exists public.ge_deposit_gold_checked(bigint);
drop function if exists public.ge_withdraw_gold_checked(bigint);
drop function if exists public.ge_deposit_item_checked(text, bigint);
drop function if exists public.ge_withdraw_item_checked(text, bigint);
drop function if exists public.ge_place_order_checked(text, text, bigint, bigint);
commit;
