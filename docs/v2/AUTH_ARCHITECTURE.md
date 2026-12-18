---
title: Varath World authentication and account architecture (Directive F)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# Authentication and account architecture

**Authority:** Owner Directive F (investigation, diagnosis, design and planning only; stub in [OWNER_DIRECTIVE_2026-12-18E.md](OWNER_DIRECTIVE_2026-12-18E.md)). **Nothing here has been implemented, applied or tested in production.** Failure hypotheses and the mocked-harness results are in [AUTH_LOGIN_INVESTIGATION.md](AUTH_LOGIN_INVESTIGATION.md). The player-facing screens are specified in [visual-bible/ENTRY_EXPERIENCE.md](visual-bible/ENTRY_EXPERIENCE.md). This is a public repository: specifics of weaknesses, production configuration and private-repo line references are in the private Vault, deliberately.

Evidence labels as in the investigation note: **verified** (code read), **sim** (mocked harness), **reported** (general or repo-comment knowledge, unconfirmed here), **inferred**, **assumed**, **outstanding** (needs dashboard or device). Supabase plan, limits, backups and every dashboard setting are **UNVERIFIED**; no plan is stated or assumed.

## 1. Current architecture (verified from code, four surfaces)
| | Varath World | Varath Idle | Hearthkeep | Studio website |
|---|---|---|---|---|
| Auth client | hand-written `fetch` (`src/client/supabase.ts`) | `supabase-js` v2 from a CDN at a floating major version, with a storage shim | hand-written `fetch`, same code lineage as World | hand-written plain JS, same lineage |
| Sign-in UI | **none**; gate links to the studio `/account` page | in-game modal removed; gate links to the studio | links to the studio | **the only UI**: sign in, create, forgot, recover, resend |
| Storage key | `varath.sb.session` (shared) | same key via shim | same | same |
| Session shape | `{access_token, refresh_token, expires_at, user, ref}` | SDK shape mapped to the shared shape; foreign-ref session left in place | same as World | same, `user` is the full GoTrue object |
| Flow | email + password; implicit-style fragment for links; no PKCE | SDK default for links | as World | as World |
| Refresh | on demand, re-reads shared copy first; **wipes session on any refresh error** | SDK auto-refresh with retry | same wipe as World | same wipe |
| Sign-out | local only; also **auto at 5 minutes idle** | SDK sign-out (default scope reported as all devices) | local only | local only |
| Redirect target | recovery link returns to `origin + path` of the page that asked | n/a | as World | `origin + /account` |
| Service worker | none | yes | yes | none |
| Cookies / popups | none | none | none | none |

**One Supabase project and one user table back all four** (verified in code and in the private schema repository). The three games' sessions are shared **only because they are served from one origin**: the studio proxies `/world/`, `/varath/`, `/hearthkeep/`. Browser storage is per origin and the hosting domain cannot share cookies (reported; documented in the studio deploy notes), so a different origin means a different session. The project reference is baked into each bundle and stamped on each session so a session from a replaced project is discarded.

### Does Varath World depend on the studio website?
**Yes, for sign-in, account creation, password recovery and email-confirmation landing** (the game has no UI or redirect target for any of them: `src/main.ts:123-126,145-175`). **No, for anything after sign-in**: saves, Exchange and social calls go straight to the project. Its session is kept alive by its own refresh code. The coupling is by **same-origin storage**, not a shared cookie and not a redirect chain, and it is silent when broken. Failure propagation: a studio-page outage blocks new sign-ins but not existing sessions; a project pause blocks all four surfaces at once; a studio-side script change can alter or discard the session the game reads (the shape is a hand-kept contract between four code bases).

## 2. Local save versus cloud save (verified; sim C1-C4)
There is one cloud row per account and one local slot per account id, plus a separate **offline slot** and, historically, **name-keyed pre-account slots**. Selection in `afterLogin` (`src/main.ts:240-300`):

| Situation | Behaviour today | Verdict |
|---|---|---|
| Cloud has a save | cloud copy overwrites the local mirror unconditionally (`:281-283`); **no timestamp, version or play-time comparison, no prompt** | silently discards newer local progress (sim C1). Plausible via the "cloud unreachable, play local" path (`:269-277`), which never pushes |
| Cloud unreachable, local exists | plays local, cloud writes disabled | correct and safe, but unlabelled to the player |
| Cloud reached and empty, account slot has progress | creator is shown; local progress neither offered nor protected; the creator then hydrates over the old local slot | unresolved defect (sim C2); effect of the hydrate-then-overlay step is read in code (`:345-350`), not executed |
| Cloud empty, legacy pre-accounts character on device | **adopted into the account automatically** (`:289-292`) | violates the owner's separation rule (sim C3) |
| Cloud empty, offline slot or another account's slot | not adopted | correct (sim C4) |
| Two devices | last writer wins; `updated_at` is not changed by the upsert body | stale device can overwrite a newer cloud save (verified in code and in the schema file; production unverified) |

Hearthkeep already has a better rule (`cloud.ts`: compare play time, ask when ambiguous). World should adopt the same idea with a stored revision.

## 3. Isolation: identity is shared, authorization is not scoped (class level)
Row-level security in the schema repository is consistently "own rows only" for saves, which is good. The gaps are classes, not one bug (specifics: private note):
1. **Identity grants capability in every game.** Any signed-in account may write its own rows in every game's tables; there is no per-game enrolment concept. A player of one game can create presence, names, chat and ranking rows in another.
2. **Client-authored values are trusted** in ranking, social and shared-message tables (coordinated with the Exchange workstream, not repeated here).
3. **Shared buses and studio-wide tables** accept writes from any session, including anonymous ones, with no size or rate bound; a flood by one game can exhaust shared storage for all.
4. **Deletion is all-or-nothing.** Removing an account cascades through every game's rows, and at least one entitlement table appears not to cascade, which may block deletion at all (needs the deployed definition).
5. **Same-origin hosting shares one browser storage area**, so a script-injection or third-party-script flaw in any one game or page exposes the session for all.
6. **Sign-out is local only**, so a copied refresh token survives it (reported).

**Requirements for cross-game isolation (R-I1 to R-I8):**
- R-I1 per-game profile rows (`<game>_profiles`, key = user id, cascade on delete) created on first entry; game tables authorize through ownership of their own rows only.
- R-I2 optional, game-scoped enrolment check in policies for any table that feeds other players (ranking, chat, economy).
- R-I3 no table shared between games except studio-wide logs, and those get insert-size and rate bounds.
- R-I4 entitlements written only by server code, keyed by user id, game-scoped columns.
- R-I5 account deletion is two-level: "delete this game's data" (rows keyed by profile) and "delete my account" (identity), with a tested order and no foreign key that blocks either.
- R-I6 anonymous or guest identities (if ever added) are excluded from economy and social writes by policy.
- R-I7 scripts from third parties are pinned and, where possible, self-hosted on any page that shares a storage origin with sessions.
- R-I8 each cross-game read path is listed and justified in one table; the default is none.

## 4. Options evaluated
Costs are zero-spend by construction unless stated. Free-tier project counts, email caps, monthly-active limits and pause rules are **reported but UNVERIFIED**.

| Option | Strengths | Weaknesses | Verdict |
|---|---|---|---|
| **A. Status quo** (shared project, studio-branded door) | works; one session across games; nothing to build | World cannot fix its own login (cross-repo change for every auth defect); hard-coded studio origin breaks previews, direct host and installed apps; branding is a barrier the owner does not want; studio outage blocks sign-in | reject as end state |
| **B. Shared project and identity, game-branded sign-in inside each game** (owner's preference) | removes the portal hop and the cross-repo coupling; each game owns its entry experience; zero extra spend; migration is additive | does **not** by itself fix the verified defects (idle wipe, refresh wipe, confirmation landing); one project stays one failure domain (pause, email sender, rate limits, redirect list, templates); each game must own recovery, abuse handling and policy text; separate origins lose single sign-on | **recommended, staged** |
| **C. Separate project per game, optional federation** | blast radius, backups, sender, policy and sale are per game; clean divestiture | more dashboards, SMTP and backups to run; free-project count limit (unverified); accounts no longer shared unless federated (extra engineering); each can pause | **triggered, not default** (section 6) |
| **D. External identity provider / OIDC** | mature recovery and verification; social login | a second system to run; password-hash migration is provider-specific (reported, unverified); some providers cost; native stores may require a specific sign-in method if social options are offered | additive social login later; do not replace |
| **E. Anonymous-first, upgrade later** | removes the sign-in barrier entirely | guest sessions live in the same evictable browser storage, so an unupgraded guest is lost when it is evicted (reported); anonymous identities count as signed in for existing policies, so abuse paths open unless excluded (R-I6); blurs the owner's offline-versus-account separation | defer; revisit after B ships |

**Where the owner's preferred direction is weaker than it sounds.** (1) "Independent authentication" is independence of *interface*, not of *infrastructure*: with B the games still share one project's pause behaviour, mail sender, templates, rate limits and redirect list. (2) Separate game origins mean **no shared session**: "one account" then means the same email and password signed in separately in each game. That is acceptable and should be said honestly in copy. (3) The likely causes of the owner's trouble are in session code that B would carry over unless fixed first. (4) A game-branded verification email is not free: templates are per project, so per-game branding needs a conditional template or a neutral sender (templating and conditionals are **UNVERIFIED** for this project).

## 5. Recommended architecture (five lines)
1. **Keep one Supabase project for now** (zero spend, no migration) as shared *identity* only; add a per-game profile layer and game-scoped authorization (R-I1..R-I8).
2. **Each game owns a game-branded entry experience** (Visual Bible `ENTRY_EXPERIENCE.md`), calling the project's auth endpoints from the game; the studio is publisher identity, not a gate. Its `/account` page remains as an optional account hub.
3. **Replace hand-rolled session handling with a maintained auth library** (`@supabase/auth-js`, or supabase-js) behind a storage adapter that keeps reading and writing the shared session shape while games share an origin. Bundle size is **UNVERIFIED**; measure first.
4. **Fix the verified defects before or with the UI**: refresh wipes only on a definitive refusal; idle behaviour becomes a screen lock, never a shared sign-out; confirmation links handled; save conflict policy (section 7).
5. **Offline play is a separate local profile, never merged silently**; moving it into an account is an explicit, previewed, backed-up import. Separate projects (C) only when a trigger in section 6 fires.

### Staged plan (additive, feature-flagged, none before the IVPF gates unless separately authorised)
| Stage | Content | Production effect |
|---|---|---|
| 0 | Owner read-only dashboard checks (investigation section 5); backup before any change | none |
| 1 | Client defect fixes behind a flag; test against a mock server and old-save fixtures | none until flag on |
| 2 | In-game entry UI on the **current origin**, session shape unchanged; studio account page keeps working | additive |
| 3 | Allow-list the game's own origins; custom sender; per-game profile and policy tables (SQL **reviewed by the owner** and run by the owner) | owner-applied |
| 4 | Optional canonical game origin and installable app; offline-profile export first | owner decision |

## 6. Operational specifics
- **Session storage per origin.** On the studio origin, games keep sharing one session (users see no change). On any other origin a game has its own key; the same account signs in separately. A second origin for the same game means a second offline profile and a second installed app, so declare **one canonical origin per game** and redirect others; export/import of the offline profile must exist before any origin move.
- **Redirect allow-list.** One entry per game origin plus one fixed preview alias. **Never allow a wildcard over the whole hosting domain**: any tenant of that domain could then receive tokens. The Site URL is a single value and is the silent fallback, so it must point at a page that can handle every link shape.
- **Email.** The built-in sender is rate-limited and poorly placed (reported). A custom sender needs a domain the owner controls to publish SPF/DKIM records (domain ownership **UNVERIFIED**); a provider free tier may suffice (limits **UNVERIFIED**). Without an owned domain, deliverability for verification mails stays poor and the only fallback is turning confirmation off, which trades abuse resistance for access.
- **PWA, native, Capacitor.** An installed web app has its own storage on iOS (reported), so sign-in must happen **inside** the installed container: another reason for in-game UI. A native wrapper needs an app-scoped custom URL scheme or universal link for confirmation and recovery, a distinct redirect entry, and the library's PKCE flow rather than fragments. Store rules on sign-in methods and in-app account deletion apply (check at the time; **UNVERIFIED**).
- **Provider migration.** Keep the user id the only cross-table key; never store provider-specific fields in game rows; keep a nightly export of account ids and emails (exists in the studio repo; password hashes are not exported, so a restore means re-registering with the same address).
- **Policies and terms.** Per-game terms and privacy text, accepted version stored in the game's profile row. The legal controller and age rules are owner/legal decisions (**outstanding**).
- **Cross-game benefits** (cosmetics, founder status) come from server-written entitlement rows keyed by user id and scoped by game; a game reads only its own rows plus an explicit shared list.
- **Triggers for separate projects (C):** a game is sold or spun out; a game needs a different region or legal basis; a game's load or storage threatens the others; an incident needs a game isolated; a game needs paid features the others do not.

## 7. Offline versus authenticated separation rule, and conflict policy
1. **Offline progression is its own local profile.** It has a different name in the UI ("Offline profile, this device only") and storage, and no network call touches it.
2. **Nothing is ever adopted silently.** Not the offline profile, not another account's slot, not a legacy slot. The legacy auto-adoption (`main.ts:289-292`) is replaced by the import flow.
3. **Import is an explicit choice** with a preview (name, level summary, play time, last saved), an automatic **downloadable backup** of both sides first, and a choice to import, keep separate, or discard. A cloud character is never overwritten by an import; import into an account that already has a cloud character is offered as "replace" only after typing the character's name.
4. **Cloud versus local on the same account:** store a monotonically increasing revision and the last synced revision with each save. Equal: nothing. Local ahead by a clean fast-forward: push. Cloud ahead: pull. **Diverged** (both changed since the last common revision): stop, show both previews, keep a backup of the loser, and let the player pick. Never choose by clock alone. Hearthkeep's play-time comparison is the model for the "which is ahead" hint.
5. A cloud write after any failed or unknown read stays forbidden (already true: `cloudReady`).

## 8. Migration and rollback (additive; no forced re-creation)
Existing accounts, cloud saves, inventories and the Exchange ledger are keyed by user id and are **not touched**: the new UI calls the same endpoints, and the shared session shape is kept. New tables (`<game>_profiles`, revision column on saves) are additive and nullable; the old client ignores them.
- **Feature flag** per stage, default off; a player on the old build and a player on the new build can use the same account at the same time.
- **Rollback:** turn the flag off; the old gate and studio page are unchanged; new columns are ignored. Dropping new tables is a last, owner-run step that is never needed for rollback.
- **Fixtures to test** (committed as synthetic data, never real saves): a v1 single-slot legacy save; a name-keyed slot; an offline slot; an account-slot newer than cloud; cloud newer than local; diverged both; empty cloud with local progress; a session with and without the stamp; a session from another project; expired access with valid refresh; refresh refused; two games refreshing together.
- **Before any production step:** a verified restorable export (the project's backup status is **UNVERIFIED**; the nightly export in the studio repo covers rows and account ids, not password hashes).

## 9. Cost and maintenance
Zero additional spend for stages 0-3 on the existing project and hosting. Recurring effort: one auth wrapper to keep current (mitigated by using a maintained library), one dashboard configuration to keep documented, an annual review of redirect entries. Possible costs that are **not** requested: a domain for authenticated mail, any paid project tier, any store developer fee.

## 10. Implementation dependencies
IVPF gates and the conversion plan come first (no production implementation before them except authorised security work). Needs: Exchange containment decisions (shared tables), the Interface Standard (UI-1..UI-11), the customisation spec (`04-characters.md`), the owner's dashboard answers, an owned sending domain (if custom mail), and a test build switch for a mock server.

## 11. Acceptance criteria
- AC-1 Cold launch on a phone reaches Sign in, Create account or Play offline without leaving the game's origin.
- AC-2 A network drop, 5xx or 429 during refresh never deletes a session; only a definitive refusal does, and the message says which.
- AC-3 Idle never signs the player out of the account; any lock is local and needs no password round trip unless "shared device" is chosen.
- AC-4 Signup-confirmation, recovery and expired links all land on a screen that finishes the job or explains the failure, on both the game origin and the studio origin.
- AC-5 No local save is ever merged into an account without the import flow; harness cases C3 and C1 must fail-closed.
- AC-6 Old-save fixtures (section 8) all load with zero data loss and a backup offered on any conflict.
- AC-7 Existing accounts sign in with the same password and find the same character.
- AC-8 Isolation requirements R-I1..R-I8 each have a test or a documented owner decision.
- AC-9 No token, email or id in logs, screenshots, reports or this repository.
- AC-10 Physical iPhone Safari, Home Screen and in-app browser passes recorded in `PHYSICAL_DEVICE_CHECKLIST.md` (**outstanding**).

## 12. Owner-only actions
Dashboard checks C1-C8 (investigation section 5); take a manual export before anything else; decide: own a sending domain or not; one canonical origin per game; whether guests are wanted (E); legal text, age rules and delete-account policy (the grace period and manual process); permit a free scratch project for rehearsal (`SUPABASE_BOUNDARY.md` C-15); run any SQL after review; physical-device testing.

## Owner dispositions (2026-12-18, interim decisions) — planning requirements

Approved for planning (not implementation; no production authentication change is authorised):
1. Independent game-branded sign-in experiences on shared authentication infrastructure where appropriate; no custom authentication engine and no additional paid infrastructure.
2. **No arbitrary five-minute gameplay inactivity sign-out.** Sessions persist across normal app switching and browser restarts. If an idle lock is ever wanted it is a *local* screen lock, never a session wipe.
3. **Transient failures never delete a session.** Network drops, 5xx and rate-limit responses on token refresh are retried with backoff and keep the session; only a definitive refusal (invalid/revoked refresh token) ends it, with an honest message.
4. Genuine expiry and revocation are handled and explained (see `visual-bible/ENTRY_EXPERIENCE.md`).
5. Game-specific signup-confirmation and password-recovery callbacks: each game has its own redirect target and handler; the link type (`signup`, `recovery`) is read and routed.
6. Defined sign-out semantics: *local* (this device) vs *global* (all devices), chosen explicitly by the player; the default is local.
7. Existing accounts, cloud saves, character ownership and inventories are preserved; changes are additive and feature-flagged with rollback.
8. Stronger authentication (for example MFA on the dashboard accounts and any future in-game admin tooling) for privileged administrative operations.

**Do the reported defects explain the owner's login difficulty?** *Plausibly, not proven.* Three code-verified defects (idle sign-out, session wipe on refresh failure, unhandled signup-confirmation links) each produce "I keep being signed out / my link doesn't work" symptoms, and the iPhone background/timer behaviour that would trigger the first is inferred, not measured. No production reproduction exists; the dashboard checks C1-C8 in `AUTH_LOGIN_INVESTIGATION.md` (especially the auth-log status/error-code counts for one failure day) are what would confirm or refute it. **No production root cause is claimed.**

**Can the shared implementation be corrected without replacing the provider?** Yes by code reading: the defects are in the client session handling and callback routing, not in the provider (Supabase Auth). The corrections are small, additive and flag-gated (refresh policy, idle policy → local lock or removal, callback handler, explicit sign-out scope, revision-based save conflict policy). They need the IVPF authorisation path (no implementation before G14 except separately authorised work). Because the same session code is copied into Varath Idle, Hearthkeep and the studio script, a fix must be coordinated across the apps or they must keep tolerating each other's session shape.
