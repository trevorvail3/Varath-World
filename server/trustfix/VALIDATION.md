# Isolated validation of the trust-fix SQL

**NOT APPLIED TO PRODUCTION. NOT RUN AGAINST SUPABASE.** Everything below ran in an in-process PostgreSQL (PGlite, WebAssembly)
inside the sandbox. No network connection to Supabase was attempted (the hosts are proxy-blocked and were not bypassed).

## What this validation proves, and what it does not

**Proves (for this SQL, on this engine):** the migrations apply cleanly on top of the repo's own baseline SQL (`server/ops.sql`
plus every ```` ```sql ```` block of `server/SUPABASE.md` plus the `world_entitlements` block of `server/FOUNDER.md`, executed
verbatim); applying twice changes nothing; no pre-existing catalog entry (table, column, constraint, index, policy, trigger,
function, ACL, owner, RLS flag) is changed or removed by the core set; every rollback restores a catalog snapshot that is
byte-identical to the baseline; apply, rollback, apply round-trips; valid writes pass; the listed invalid/cheating writes are
rejected; RLS and EXECUTE privileges stop cross-user and anonymous access in the stub; the three baseline weaknesses (F1, F2, F6)
are reproduced before the migration and rejected after it.

**Does NOT prove:**
* **Supabase production behaviour.** The stub is a hand-written imitation of `auth.users`, `auth.uid()`, the roles
  `anon/authenticated/service_role` and Supabase's default privileges, written from general knowledge of Supabase's public documentation
  and unverified against this project. Real Supabase has managed roles (`postgres`, `supabase_admin`, `authenticator`),
  `supautils` restrictions on some statements, extensions, event triggers, PostgREST's `request.jwt.claims` handling, exposed-schema
  settings, and a different PostgreSQL major version. PGlite here reports PostgreSQL 19 (preview); Supabase runs another version.
* **Real JWTs / PostgREST.** `auth.uid()` was driven by `set_config('request.jwt.claims', ...)`. The real request path
  (token verification, role switch by `authenticator`, `Prefer` headers, the upsert `on_conflict` path via HTTP) was not exercised.
  The hiscore upsert was exercised as SQL `insert ... on conflict do update`, which fires the same triggers.
* **Idle and Hearthkeep.** Their schemas are not in this repository. `idle_stub_saves` and `hearthkeep_stub_saves` are invented stand-ins
  that show the migrations leave unrelated tables and policies byte-identical. They do not show that the real games do not
  use `trades`, `friendships`, `duel_msgs`, `bug_reports` or `telemetry`. That is owner checklist item C-9.
* **Concurrency and load.** One connection, sequential statements. Row-lock behaviour of the legacy matching loop under contention,
  `trustfix.events` growth, and rate-limit accuracy under parallel requests were not tested.
* **Client behaviour.** No client was changed or run against this SQL. The legacy client is unaffected by files 10-50 (new objects only,
  plus the hiscore trigger); file 90 would break it by design.
* **The psql manifests.** `99_apply_all.sql` and `99_rollback_all.sql` use `\ir`; the harness reads the same lists and runs the same
  files in the same order, but `psql` itself was not run (no server to connect to).

## Environment and commands

```
PGlite 0.6.3 installed OUTSIDE the repo (scratch dir, not added to package.json):
  mkdir -p <scratch>/pg && cd <scratch>/pg && npm init -y && npm i @electric-sql/pglite
Regenerate the item allow-list (deterministic):
  npx tsx server/trustfix/gen-seed.ts          # wrote sql/11_seed_items.sql with 710 ids
Run the validation (exit 0 = all assertions pass; output is deterministic, two runs diff-identical):
  PGLITE=<scratch>/pg/node_modules/@electric-sql/pglite/dist/index.js node server/trustfix/test/run-validation.mjs
```

`which postgres pg_ctl initdb` found nothing (only the `psql` client exists), hence PGlite.

## Transcript (verbatim output of the command above; `RESULT: 146 passed, 0 failed`)

```
== 0. Environment ==
PostgreSQL 19.0 (PGlite 0.6.3) on wasm32-unknown-emscripten, compiled by emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 6.0.13 (e13ee988ce3d87a738dd8f3661d02223308c412a), 32-bit
  PASS  stub schema loaded, 3 stub users

== 1. Baseline: ops.sql + every ```sql block of SUPABASE.md + the world_entitlements block of FOUNDER.md, VERBATIM ==
  applied ops.sql + 10 SUPABASE.md blocks + 1 FOUNDER.md block
  PASS  F1 reproduced on BASELINE: legacy ge_deposit_gold(1e12) credits gold nobody proved exists
  PASS  F2 reproduced on BASELINE: legacy ge_deposit_item accepts an item id that does not exist
  PASS  F6 reproduced on BASELINE: hiscore row with total_level 99999, combat 500, play_ms -5 is accepted
  baseline catalog snapshot: 314 lines

== 2. Apply core migrations (10, 11, 20, 30, 40, 50) via the 99_apply_all.sql manifest ==
  apply sql/10_foundation.sql
  apply sql/11_seed_items.sql
  apply sql/20_exchange_checked.sql
  apply sql/30_trade_checked.sql
  apply sql/40_hiscore_guard.sql
  apply sql/50_world_inbox.sql
  PASS  no pre-existing catalog line changed or removed (additive)
  new objects OUTSIDE schema trustfix:
    + fn|public.ge_deposit_gold_checked(amount bigint)|owner=postgres_sim|secdef=true|cfg={"search_path=\"\""}
    + fn|public.ge_deposit_item_checked(p_item text, p_qty bigint)|owner=postgres_sim|secdef=true|cfg={"search_path=\"\""}
    + fn|public.ge_place_order_checked(p_side text, p_item text, p_qty bigint, p_price bigint)|owner=postgres_sim|secdef=true|cfg={"search_path=\"\""}
    + fn|public.ge_withdraw_gold_checked(amount bigint)|owner=postgres_sim|secdef=true|cfg={"search_path=\"\""}
    + fn|public.ge_withdraw_item_checked(p_item text, p_qty bigint)|owner=postgres_sim|secdef=true|cfg={"search_path=\"\""}
    + fn|public.trade_offer_checked(p_id bigint, p_items jsonb, p_gold bigint)|owner=postgres_sim|secdef=true|cfg={"search_path=\"\""}
    + fn|public.trade_request_checked(p_to uuid, p_my_name text, p_their_name text)|owner=postgres_sim|secdef=true|cfg={"search_path=\"\""}
    + fn|public.world_inbox(p_duel_after bigint, p_chat_after bigint)|owner=postgres_sim|secdef=false|cfg={"search_path=\"\""}
  new trigger: trg|CREATE TRIGGER tf_guard_hiscore BEFORE INSERT OR UPDATE ON public.world_hiscores FOR EACH ROW EXECUTE FUNCTION trustfix.guard_hiscore()
  PASS  outside trustfix only: 8 new public functions (7 *_checked wrappers + world_inbox) and 1 new trigger on public.world_hiscores
  PASS  Idle/Hearthkeep stand-in tables and policies byte-identical
  PASS  auth schema untouched
  PASS  existing data unchanged (row fingerprints)
  PASS  static lint: every public.* reference is a World object (25 distinct) 

== 3. Idempotency: apply core a second time ==
  PASS  second apply changes nothing in the catalog
  PASS  second apply keeps a tuned limit (on conflict do nothing)

== 4. Exchange: positive tests ==
  PASS  A deposits 10,000 gold via ge_deposit_gold_checked
  PASS  A deposits 5 gold_bar via ge_deposit_item_checked
  PASS  A places SELL 5 gold_bar @ 100 via ge_place_order_checked
  PASS  B deposits 1,000 gold
  PASS  B places BUY 3 gold_bar @ 120 (matches at the resting 100)
  PASS  B holds 3 gold_bar and 1000-300=700... plus refund of spread: 1000-360+60=700
  PASS  A wallet 5,000 baseline + 10,000 + 300 proceeds = 15,300
  PASS  A withdraws 300 via ge_withdraw_gold_checked
  PASS  events ledger recorded the calls (owner view)

== 5. Exchange: negative tests ==
  PASS  deposit 0
  PASS  deposit negative
  PASS  deposit NULL
  PASS  deposit 1e12 (over per-call max)
  PASS  deposit item: unknown id
  PASS  deposit item: injection-shaped id
  PASS  deposit item: 600-char id
  PASS  deposit item: qty 0
  PASS  deposit item: qty over max
  PASS  order: bad side
  PASS  order: price 0
  PASS  order: unknown item
  PASS  order: price over the per-unit max
  PASS  order: qty*price over bigint (3e12 x 3e12 > 9e18)
  PASS  withdraw more gold than the Exchange holds (legacy rule still applies)
  PASS  rolling 24 h deposit cap enforced (10,000 checked deposits in the ledger; +15,000 > 20,000)
  PASS  deposit 2 more gold_bar (A already holds 1 partially filled open sell order; cap is 2)
  PASS  second open order allowed
  PASS  third open order refused (cap 2)
  PASS  C move 1/2
  PASS  C move 2/2
  PASS  C move 3 refused (rate limit)
  PASS  order with insufficient gold fails
  PASS  failed call left NO ledger row (atomic)

== 6. Exchange: RLS / privilege tests ==
  PASS  B cannot see A's ge_wallet row (RLS)
  PASS  B sees only own wallet
  PASS  authenticated cannot read trustfix.events
  PASS  authenticated cannot read trustfix.limits
  PASS  authenticated cannot call trustfix.lim()
  PASS  anon cannot execute ge_deposit_gold_checked
  PASS  anon cannot execute world_inbox
  PASS  anon cannot read trustfix
  PASS  authenticated CAN execute ge_deposit_gold_checked
  LEGACY BYPASS (before phase B):
  PASS  a modified client can STILL call legacy ge_deposit_gold(1e12) directly (documented gap; closed only by file 90)

== 7. Trade: positive tests ==
  PASS  A requests trade with B, row created
  PASS  B accepts via legacy trade_respond
  PASS  A offers 2 items + 50 gold (valid shape)
  PASS  B offers empty + 0 gold
  PASS  A confirms at current rev
  PASS  B confirms -> settled

== 8. Trade: negative tests ==
  PASS  29 offer lines (inventory is 28)
  PASS  unknown item in offer
  PASS  qty 0
  PASS  qty negative
  PASS  qty fractional
  PASS  qty as string
  PASS  qty over per-line max
  PASS  extra key in a line
  PASS  items is an object, not an array
  PASS  items is JSON null
  PASS  negative gold
  PASS  gold over max
  PASS  C cannot offer on A/B's trade (legacy 'not your trade' via wrapper)
  PASS  C cannot read A/B's trade row (RLS)
  PASS  trade_request: 41-char name
  PASS  trade_request: control character in name
  PASS  trade_request: NULL target
  PASS  anon cannot call trade_offer_checked
  PASS  trade_request 1/1
  PASS  trade_request 2nd within a minute refused

== 9. Hiscores: positive tests ==
  PASS  A inserts a valid row (all 21 skills at 10, reserved keys, name claimed in world_names)
  PASS  A updates upward (level 11, play_ms +1 min within slack)
  PASS  trigger stamped updated_at (client never sends it)
  PASS  a level DROP is accepted (new character / save rollback is legitimate)

== 10. Hiscores: negative tests ==
  PASS  total_level 99999
  PASS  total_level negative
  PASS  combat 500
  PASS  play_ms negative
  PASS  gold_earned 1e18
  PASS  monsters_slain 1.5e9
  PASS  unknown skills key
  PASS  skill level 500
  PASS  total_level inconsistent with skills
  PASS  skills not an object
  PASS  skills value a string
  PASS  skills json 10 KB of padding
  PASS  __total_xp 1e12
  PASS  name with a control character
  PASS  name 41 chars
  PASS  name that is not one A claimed (impersonating Brenna, claimed by B)
  PASS  play_ms +10 days in one write (account is 30 days old, last write seconds ago)
  PASS  NEW row claiming 5 h of play on a 1-hour-old account
  PASS  insert a row for ANOTHER user (RLS with check)
  PASS  A cannot update B's row: no rows visible
  founder marker (sanitise, not reject):
  PASS  __founder forced to 0 for a non-entitled user
  PASS  __founder kept for an entitled user
  PASS  __founder = 5
  legacy-row leniency:
  PASS  first write after a 10-day gap may add up to 10 days of play_ms

== 11. world_inbox ==
  PASS  inbox.trade == direct trades query
  PASS  inbox.duel == direct duel_msgs query (same ids, same order)
  PASS  inbox.chat == direct world_chat query (same ids)
  PASS  inbox.friends == direct friendships query
  PASS  duel_head is the max id
  PASS  p_duel_after filters (id > cursor)
  PASS  C sees NO trade and NO friendships of A/B (invoker RLS)
  PASS  anon refused
  PASS  world_inbox is SECURITY INVOKER (not definer)
  PASS  each *_checked / guard function is SECURITY DEFINER with search_path pinned to ''

== 12. Optional 60: ops hardening (separate from core) ==
  PASS  60 is idempotent (second run no error)
  PASS  anon files a normal bug report (user_id null)
  PASS  anon files a report AS another user
  PASS  signed-in A files a report as A
  PASS  signed-in A files a report as B
  PASS  20 KB description now refused
  PASS  telemetry kind 100 chars refused
  PASS  normal telemetry ping accepted
  PASS  legacy 20 KB bug report row survives (constraint NOT VALID)
  PASS  legacy permissive policies untouched
  PASS  after rollback 60 a spoofed user_id insert is accepted again (baseline behaviour)

== 13. Optional 90: enforcement (phase B) ==
  PASS  90 is idempotent (acl backup not overwritten on rerun)
  PASS  legacy ge_deposit_gold now refused for authenticated
  PASS  legacy ge_deposit_item now refused
  PASS  legacy ge_place_order now refused
  PASS  legacy trade_offer now refused
  PASS  checked deposit still works (definer calls the legacy function as owner)
  PASS  untouched legacy ge_cancel_order still callable (error is the business rule, not permission)
  PASS  ge_cancel_order reachable (business error, not permission)
  PASS  legacy refused for anon too
  PASS  rollback 90 restores every function ACL exactly (catalog identical to before 90, acl_backup gone)
  PASS  legacy ge_deposit_gold callable again after rollback 90

== 14. Rollback everything (99_rollback_all.sql manifest), twice ==
  rollback rollback/90_enforce_checked_only.sql
  rollback rollback/60_optional_ops_hardening.sql
  rollback rollback/50_world_inbox.sql
  rollback rollback/40_hiscore_guard.sql
  rollback rollback/30_trade_checked.sql
  rollback rollback/20_exchange_checked.sql
  rollback rollback/11_seed_items.sql
  rollback rollback/10_foundation.sql
  PASS  catalog after full rollback == baseline catalog (byte-identical snapshot)
  PASS  trustfix schema gone
  PASS  legacy flows still work after rollback
  PASS  Idle/Hearthkeep stand-in rows unchanged

== 15. Re-apply after rollback (round trip) ==
  PASS  apply -> rollback -> apply yields the same catalog as the first apply

RESULT: 146 passed, 0 failed
```

## Reading the transcript

* Section 1 is the **before** picture: the legacy functions and the legacy hiscore table accept the abusive inputs (F1, F2, F6 reproduced).
* Section 2 is the additive proof: no catalog line removed or changed; the only objects outside schema `trustfix` are 8 new `public` functions
  and 1 trigger on `world_hiscores`; a static lint shows every `public.*` name referenced is a Varath World object.
* Sections 4-11 are the positive and negative tests per surface. Each negative asserts the specific error text, so a test cannot pass
  for the wrong reason (for example, a permission error where a validation error is expected).
* Section 6 documents the honest gap: until file 90 runs, a modified client can still call the legacy function directly.
* Sections 12-13 cover the two optional files separately, including the exact-ACL restore on rollback of 90.
* Sections 14-15 prove rollback and round-trip.

## Problems found and fixed while validating (kept for honesty)

* The hiscore guard first ran the account-age check on every upsert; a legitimate update path also fires the BEFORE INSERT trigger
  (`on conflict do update`), so the account-age rule applies to every client write, not only to new rows. That is correct for real accounts
  (older than their play time) and the tests backdate the stub users to reflect it.
* An early expectation that a rollback restores byte-identical ACL text failed because PostgreSQL re-orders ACL items after REVOKE/GRANT;
  the snapshot now compares sorted ACL items (semantically identical).
* Two test fixtures used item ids that do not exist in the registry (`coal`); the allow-list correctly refused them.
