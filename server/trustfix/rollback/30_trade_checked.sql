-- Rolls back sql/30_trade_checked.sql: drops only the two *_checked trade functions.
begin;
drop function if exists public.trade_request_checked(uuid, text, text);
drop function if exists public.trade_offer_checked(bigint, jsonb, bigint);
commit;
