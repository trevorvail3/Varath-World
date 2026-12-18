-- server/trustfix/sql/40_hiscore_guard.sql
-- NOT APPLIED TO PRODUCTION. Validated in an isolated local stub only (../VALIDATION.md).
--
-- Findings this addresses (server/SUPABASE.md):
--   F6  :46-56  world_hiscores insert/update policies check ONLY `auth.uid() = user_id`. Every
--       column (total_level, combat, play_ms, gold_earned, monsters_slain, name, skills json,
--       and the cosmetic __founder marker) is whatever the client says: a modified client can post
--       any score, a negative or absurd value, a giant json blob, or someone else's character
--       name. (Nothing in the schema ties `name` to world_names, :162-189.)
--
-- This is a BEFORE INSERT OR UPDATE trigger on public.world_hiscores. It needs NO client change:
-- the client already posts through PostgREST upsert (social.ts) and swallows failures, so a
-- rejected row simply does not reach the board.
--   * rejects out-of-range / inconsistent / oversized rows (limits live in trustfix.limits)
--   * rejects `name` not among the names the user has claimed in world_names (if they claimed any)
--   * bounds play_ms growth by elapsed wall-clock since the last accepted write (+slack)
--   * SANITISES (does not reject) __founder: forced to 0 unless world_entitlements says founder
--   * stamps updated_at = now() (the legacy client never sent it, so it was stale)
-- It does NOT make the board cheat-proof: a determined cheater can post plausible numbers.
--
-- ADDITIVE in objects (one new function in schema trustfix, one new trigger on world_hiscores);
-- BEHAVIOUR-CHANGING for writes to that one table, which is the intent. Existing rows are not
-- rewritten or revalidated.
begin;

create or replace function trustfix.guard_hiscore() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  k text; v jsonb; lvl numeric; sum_lvl numeric := 0; n_skill int := 0;
  allowed_skills text[] := array['mining','smithing','forestry','woodcraft','hunter','fishing','cooking','farming',
    'survivalist','herblore','construction','crafting','bounty','thieving','agility','vitality','edge','vigour','ward','draw','faith'];
  reserved text[] := array['__trail_laps','__duel_w','__duel_l','__duel_r','__total_xp','__pier_w','__pier_len','__pier_sp','__founder'];
  created timestamptz; elapsed_ms numeric; entitled boolean := false;
  claimed int; matches int;
begin
  -- identity-independent range checks
  if new.name is null or char_length(btrim(new.name)) < 1 or char_length(new.name) > trustfix.lim('hs_name_len_max') or new.name ~ '[[:cntrl:]]' then
    raise exception 'hiscore: bad name'; end if;
  if new.total_level < 0 or new.total_level > trustfix.lim('hs_total_level_max') then raise exception 'hiscore: total_level out of range'; end if;
  if new.combat < 0 or new.combat > trustfix.lim('hs_combat_max') then raise exception 'hiscore: combat out of range'; end if;
  if new.diaries < 0 or new.diaries > trustfix.lim('hs_diaries_max') then raise exception 'hiscore: diaries out of range'; end if;
  if new.monsters_slain < 0 or new.monsters_slain > trustfix.lim('hs_monsters_max') then raise exception 'hiscore: monsters_slain out of range'; end if;
  if new.gold_earned < 0 or new.gold_earned > trustfix.lim('hs_gold_max') then raise exception 'hiscore: gold_earned out of range'; end if;
  if new.play_ms < 0 then raise exception 'hiscore: play_ms out of range'; end if;

  -- skills json: object, bounded size, known keys only, numeric values in range
  if new.skills is null or jsonb_typeof(new.skills) <> 'object' then raise exception 'hiscore: skills must be an object'; end if;
  if octet_length(new.skills::text) > trustfix.lim('hs_skills_bytes_max') then raise exception 'hiscore: skills too large'; end if;
  for k, v in select key, value from jsonb_each(new.skills) loop
    if jsonb_typeof(v) <> 'number' then raise exception 'hiscore: skills value not a number (%)', k; end if;
    lvl := (v #>> '{}')::numeric;
    if k = any (allowed_skills) then
      if lvl <> floor(lvl) or lvl < 0 or lvl > 100 then raise exception 'hiscore: skill level out of range (%)', k; end if;
      sum_lvl := sum_lvl + lvl; n_skill := n_skill + 1;
    elsif k = any (reserved) then
      if k = '__total_xp' and (lvl < 0 or lvl > trustfix.lim('hs_total_xp_max')) then raise exception 'hiscore: __total_xp out of range'; end if;
      if k = '__founder' and lvl not in (0, 1) then raise exception 'hiscore: __founder must be 0 or 1'; end if;
      if k not in ('__total_xp','__founder') and (lvl < 0 or lvl > 1000000000) then raise exception 'hiscore: % out of range', k; end if;
    else
      raise exception 'hiscore: unknown skills key (%)', k;
    end if;
  end loop;
  -- when skill levels are present, the total must be their sum (the client computes it that way)
  if n_skill > 0 and sum_lvl <> new.total_level then raise exception 'hiscore: total_level does not match skills'; end if;

  -- name must be one the account has claimed in world_names (when it has claimed any)
  if trustfix.lim('hs_require_name_match') = 1 and to_regclass('public.world_names') is not null then
    execute 'select count(*), count(*) filter (where name = lower(btrim($2))) from public.world_names where user_id = $1'
      into claimed, matches using new.user_id, new.name;
    if claimed > 0 and matches = 0 then raise exception 'hiscore: name is not one this account has claimed'; end if;
  end if;

  -- play time cannot grow faster than the clock
  if tg_op = 'UPDATE' then
    elapsed_ms := extract(epoch from (now() - old.updated_at)) * 1000;
    if new.play_ms - old.play_ms > elapsed_ms + trustfix.lim('hs_playms_slack_ms') then raise exception 'hiscore: play_ms grew faster than real time'; end if;
  else
    select created_at into created from auth.users where id = new.user_id;
    if created is not null and new.play_ms > extract(epoch from (now() - created)) * 1000 + trustfix.lim('hs_playms_slack_ms') then
      raise exception 'hiscore: play_ms exceeds the account age'; end if;
  end if;

  -- cosmetic founder marker: only the entitlement table may set it (sanitise, do not reject)
  if coalesce((new.skills ->> '__founder')::numeric, 0) > 0 then
    if to_regclass('public.world_entitlements') is not null then
      execute 'select coalesce(bool_or(founder), false) from public.world_entitlements where user_id = $1' into entitled using new.user_id;
    end if;
    if not entitled then new.skills := jsonb_set(new.skills, '{__founder}', '0'::jsonb); end if;
  end if;

  new.updated_at := now();
  return new;
end $$;

revoke all on function trustfix.guard_hiscore() from public;

drop trigger if exists tf_guard_hiscore on public.world_hiscores;
create trigger tf_guard_hiscore before insert or update on public.world_hiscores
  for each row execute function trustfix.guard_hiscore();

commit;
