---
title: Varath World login investigation (Directive F, part 1)
type: output
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# Why signing in to Varath World is hard: code-grounded hypotheses

Companion to [AUTH_ARCHITECTURE.md](AUTH_ARCHITECTURE.md) (architecture, recommendation, migration). Authority: Owner Directive F (investigation, diagnosis, design and planning only). **No production authentication setting, schema, account or deployment was changed or touched. Supabase hosts are unreachable from the sandbox, so nothing here was tested against production and no root cause is claimed.**

## Evidence labels
| Label | Meaning |
|---|---|
| **verified** | read in the code; file:line given |
| **sim** | reproduced in a local, mocked harness (`tools/auth-audit-harness.mjs`, headless Chromium, every Supabase answer faked). Proves the bundle's behaviour, not production's |
| **reported** | general platform or library knowledge, or a repo comment; not confirmed for this project |
| **inferred** | follows from verified code plus reported platform behaviour; not executed |
| **assumed** | stated so the reasoning can be read; owner should treat as unknown |
| **outstanding** | needs the Supabase dashboard, production logs or a physical iPhone; none exist yet |

Status words: **VERIFIED DEFECT** (the code does what is described, and that is wrong), **SUSPECTED**, **CANNOT-VERIFY** (depends on production configuration). Studio-side code is in a private repo; its lines are cited as `S#` and listed in the private findings note.

## 1. How a sign-in actually happens today (verified)
Varath World has **no sign-in screen of its own**. Signed out, it shows a gate with "Sign in to play", "Create an account" and "Play offline" (`src/main.ts:149-175`). The first two are plain links to an absolute address on the studio origin (`src/main.ts:145-146`: `<studio>/account?next=%2Fworld%2F`). The studio account page signs the player in, writes the session to `localStorage` under the shared key `varath.sb.session`, and `location.replace`s back to `/world/` (S1). The game finds the session because the studio serves the game through a proxy under **the same origin**, so storage is shared. Consequences are in the table below. The game's own `signIn`, `signUp`, `resetPassword` and `setPassword` (`src/client/supabase.ts:226-329`) are still compiled but **unused** by the UI.

## 2. Ranked hypotheses
Ranking is by how likely each is to be a cause of a player's repeated difficulty, given only the code. It is not a measurement. Items 1 and 2 are certain to occur by design; whether they are what the owner experienced is unknown.

| # | Hypothesis | Status / evidence | Where | Reproduce or test |
|---|---|---|---|---|
| 1 | **Five minutes without input signs the player out of the shared session**, then reloads to the gate. After that the player must leave for the studio page and type credentials again. On a phone, a backgrounded page is frozen, so on return the 20-second timer can fire before the first touch resets the clock. | **VERIFIED DEFECT** (by design, harmful). Evidence: verified + sim (B1). iOS timer suspension: inferred | `src/main.ts:419-437`; `supabase.ts:241` | Harness B1 (fake clock, 6 min). Physical: open game, lock phone 6 min, unlock: expect gate. **outstanding** on device |
| 2 | **Any failure of the token refresh deletes the shared session** (offline blip, 500, 429, not only a genuinely spent token) and the player is told "Your sign-in had expired. Sign in again... nothing was lost." The cause is misreported and the sign-out also removes the session for every game on the origin. The same pattern is in Hearthkeep and the studio script. | **VERIFIED DEFECT**. Evidence: verified + sim (A1 network, A2 500, A3 429 all delete; A4 is the legitimate control) | `supabase.ts:349-366`; `cloudSave.ts:55`; `main.ts:261-265`; Hearthkeep `src/client/supabase.ts:455-474`; studio S2 | Harness A1-A4. Access-token lifetime is a dashboard setting: **CANNOT-VERIFY** (default reported as one hour) |
| 3 | **A signup-confirmation link is not handled anywhere.** The studio sends `/signup` without a redirect target (S3), so the link goes to the project's Site URL; the front-page forwarder handles only recovery, error and `code` shapes (S4), so a `type=signup` fragment is ignored: no sign-in, no message, credential left in the address bar. The game ignores it too. The runbook still says World cannot handle confirmation, which is out of date. | **VERIFIED DEFECT** in code (game side: sim D4). Whether "Confirm email" is on, and what the Site URL is: **CANNOT-VERIFY** | `src/main.ts:123` (only `type=recovery` and `error_code`); S3, S4 | Harness D4. Owner check C3 below |
| 4 | **Sign-in is a cross-origin hop to a hard-coded studio origin**, from wherever the game was opened. Opened at the game's direct host, a preview deployment or `localhost`, the player is sent to the studio and returns to the studio's copy of the game: a different origin, so different session, different offline profile, different installed PWA. Previews can never test sign-in. | **VERIFIED DEFECT** (design). Evidence: verified + sim (D1) | `main.ts:145-146,159-160` | Harness D1. Open the game at its direct host, sign in, observe the address after return |
| 5 | **iPhone storage and container behaviour.** (a) Safari caps script-writable storage for sites not used for seven days (reported; Hearthkeep's own `cloud.ts:4-9` cites it). (b) A Home Screen web app has its own storage; sign-in performed in the out-of-scope studio page may happen in a different container from the one the installed game reads. (c) In-app browsers keep separate storage from Safari, so a verification link opened from mail may not be the browser the player plays in. (d) Private mode may throw on storage writes: sign-in "works" but does not persist (the code swallows the error, `supabase.ts:94-99`). | **SUSPECTED**. inferred + reported. **No physical iPhone measurement exists: UNVERIFIED** | `manifest.webmanifest` (`display: standalone`, no `scope`); `supabase.ts:94-99` | `PHYSICAL_DEVICE_CHECKLIST.md`; owner steps C6, C7 |
| 6 | **Dashboard settings the code cannot see**: Site URL (default reported as `localhost`), redirect allow-list missing the account page or game origin (GoTrue silently falls back to the Site URL), "Confirm email" on with the built-in sender (very low hourly cap reported in the repo runbook, so mails do not arrive), password policy stricter than the client's hard-coded "at least six characters" message (`supabase.ts:204`), captcha enabled (no client sends a captcha token: verified by search), session time-box or inactivity limits, per-IP rate limits. | **CANNOT-VERIFY**. Cheap to check (owner steps C1-C5) and each produces a distinct symptom | `supabase.ts:198-215`; S5 | Dashboard only |
| 7 | **Refresh-token race across games.** Varath Idle uses the SDK with auto-refresh, World/Hearthkeep/studio use hand-rolled code; they coordinate only by re-reading storage (`supabase.ts:343-366`). The server tolerates brief reuse (reported, default about ten seconds, unverified here). Separately, Idle's sign-out uses the SDK default, reported to revoke the account's sessions on **all devices** (global scope), which would end a phone's session when the desktop signs out of Idle. Idle loads the SDK from a CDN at a floating major version (`varath.html:54`), so behaviour can change without a deploy. | **SUSPECTED**. verified (code) + reported (library behaviour) | `varath.html:54,2419-2421,18938` | Two tabs, one forced slow refresh; Idle sign-out then World refresh on a second device. **outstanding** |
| 8 | **Offline entry makes a failed sign-in look like a lost character.** "Play offline" sits beside "Sign in", opens a separate local-only slot, and says "Your character" if one exists. A player who could not sign in and tapped it sees an empty or different character. | **SUSPECTED** (UX). verified for the behaviour; effect on this owner unknown | `main.ts:149-175,224-234` | Walk the gate with and without a cloud character |
| 9 | **Errors are swallowed or flattened.** The game never shows the server's reason (the studio does, under "What the server said"); `staleSessionRef()` exists but nothing in the game calls it, so a discarded foreign-project session leaves a bare gate (sim D2); all refresh failures map to one sentence (item 2); `weak_password` always says "six characters" whatever the server required. | **VERIFIED DEFECT** (message quality) | `supabase.ts:60,204`; `main.ts:261` | Harness D2 |
| 10 | **Link scanners and mail clients spend one-time links.** A corporate or webmail scanner that fetches the link first makes the player's click "expired". The studio page handles `otp_expired` for recovery (S6) but only when signed out. | **SUSPECTED** (reported general behaviour; unverified here) | S6 | Request a reset to a mailbox with link protection; click once |
| 11 | **Email whitespace and case.** The studio trims the address (S7) and GoTrue lowercases it (reported). Low likelihood. | **SUSPECTED, low** | S7 | Sign in with a trailing space and mixed case |
| 12 | **Service worker or cached stale bundle.** World ships **no** service worker (verified by search of `src/`, `index.html`, `public/`). The studio proxies Varath Idle, which has one; a stale Idle copy cannot affect World's storage key. A stale World bundle pointed at a dead project is covered by the ref stamp. | **Not a cause** for World (verified) | n/a | n/a |
| 13 | **Third-party cookies, popups, redirect dropping the hash.** The client uses no cookies and no popups: it authenticates with `fetch` and an `Authorization` header, so Safari tracking prevention does not block it (verified: no `cookie`, `window.open` or OAuth call). Hash survival: the studio reads and wipes the fragment before routing (S8) and the forwarder uses `replace`; the `/world` path without a trailing slash would break relative assets (documented in the studio deploy notes). | **Not a cause** as coded; **inferred** | n/a | n/a |

## 3. What was run
`tools/auth-audit-harness.mjs` serves a fresh Vite build of the current tree under `/world/` and answers every Supabase and studio request from fixtures (placeholder identities only; the project reference is read from the bundle at run time, so it is not stored in the tool). Run in the sandbox on 2026-12-18:

| ID | Scenario | Result |
|---|---|---|
| A1-A3 | expired token, refresh aborted / 500 / 429, cloud read otherwise healthy | session deleted and "sign-in had expired" shown in all three (**defect reproduced**) |
| A4 | control: refresh 400 `invalid_grant` | same outcome (**correct** for a spent token) |
| B1 | signed in, enter the world, fake clock +6 min, no input | shared session removed (**reproduced**) |
| C1 | cloud row older than the account's local slot | local slot silently replaced by the cloud copy (**reproduced**; see Architecture section 4) |
| C2 | cloud reached and empty, account's own local slot has progress | creator shown, local progress not offered (**reproduced**) |
| C3 | legacy pre-accounts local character, empty cloud | adopted into the account with no choice or preview (**reproduced**) |
| C4 | control: offline slot, empty cloud | not adopted (**held**) |
| D1 | gate link from a non-studio origin | absolute studio address (**reproduced**) |
| D2 | session from another project | deleted with no explanation in the game (**reproduced**) |
| D3, D5 | recovery / error link landing on the game | forwarded to the studio account page (**held**) |
| D4 | signup-confirmation link landing on the game | ignored, fragment left in address bar (**reproduced**) |

14 of 14 expectations held (a pass means the audited behaviour was seen). **Not executed:** anything involving real GoTrue, real email, the studio pages (private repo, only read), a second game running at once, a physical iPhone, Safari/WebKit (only Chromium), or production configuration. `npx tsc --noEmit` passes with the tool present (it is plain `.mjs`).

To reproduce: `npx vite build --outDir /tmp/aa-dist --emptyOutDir`, then `AUTH_AUDIT_DIST=/tmp/aa-dist node tools/auth-audit-harness.mjs`.

## 4. Local harness plan for the unexecuted items
1. **Mock GoTrue server** (node `http`) implementing `/token`, `/signup`, `/recover`, `/resend`, `/verify` (302 with fragment), `/user`, with switchable behaviours: confirm-email on/off, expired/used OTP, refresh reuse window, 429, captcha-required, weak-password reasons. Point a **test build** at it with a build-time URL constant (a new flag; production URL stays default).
2. **Two-origin test**: serve the game on two ports, assert sessions and offline slots do not cross (item 4).
3. **Two-tab refresh race** against the mock with a configurable reuse window (item 7).
4. **WebKit run** with Playwright's WebKit build for storage-throwing (private mode simulation via `Storage.prototype.setItem` throwing) and cookie-blocking cases. WebKit on Linux is not Safari on iOS; it narrows, never closes, the iPhone question.
5. **Old-save fixtures** (Architecture section 6) through the conflict policy once it exists.
6. **Physical iPhone**: owner-run, `PHYSICAL_DEVICE_CHECKLIST.md`, with the idle, resume, confirmation-link and Home Screen cases added.

## 5. Owner-side read-only checks (nothing here changes a setting)
Record answers as words or yes/no. **Never paste a token, key, email address, user id or the project address.**

| # | Where | Look at | Interpretation |
|---|---|---|---|
| C1 | Dashboard > Authentication > URL Configuration | Is **Site URL** the studio address (not `localhost`)? Is each origin the games use in **Redirect URLs**: the studio `/account` page and each game origin? Is there a wildcard that covers the whole hosting domain? (There must not be: any tenant of that domain could then receive tokens.) | missing entries make links land on the wrong page; a hosting-domain wildcard is a security finding |
| C2 | Authentication > Providers > Email | "Confirm email" on/off; "Allow new users to sign up"; minimum password length and required character classes; "Secure email change/password" options | explains items 3, 6, 9 |
| C3 | Authentication > Emails / SMTP | Default sender or custom? Sender address shown | default sender has a very low hourly cap (reported) and poor inbox placement (reported) |
| C4 | Authentication > Rate Limits and Attack Protection | Email send limit, sign-in/sign-up limits, captcha on/off | captcha on means every sign-in from these clients fails |
| C5 | Authentication > Sessions | JWT expiry; time-box; inactivity timeout; single-session setting | any of these ends sessions on the server's schedule |
| C6 | Dashboard > Logs > Auth | For a day when a player failed: counts of HTTP status and `error_code` values only (for example `invalid_credentials`, `email_not_confirmed`, `over_email_send_rate_limit`, `otp_expired`, `refresh_token_not_found`, `captcha_failed`) | the single most informative measurement; do not copy rows that contain addresses |
| C7 | A desktop browser, developer tools (iPhone via a Mac's Web Inspector if available) | Network tab filtered to `auth/v1`: note only **method, path, status, and the `error_code` field** of failing responses. Do **not** open request bodies (they hold the password) or successful `token` responses (they hold tokens) | gives the exact failure without secrets |
| C8 | Same browser, Console | Paste the snippet below. It prints only presence, seconds to expiry, whether a refresh token exists, and which storage keys exist | shows whether storage persisted and whether the session expired |

```js
(()=>{const s=JSON.parse(localStorage.getItem('varath.sb.session')||'null');
console.log(s?{present:true,expiresInSec:s.expires_at-Math.floor(Date.now()/1000),hasRefresh:!!s.refresh_token}:{present:false});
console.log(Object.keys(localStorage).filter(k=>/varath|sb-/.test(k)));})()
```

## 6. Honest summary
The strongest verified defects are **not branding problems**: the idle sign-out, the refresh wipe, and the unhandled confirmation link would follow the player into a game-branded sign-in screen unless fixed. Replacing the studio portal removes one cross-origin hop and the dependence on another repository, which is worth doing (Architecture section 5), but it is not by itself a cure. Whether any of these is what the owner experienced needs checks C6 and C7.
