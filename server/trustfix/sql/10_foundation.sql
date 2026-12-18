-- server/trustfix/sql/10_foundation.sql
-- NOT APPLIED TO PRODUCTION. Prepared and validated in an isolated local stub only
-- (see ../VALIDATION.md). Production application needs a new explicit owner go (D-023, D-029).
--
-- Creates ONLY new objects, all inside a NEW schema `trustfix`, which PostgREST does not
-- expose by default (Supabase exposes `public` and `graphql_public` only; REPORTED/UNVERIFIED
-- for this project: confirm under Dashboard > Settings > API > Exposed schemas).
-- Touches NO existing object. Idempotent: safe to run twice.
--
-- Objects created:
--   schema trustfix
--   table  trustfix.limits      (tunable ceilings; PLACEHOLDER defaults, see README)
--   table  trustfix.item_allow  (item ids the game defines; seeded by 11_seed_items.sql)
--   table  trustfix.events      (audit + rate-limit ledger written by the *_checked functions)
--   func   trustfix.lim, require_user, valid_item, rate_ok, log_event, prune_events
begin;

create schema if not exists trustfix;
revoke all on schema trustfix from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon')          then execute 'revoke all on schema trustfix from anon'; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then execute 'revoke all on schema trustfix from authenticated'; end if;
end $$;

create table if not exists trustfix.limits (
  key  text primary key,
  val  bigint not null,
  note text
);

create table if not exists trustfix.item_allow (
  item text primary key check (item ~ '^[a-z0-9_]{1,40}$')
);

create table if not exists trustfix.events (
  id      bigint generated always as identity primary key,
  user_id uuid not null,
  at      timestamptz not null default now(),
  kind    text not null,
  item    text,
  qty     bigint,
  gold    bigint
);
create index if not exists events_user_kind_at on trustfix.events (user_id, kind, at desc);

-- Defence in depth: RLS on with NO policies = no access for anon/authenticated even if a grant leaks.
alter table trustfix.limits     enable row level security;
alter table trustfix.item_allow enable row level security;
alter table trustfix.events     enable row level security;
revoke all on all tables in schema trustfix from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon')          then execute 'revoke all on all tables in schema trustfix from anon'; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then execute 'revoke all on all tables in schema trustfix from authenticated'; end if;
end $$;

-- PLACEHOLDER defaults. Generous ceilings that stop absurd/overflow values; they are NOT tuned
-- anti-cheat thresholds and need an economy review before production (README "Limits").
insert into trustfix.limits (key, val, note) values
  ('ge_gold_call_max',      2147483647, 'max gold in one deposit/withdraw call'),
  ('ge_item_call_max',      2147483647, 'max item qty in one deposit/withdraw/order call'),
  ('ge_price_max',          2147483647, 'max price per unit on an order'),
  ('ge_open_orders_max',    100,        'open orders one user may hold'),
  ('ge_orders_per_min',     20,         'order placements per user per minute'),
  ('ge_moves_per_min',      30,         'deposit/withdraw calls per user per minute'),
  ('ge_gold_deposit_24h',   2000000000, 'rolling 24 h gold deposit total per user'),
  ('trade_items_max',       28,         'max entries in one trade offer (inventory is 28 slots)'),
  ('trade_gold_max',        2147483647, 'max gold in one trade offer'),
  ('trade_qty_max',         2147483647, 'max qty of one item line in a trade offer'),
  ('trade_req_per_min',     6,          'trade requests per user per minute'),
  ('trade_name_len_max',    40,         'max length of the names passed to trade_request'),
  ('hs_total_level_max',    2100,       '21 skills x LEVEL_CAP 100 (src/content/xpCurve.ts)'),
  ('hs_combat_max',        100,         'combat formula maximum: (100+100)/4 + max(50,50,50)'),
  ('hs_diaries_max',        64,         'generous ceiling (content has 9 diaries)'),
  ('hs_monsters_max',       1000000000, 'sanity ceiling'),
  ('hs_gold_max',           1000000000000000, 'sanity ceiling (1e15)'),
  ('hs_total_xp_max',       2100000000, '21 skills x XP_CAP 100,000,000'),
  ('hs_skills_bytes_max',   2048,       'max size of the skills json'),
  ('hs_playms_slack_ms',    120000,     'play_ms may exceed elapsed wall-clock by this much'),
  ('hs_name_len_max',       40,         'max character name length'),
  ('hs_require_name_match', 1,          '1 = if the user has claimed names in world_names, the board name must be one of them')
on conflict (key) do nothing;

create or replace function trustfix.lim(p_key text) returns bigint
language plpgsql stable security definer set search_path = '' as $$
declare v bigint;
begin
  select val into v from trustfix.limits where key = p_key;
  if v is null then raise exception 'trustfix: unknown limit %', p_key; end if;  -- never a silent default
  return v;
end $$;

create or replace function trustfix.require_user() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in'; end if;
  return uid;
end $$;

create or replace function trustfix.valid_item(p_item text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_item is not null and exists (select 1 from trustfix.item_allow where item = p_item);
$$;

-- true when the user has made fewer than p_max events of p_kind in the last p_seconds.
create or replace function trustfix.rate_ok(p_uid uuid, p_kind text, p_seconds int, p_max bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select count(*) from trustfix.events
           where user_id = p_uid and kind = p_kind
             and at > now() - make_interval(secs => p_seconds)) < p_max;
$$;

create or replace function trustfix.log_event(p_uid uuid, p_kind text, p_item text, p_qty bigint, p_gold bigint) returns void
language sql security definer set search_path = '' as $$
  insert into trustfix.events(user_id, kind, item, qty, gold) values (p_uid, p_kind, p_item, p_qty, p_gold);
$$;

-- Manual housekeeping (no pg_cron assumed): select trustfix.prune_events(interval '30 days');
create or replace function trustfix.prune_events(p_older interval) returns bigint
language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  delete from trustfix.events where at < now() - p_older;
  get diagnostics n = row_count;
  return n;
end $$;

-- Helper functions are internal: nobody but the owner (and the definer wrappers) may call them.
revoke all on function trustfix.lim(text), trustfix.require_user(), trustfix.valid_item(text),
  trustfix.rate_ok(uuid, text, int, bigint), trustfix.log_event(uuid, text, text, bigint, bigint),
  trustfix.prune_events(interval) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all functions in schema trustfix from anon'; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on all functions in schema trustfix from authenticated'; end if;
end $$;

commit;
