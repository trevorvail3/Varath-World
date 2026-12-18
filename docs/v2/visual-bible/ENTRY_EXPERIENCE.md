---
title: Visual Bible 07 — player entry experience (title, accounts, characters, offline)
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# 07 · Player entry experience

**Status: draft interface specification for owner review (Directive F). Not implemented; no production auth changed. No image assets are created by this chapter.** It is part of the R3-locked Bible: it adds no new style. Behaviour and mobile acceptance stay under [../INTERFACE_STANDARD.md](../INTERFACE_STANDARD.md) (UI-1..UI-11, which wins any conflict); architecture, failure analysis and migration live in [../AUTH_ARCHITECTURE.md](../AUTH_ARCHITECTURE.md) and [../AUTH_LOGIN_INVESTIGATION.md](../AUTH_LOGIN_INVESTIGATION.md). Evidence labels: **design intent** (this chapter), **verified** (code read), **outstanding** (needs a physical iPhone or owner decision). **No behaviour described here has been measured on a physical iPhone.**

## 1. Locked rules this chapter obeys
- **Integer-scale pixel art:** the title scene and all ornament render at 1×, 2× or 3× of the native 24 px art (2× default), chosen from viewport size; never fractional. **Interface scale (S/M/L) is independent of world zoom** ([../ZOOM_ARCHITECTURE.md](../ZOOM_ARCHITECTURE.md)); a stored preference always wins (UI-8).
- **Palette:** only existing R3 tokens (`--ink`, `--paper*`, `--w0..w4`, `--b1..b4`, `--cream`, `--accent`, `--ok/--bad`). **Cobalt and saffron** are the signature accents (title lettering rule and the player figure on the scene); **no new colour is authored**, so the 450-colour cap is untouched. Status never relies on colour alone (tick/cross/padlock glyph plus words).
- **Two registers, never mixed:** the title scene is neither; every **form and menu is the Functional register** (walnut frame, brass plates, inset paper, ink on paper, embossed buttons). Parchment is **not** used for entry forms. Lore lines on the title may use the Narrative serif as plain text, not a parchment panel.
- **Type:** system stacks only, no web fonts here (the current gate loads web fonts; replacing them is a conversion task). Body 13 px minimum; **text inputs 16 px** (prevents iOS focus zoom). Ink on paper contrast target 7:1.
- **Touch and focus:** controls at least **44 px** high and 4 px apart; focus ring is a 2 px cream ring on a 5 px dark halo (ink ring on paper inputs); **safe-area insets** respected on every edge (`env(safe-area-inset-*)`).
- **Reduced motion:** with `prefers-reduced-motion` the title scene is a still frame, no parallax, no stepped micro-animation; the in-app motion setting has the same effect.
- **Publisher identity, not a gate.** "A game by IronVail Studios" appears as a small footer line. No screen requires leaving the game's page to sign in, create an account or recover a password.

## 2. Principles
1. **Three honest ways in, always visible:** continue an account's adventure, sign in or create an account, or play offline (a local-only profile). Offline is never hidden or disguised as an account.
2. **Say what happened, plainly, then add voice.** Every error is two parts: a plain sentence naming the problem and the next step, then at most one line of in-fiction voice. Codes and server wording go under "Details" (never tokens, emails or ids). An error is never only atmospheric.
3. **Never lose or merge progress silently.** Sync state is always readable; conflicts stop and ask.
4. **A failed network is not a failed account.** Connection trouble keeps the session and the local copy and offers retry; only a definitive refusal from the account service ends a session.
5. **Calm, short, finishable on a phone with one thumb.**

## 3. Screen inventory
| ID | Screen | Entered from | Primary action |
|---|---|---|---|
| E0 | Boot and checking | launch | none (automatic) |
| E1 | Title | E0 | Continue Adventure / Sign in |
| E2 | Sign in | E1 | Sign in |
| E3 | Create account | E1, E2 | Create account |
| E4 | Verify email (pending) | E3, E2 (unverified) | Resend / change email |
| E5 | Email confirmed | link | Continue |
| E5x | Link expired or used | link | Send a new link |
| E6 | Forgot password | E2 | Send reset link |
| E6b | Reset sent | E6 | Back to sign in |
| E7 | Set new password | recovery link | Save password |
| E8 | Characters | signed in | Enter the world |
| E9 | Create character | E8 (no character) | Begin (see 04-characters.md) |
| E10 | Offline profile | E1 | Continue offline adventure |
| E10b | Import offline profile | E8 or settings | Preview then import |
| E11 | Connection problem | E0, E8 | Try again |
| E12 | Session expired | any signed-in screen, in-game | Sign in again |
| E13 | Account settings | E1 (signed in), in-game menu | varies |
| E14 | Sign out | E13 | Sign out |
| E15 | Delete account (design only) | E13 | Request deletion |

## 4. State machine (text)
```
BOOT -> CHECKING
CHECKING --no stored session-----------------------> TITLE[signed-out]
CHECKING --session valid or renewed----------------> LOADING_CHARACTERS
CHECKING --renewal: network error / 5xx / 429------> CONNECTION[keep session]   (never clears)
CHECKING --renewal: definitively refused-----------> EXPIRED[keep email as hint, clear tokens]
LOADING_CHARACTERS --has character-----------------> CHARACTERS
LOADING_CHARACTERS --reached, empty----------------> CREATE_CHARACTER   (never adopts a local save)
LOADING_CHARACTERS --unreachable-------------------> CONNECTION
LOADING_CHARACTERS --refused (sign-in rejected)-----> EXPIRED
TITLE --Continue Adventure (account)---------------> CHECKING
TITLE --Continue offline adventure-----------------> OFFLINE_PROFILE --> IN_GAME[local-only]
TITLE --Sign in / Create account / Play offline-----> SIGN_IN / CREATE / OFFLINE_PROFILE
CREATE --created, session returned------------------> LOADING_CHARACTERS
CREATE --created, confirmation required-------------> VERIFY_PENDING
VERIFY_PENDING --link opened, token present---------> CONFIRMED --> LOADING_CHARACTERS
VERIFY_PENDING --link opened, no token or other browser--> CONFIRMED_NO_SESSION --> SIGN_IN[email prefilled]
any link --expired / used---------------------------> LINK_EXPIRED --> (resend | FORGOT)
SIGN_IN --email_not_confirmed-----------------------> VERIFY_PENDING
FORGOT --accepted--> RESET_SENT ;  recovery link --> SET_PASSWORD --> SIGN_IN (success banner)
IN_GAME[account] --session lost--------------------> EXPIRED_OVERLAY (game paused, state kept)
EXPIRED_OVERLAY --signed in again, same account-----> IN_GAME (sync resumes)
EXPIRED_OVERLAY --different account-----------------> CHARACTERS (local mirror kept under old account)
SETTINGS --Sign out-> (flush, confirm) --> TITLE[signed-out]
```
**Hard rules:** (a) no transition clears a session on a network error; (b) there is **no idle sign-out**; idle shows a local "Rest" lock only, and the optional *shared device* mode (off by default) may sign out after a player-chosen time; (c) no transition moves data between the offline profile and an account except the explicit import (E10b).

## 5. Screens
### E0 Boot and checking
A dark frame with the title wordmark and one line of status. Timeline: 0-400 ms nothing; to 1 s "Checking your saved journey"; past 8 s "This is taking longer than usual" with **Play offline** and **Keep waiting**; past 20 s move to E11. Every request has a timeout so the screen cannot wait forever.

### E1 Title (portrait 390×844 shown; landscape puts the menu on the right third)
```
+--------------------------------------+
| (safe-area top)                      |
|   [ still or gently stepped scene:   |
|     the gate at dusk, cobalt-and-    |
|     saffron figure at 2x ]           |
|                                      |
|              VARATH                  |
|           - THE WORLD -              |
|  ----------------------------------  |
|  [  Continue Adventure             ] |   44+ px, primary
|     Brannoc - 3h played - synced 3m  |   (only if a character is known)
|  [  Sign in                        ] |
|  [  Create account                 ] |
|  [  Play offline (this device only)] |   quiet style
|  ----------------------------------  |
|  Settings  Legal      v0.x           |
|  A game by IronVail Studios          |
| (safe-area bottom)                   |
+--------------------------------------+
```
- **Continue Adventure** appears only when a stored account session exists; it never starts the offline profile. A returning offline-only player sees **Continue offline adventure** in its place, labelled "this device only".
- When signed in, **Sign in / Create account** are replaced by "Not you? Switch account".
- Lore line (rotating, from the existing intro lines) under the wordmark, serif, optional.

### E2 Sign in
Fields: Email (`type=email`, `autocomplete=username`), Password (`autocomplete=current-password`, show/hide toggle), **Forgot password?**, **Sign in**, **Create account** link, **Back**. On failure the fields keep their values; the error summary takes focus. Unconfirmed account shows the E4 resend path **only** when the service says the address is unconfirmed (it answers "sent" for unknown addresses, so a resend button must never appear otherwise).

### E3 Create account
Email, Password (one field plus show/hide; no retype box on phones), a strength hint that states the **actual** minimum length from the service response (the current client hard-codes "six"), consent line with links to this game's terms and privacy text. Whether a checkbox or age statement is required is **outstanding (legal)**. Copy states: "The same email and password work in other IronVail games, signed in separately in each" **only while identity is shared**.

### E4 Verify email (pending) and E5/E5x
Shows the address, "We asked for a confirmation email", **Resend** (60 s cooldown with a visible countdown), **Use a different email**, **I have confirmed it**. Never says an email *was* sent, only that it was requested (the service does not reveal delivery). Advice for missing mail: check spam, wait, resend. E5 on arrival with a session: "Email confirmed" then straight on. **E5 without a session** (link opened in another browser or app): "Confirmed. Sign in to continue", email prefilled. **E5x** expired or already used: "That link has already been used or has expired" and **Send a new link**.

### E6/E6b/E7 Forgot and reset
E6 one field. E6b is deliberately non-confirming: "If an account uses that address, a link is on its way. The newest email is the one that works." E7 (from the link): New password (show/hide), **Save password**; success returns to Sign in with a banner; an expired link goes to E5x-style recovery.

### E8 Characters
One character per account today. Card: name, mode, quests done, hours, **last saved** and **sync state** ("Saved to your account", "Saving...", "Not saved to your account yet: offline"). Buttons: **Enter the world**; menu: Delete character (typed name to confirm), Import offline profile. An empty slot shows **Begin a new journey**. Future slots reuse the same card list.

### E9 Create character
The existing creator (name check, look, mode) is unchanged; its customisation rules are [04-characters.md](04-characters.md) *Customisation and layering* (cobalt-and-saffron default; approved alternatives). Entry-specific rules: name reservation failure is explained, not silent; if the cloud cannot be reached the creator is **not** offered for an account (a new character could overwrite one we cannot see); the offline profile has its own creator and says so.

### E10 Offline profile and E10b import
Banner on the card and a persistent HUD badge: **"Offline profile - saved on this device only"**. States what is off: Exchange, trading, duels, chat, rankings, account sync. The profile is **never** sent to an account on its own.
**Import (explicit):** from E8 or settings: "Bring your offline character into this account".
```
+--------------------------------------+
| Import offline character             |
| Offline (this device)   Account      |
| Wren   level 41         (no character)|
| 13h played              --           |
| saved today 14:02                    |
| [Download a backup of both first]    |  required, auto-offered
| (o) Import    ( ) Keep separate      |
|  ( ) Discard offline                 |
| [ Import ]            [ Cancel ]     |
+--------------------------------------+
```
If the account already has a character, import requires typing that character's name and always makes a backup file first. Nothing is deleted from the device until the player confirms a second time.

### E11 Connection problem
Three variants, each with **Try again** (backoff) and a safe alternative: *no connection*; *service answered with a refusal* (shows Details); *service unreachable for a long time* (pause hint). "Continue from the copy on this device" is offered **only** when a local mirror of this account exists, plays with sync paused and the badge **"Not syncing"**, and on return runs the conflict policy ([../AUTH_ARCHITECTURE.md](../AUTH_ARCHITECTURE.md) section 7). **Play offline** is offered but labelled as a different profile.

### E12 Session expired
Over the game (paused, state untouched) or on the title: "You were signed out. Your adventure is safe." Fields: email prefilled, password. Sign in again as the same account resumes sync; a different account does not touch the first account's local mirror. Tokens are cleared; the local mirror, name and email hint are not.

### E13 Account settings
Rows: Email (read only), Change password, Sync status and last saved, **Download my save**, Interface scale S/M/L, Reduce motion, Sound, **Shared device mode** (off), Legal, **Sign out**, **Sign out everywhere** (only if the service supports it), **Delete account** (E15). A short note says which games share this account while identity is shared.

### E14 Sign out
If unsynced progress exists: "Your last save to your account was at 14:02. Save now, then sign out." Flushes, then signs out **this device** only. Local mirror stays under the account id and is never loaded for another account.

### E15 Delete account (design only; nothing is processed by the client)
Steps: (1) choose scope: *Delete my Varath World data only* or *Delete my whole account* (the second is offered only while identity is shared and lists every game affected); (2) read what is removed and what is kept (Exchange history needed for fairness may be anonymised: **outstanding (legal and design)**); (3) re-enter password and type the character name; (4) **Request deletion**. Result: "Request received" with a non-identifying reference and the grace period (proposal 14 days, **owner decision**); signing in during the grace period cancels. Processing needs privileged server code or a manual owner step: **outstanding**.

## 6. Copy deck
Voice: short, warm, concrete. Line 1 plain, line 2 optional voice. `{n}` placeholders only for non-identifying values.
| Key | Line 1 (plain) | Line 2 (voice) |
|---|---|---|
| title.continue | Continue Adventure | |
| title.offline | Play offline (this device only) | |
| title.footer | A game by IronVail Studios | |
| boot.checking | Checking your saved journey | |
| boot.slow | This is taking longer than usual. | The road is muddy tonight. |
| err.invalid_credentials | That email and password do not match an account. Check both and try again. | The gatekeeper does not know that name. |
| err.not_confirmed | This email address is not confirmed yet. Check your inbox, or ask for a new link. | |
| err.exists | An account with that email already exists. Sign in instead. | |
| err.weak_password | Choose a longer password: at least {min} characters. {reasons} | |
| err.rate_email | Too many emails were requested. Wait a few minutes, then try again. | |
| err.rate_request | Too many attempts from this connection. Wait a minute, then try again. | |
| err.signup_closed | New accounts are not open right now. You can still play offline. | |
| err.captcha | The security check did not complete. Try again. | |
| err.network | Could not reach the account service. Check your connection, then try again. Your progress on this device is safe. | The bridge is out. |
| err.server | The account service had a problem ({status}). Try again in a moment. | |
| err.link_used | That link has already been used or has expired. Ask for a new one. | |
| err.same_password | That is already your password. Choose a different one. | |
| err.session | You were signed out. Your adventure is safe. Sign in again to keep saving to your account. | |
| err.refused | The save service refused the request ({status}). We will not start a new character until it lets us see yours. | |
| err.name_taken | That name is taken. Try another. | |
| err.unknown | Something went wrong ({code}). Try again. If it keeps happening, copy the details below when you ask for help. | |
| ok.reset_sent | If an account uses that address, a reset link is on its way. The newest email is the one that works. | |
| ok.verify_asked | We asked for a confirmation email to {email}. Open the link on this device if you can. | |
| ok.confirmed | Email confirmed. | Welcome, traveller. |
| ok.password_set | Password changed. Sign in with the new one. | |
| sync.saved | Saved to your account at {time} | |
| sync.saving | Saving to your account... | |
| sync.paused | Not syncing: your progress is saved on this device | |
| offline.badge | Offline profile - saved on this device only | |
| offline.note | No Exchange, trading, duels, chat, rankings or account sync. It never joins an account on its own. | |
| import.confirm | Import this character into your account? A backup of both will be saved first. | |
| details.label | Details for support | (code, status, time; never passwords, tokens or emails) |
The "Details" block is allowed to show the HTTP status, the service's error code and a timestamp. It must be built from an allow-list of fields.

## 7. Loading and waiting states
Every wait has: a visible label, a timeout, a way out. Buttons that start a request disable and change label ("Signing in...") and re-enable on completion. No spinner longer than 8 s without text. Resend and retry show countdowns, not silence. Stepped (not smooth) animation only, off under reduced motion; progress text is the primary signal.

## 8. Keyboard, focus and screen reader
- **Order (E2):** heading (not a stop) → Email → Password → Show password → Forgot password? → Sign in → Create account → Back. E3 and E7 follow the same pattern. Title: menu buttons in visual order, then Settings, Legal.
- **Focus management:** on opening a form by user action focus the first field; **not on page load** (iOS scroll and zoom jump). After a failed submit, focus the error summary (`role="alert"`, `tabindex="-1"`) which lists the problem and links to the field. After a success, focus the next screen's heading. Esc or Back returns one step and restores the previous focus.
- Every input has a visible label (placeholders are never the label), `aria-describedby` for hints and errors; the show/hide toggle is a button with `aria-pressed`; countdowns are announced at start and end only.
- The game canvas is `aria-hidden` while an entry screen is open and inert (no keyboard capture); entry screens are a single `<main>`, one `<h1>` each, regions labelled; sync and loading changes go to a polite live region, errors to an assertive one.
- No timeout shortens a form without a visible warning and extension. No CAPTCHA unless an accessible alternative exists (**outstanding**).
- Screen-reader behaviour of the generated panels is **not yet verified** (matches the Bible's standing caveat).

## 9. iPhone Safari: keyboard and viewport (design intent, **UNVERIFIED on a physical device**)
- Layout units: `100dvh` for the frame, never `100vh`; the form column scrolls inside the frame; the page itself does not scroll.
- When the keyboard opens, use `visualViewport` to keep the focused field and the primary button above the keyboard (button docks to the visual viewport bottom plus `env(safe-area-inset-bottom)`); call `scrollIntoView({block:"center"})` on focus, once.
- Inputs 16 px; `autocapitalize="none" autocorrect="off" spellcheck="false"`; `inputmode="email"`, `enterkeyhint="next"` then `"go"`; real `<form>` with `name`s so password managers and autofill work; Enter submits; values survive errors and rotation.
- Orientation: portrait is primary; landscape moves the scene left and the form right and stays usable at 320 px height by letting the form column scroll.
- Do not rely on `window.open`, third-party cookies or popups; links from mail may open in another browser or in an app's browser, so every link screen must work with **no existing session** (E5 without session).
- Installed web-app mode has separate storage from Safari: sign-in occurs **inside** the installed app.
- The existing viewport tag disables user scaling; browsers may ignore that, but entry screens must remain usable at the largest system text size (**outstanding: verify**).

## 10. Acceptance criteria
- ENT-1 Every screen in section 3 exists with all its states, copy keys from section 6 and no copy outside the deck.
- ENT-2 All controls measure at least 44 px high and 4 px apart at 320, 360, 390, 430 px widths and in landscape (measured by tooling, as for UI-10).
- ENT-3 No horizontal scroll; primary button visible with the keyboard open (emulated; physical iPhone **outstanding**).
- ENT-4 Tab order matches section 8; focus ring visible on every control; screen-reader names for every control.
- ENT-5 Under reduced motion the title is static and no animation runs.
- ENT-6 Interface scale S/M/L does not change world zoom and vice versa; a stored preference is honoured.
- ENT-7 A network error, 5xx or 429 anywhere in section 4 never clears a session (mock-server test).
- ENT-8 No path adopts the offline profile, another account's slot or a legacy slot into an account without E10b (harness cases C3 and C4 plus a new import test).
- ENT-9 The Details block contains only allow-listed fields; a test seeds tokens, an email and an id into a failure and asserts none reach the screen, console or reports.
- ENT-10 A signup-confirmation link, a recovery link and an expired link each end on a screen that finishes the job or explains it, with and without an existing session.
- ENT-11 Palette audit: no new authored colour; contrast of text on paper measured against the 7:1 target.
- ENT-12 Physical iPhone checklist rows for keyboard, safe area, resume after background, Home Screen mode and in-app browser are completed by the owner (**outstanding**).
