---
title: Supabase boundary and owner checklist
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Supabase boundary (Varath World)

**Evidence class: repository only.** Nothing here was checked against the live project. The sandbox cannot reach Supabase (hosts are proxy-blocked and no bypass was attempted); no dashboard access exists. **Plan tier, backups, recovery, region, usage, pause behaviour, auth settings, who has access: all UNKNOWN. Nothing is assumed.** Statements about Supabase's own products are labelled *reported* (from the research log, unverified for this project).

Authority: owner directive 2026-12-18C §5, D-023, D-029 (retain Supabase, zero added spend, trust-fix SQL prepared and validated in isolation only, never applied to production).

## 1. What the game uses (from the client source and `server/*.md|sql`)

Project URL and publishable key are hard-coded in `src/client/supabase.ts` (public by design; the secret `service_role` key is never used by the game). The project ref is `iutyspbplhhamedhmvzu` (it ships in every request). There is **no** Realtime, Storage, Edge Function or websocket use (`grep` of `src/`): the game is plain PostgREST plus GoTrue, polled (`NETWORK_INVENTORY.md`).

### Auth (GoTrue `/auth/v1`)
`token?grant_type=password` (sign in), `signup`, `token?grant_type=refresh_token`, `user`, `recover?redirect_to=...`. Email and password only; no OAuth provider is referenced. The session is stored in `localStorage` under a key **shared by all three games**, stamped with the project ref (`PROJECT_REF`); a session from another project is discarded. The reset-password flow depends on the dashboard's **Site URL and redirect allow-list** (unverified).

### Tables (RLS as written in the repo SQL; whether that SQL was actually run is unknown)
| Table | Defined in | Client file | Who may read | Who may write | Notes |
|---|---|---|---|---|---|
| `world_saves` | SUPABASE.md:69-99 | cloudSave.ts | own row | own row (insert/update/delete) | Client-authored jsonb; the real character |
| `world_hiscores` | :18-56 | social.ts | everyone | own row, **any values** | Forgeable (F6) |
| `world_presence` | :114-142 | presence.ts | everyone | own row | position + look + gear |
| `world_names` | :162-187 | nameRegistry.ts | everyone | claim/release own | primary key = uniqueness |
| `world_chat` | :457-476 | chat.ts | everyone (RLS `using (true)`) | insert as self, 1-200 chars | no rate limit |
| `friendships` | :419-450 | friends.ts | parties | requester inserts, addressee updates, either deletes | generic table name |
| `trades` | :491-518 | trade.ts, hud.ts | parties | **only through the `trade_*` RPCs** | generic table name |
| `duel_msgs` | :623-641 | duel.ts | any signed-in | any signed-in insert | append-only bus, any payload |
| `ge_wallet`, `ge_items` | :202-211 | exchange.ts | own rows | **only through `ge_*` RPCs** | escrow balances |
| `ge_orders`, `ge_trades` | :212-233 | exchange.ts | **everyone, including user ids** | RPCs only | F8 |
| `world_entitlements` | FOUNDER.md | founder.ts | own row | service_role only | **Only if the Founder SQL was run**; no Stripe wiring exists in this repo |
| `bug_reports` | ops.sql:12-28 | ops.ts | nobody (dashboard only) | anon + authenticated, `with check (true)` | F7 |
| `telemetry` | ops.sql:30-45 | ops.ts | nobody (dashboard only) | anon + authenticated, `with check (true)` | F7 |

### RPCs (all `security definer`, `search_path = public`)
`ge_deposit_gold`, `ge_withdraw_gold`, `ge_deposit_item`, `ge_withdraw_item`, `ge_place_order`, `ge_cancel_order` (SUPABASE.md:253-395); `trade_request`, `trade_respond`, `trade_offer`, `trade_confirm`, `trade_cancel`, `trade_ack` (:520-601). All called as `POST /rest/v1/rpc/<name>` from `exchange.ts` / `trade.ts`.

### Degradation (what the game does when the project is unreachable or paused)
Offline character: no Supabase calls at all (D-009). Signed-in: sign-in fails with a named host message; cloud save/load fail (`loadCloud` returns a typed failure `offline`/`signin`/`refused` rather than an empty save; how `main.ts` reacts was not re-verified here); Exchange, trade, duel, chat, presence, friends and hiscores stop. Telemetry and bug reports fail silently (clipboard fallback). **A paused Free project (reported: pauses after about 7 days of low activity, RESEARCH_LOG R3) would remove sign-in for all three games at once.**

## 2. What is shared with Varath Idle and Hearthkeep (repo evidence)

* One Supabase project and one `auth.users` for all three (README.md:31; GOVERNANCE §2a; `supabase.ts` comments: "`SESSION_KEY` is SHARED across the three games deliberately").
* One session store key, with a project-ref stamp; "one account everywhere" silently breaks in whichever game lacks the stamp.
* The studio origin proxies `/world`, `/hearthkeep`, `/varath` under one host via the separate `ivstudios` repo (README.md:39-49; not in this repo).
* **Owner record (private; kept in the private Vault, not in this public repo):** a private repository is the authoritative source of the shared DDL and prefix registry; some World tables are unprefixed (a known naming issue). Unverified against the dashboard; the dashboard wins.
* Unknown from this repo: which tables Idle and Hearthkeep own; whether either reads or writes `trades`, `friendships`, `duel_msgs`, `bug_reports`, `telemetry` (generic names); whether their RLS or functions depend on anything in `public` that the trust-fix package touches. The package was designed so it touches only Varath World names and leaves everything else byte-identical (`server/trustfix/README.md`, proven on a stub only).

## 3. What is known about plan, backups and recovery

**Nothing verified.** Evidence available is secondary: Free projects pause after about 7 days of low activity and have no automatic backups (RESEARCH_LOG R3, from Supabase's public pages, **reported, not confirmed for this project**). The owner's private records include a past data-loss incident that is direct evidence that no usable data backup existed then (details kept in the private Vault). No backup, export, dump or restore procedure for DATA exists in this repo. `server/SUPABASE.md` is a setup script, not a record of what is deployed. Therefore:

* Treat the project as **having no backup** until the owner answers C-2 and C-3.
* Before any production schema change a verified, restorable export is required (README of the trust-fix package, step 2).
* Cloud saves are the only copy of a signed-in character on a new device; the local device copy is the other.

## 4. Production boundaries in force (do not cross without a new explicit owner go)

No SQL applied to the project (trust-fix included); no schema or RLS change; no plan change or any spend (no upgrade, add-on, PITR, new project on a paid org); no creation of a new Supabase project (even free) without the owner's say; no destructive operation on saves; no rotation of keys; no change to Site URL or redirect list; no use of the secret/service key by any session. This session used none of them.

## 5. ONE consolidated owner checklist (exact dashboard facts needed)

Dashboard paths are from general knowledge of the Supabase dashboard and may have moved; if a path is missing, search the dashboard for the item name. Answer inline; screenshots with emails, keys and project secrets blurred are fine. **Never paste the secret/service_role key, the database password or the JWT secret.**

| # | Fact needed | Where to look | Why it matters |
|---|---|---|---|
| C-1 | **Organization and project:** which org owns project ref `iutyspbplhhamedhmvzu`; is it the project all three games use; any other project for any of them | Dashboard > project list; Project Settings > General | confirms the single point of failure; August repoint history |
| C-2 | **Plan tier** of that organization (Free / Pro / Team / other), spend cap on or off, and the next billing date if any | Organization > Billing | Free pauses and has no daily backups (reported); drives the largest operational risk |
| C-3 | **Backups and recovery:** do Database > Backups show any daily backups (how many, newest date)? Is Point-in-Time Recovery enabled? Do you hold any manual export (`pg_dump`, CSV) and when was it taken? | Project > Database > Backups | decides whether any production change is safe at all |
| C-4 | **Pause behaviour:** current status (active/paused), any pause warning email, date of the last pause or restore | Project home banner; email from Supabase | a pause removes sign-in for all three games |
| C-5 | **Region** and database size | Project Settings > General / Infrastructure | latency for players; compute and size limits |
| C-6 | **Usage this month:** database size, egress/bandwidth, monthly active users, API requests, storage; and the Free/plan quota next to each | Organization > Usage (and Project > Reports) | the poll rate (0.3 to 1.4 req/s per active client) vs quota; storage exhaustion by `bug_reports`/`duel_msgs` |
| C-7 | **What is actually deployed:** run `server/trustfix/owner-inventory.sql` (read-only, one query, one result cell) in the SQL Editor and paste the result | Project > SQL Editor | lists tables, RLS flags, policies, triggers, function owners, `body_md5` of every public function (compare with the repo), extensions, auth user COUNT. Reads no row contents |
| C-8 | **Exposed schemas and API settings:** which schemas are exposed (expect `public`, `graphql_public`); is the Data API on; max rows | Project Settings > API (Data API) | the trust-fix `trustfix` schema must NOT be exposed; confirms nothing else is reachable |
| C-9 | **Shared-project consumers and schema authority:** every app/repo using this project (Varath Idle, Hearthkeep, `ivstudios`, others); whether Idle or Hearthkeep read or write `trades`, `friendships`, `duel_msgs`, `bug_reports`, `telemetry`; whether `ivstudios/supabase/schema/30-33` equals `server/SUPABASE.md`; whether the planned prefix rename of `ge_*`/`friendships`/`trades`/`duel_msgs` has happened or is scheduled; permission to attach `ivstudios` read-only for a schema diff | your repos; Idle and Hearthkeep clients; `ivstudios/supabase/RUNBOOK.md` | the only way to prove trust-fix does not affect them; `bug_reports`/`telemetry` are studio-wide (file 60 hits every game); a rename invalidates object names |
| C-10 | **Auth settings:** email provider enabled; "Confirm email" on or off; sign-ups enabled; other providers enabled; Site URL and redirect allow-list; custom SMTP or the default sender and its rate limit; password policy | Authentication > Providers / URL Configuration / Emails / Rate Limits | reset-password redirect, sign-up abuse, whether new players can verify email |
| C-11 | **Who has access:** members of the organization and project with roles; any invited or ex-collaborator accounts; which API keys exist (publishable, secret/service_role, legacy anon) and whether the secret key was ever shared or committed anywhere | Organization > Team; Project Settings > API Keys | the secret key bypasses all RLS; a former collaborator could still hold it |
| C-12 | **Security Advisor and Performance Advisor** findings (screenshot or list) | Project > Advisors | independent RLS and index warnings against the deployed state |
| C-13 | **Logs retention** and whether anything unusual is visible (spikes, repeated 4xx/5xx, a single user id with huge write counts, `ge_deposit_*` calls) | Project > Logs | detects abuse that already happened (F1-F3 were exploitable) |
| C-14 | **Was the Founder SQL ever run** (does `world_entitlements` exist)? Any Stripe/webhook set up? | owner-inventory result; Stripe dashboard | the client reads it at login; no payment code is in the repo |
| C-15 | **Permission and intent for a scratch project:** is the owner willing for one additional FREE Supabase project (zero spend) to be created for a real-Supabase rehearsal of the trust-fix SQL? Free-plan project count limit per org? | owner decision; Organization > Projects | the local stub cannot prove managed-role behaviour; a throwaway project can, at no cost |

## 6. Dependencies to preserve when anything changes

Project ref and URL in `src/client/supabase.ts`; the shared `varath.sb.session` key and ref stamp; the exact table and RPC names listed in section 1 (the client calls them by name); Site URL / redirect list (password recovery); RLS on every `ge_*` and `trades` table (no write policy: all writes go through the functions); that the Exchange RPCs stay `security definer` with a pinned `search_path`.

## 7. Decision flow once C-1..C-15 are answered

1. If C-2/C-3 show no backup: owner takes a manual export first; no schema work until done. Any spend is a separate owner decision (this document does not request any).
2. If C-9 clears the generic names: trust-fix files 10-50 may be rehearsed on a free scratch project (C-15) and then reviewed for production; 60 only after C-9.
3. A client change to call `*_checked` and `world_inbox` precedes enforcement file 90.
4. Each step recorded in `DECISIONS.md` with the owner's explicit go; none is implied by this document.
