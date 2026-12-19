---
title: G4, G6, G8, G11 - what exists, what cannot be done from here, and the reviewed-exclusion position
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# G4, G6, G8 and G11: working position (2026-12-18)

**Nothing in this file is IVPF evidence yet, nothing is verified, and no exclusion is recorded.** It is repo evidence toward four requirements that previously had none. Where a requirement needs facts this session could not obtain, the file says so and lists the owner or reviewer action instead of inventing figures. Requirement text is `IVPF:docs/tracks/game.md` (G4, G6, G8, G11).

**Access limit that shaped this file.** G4 asks for figures "checked on live store pages". On 2026-12-18 a fetch of a Steam store API endpoint failed (`getaddrinfo ENOTFOUND store.steampowered.com`): store hosts are outside this session's allowed network. So no price, review count, score or sales figure appears below, and none may be added from memory. The sourcing step is listed as work for a session or person with store access (section 1).

## Decision summary

| Req | Applicability | Applies to Varath World? | Position | Exclusion? |
|---|---|---|---|---|
| G4 | justify | Yes, if the owner intends any release beyond the shared studio site (owner directive: commercial distribution is an option) | Scoping and method drafted; live-store research not possible here (section 1) | **Not recommended.** Draft rationale in 1.4, **needs principal review** |
| G6 | always | Yes | First-pass rule map for the actual target (web) written; sourcing and professional review outstanding (section 2) | Cannot be excluded |
| G8 | justify | Yes: the game is playable | Protocol, log template and first-session plan written; zero human sessions exist (section 3) | **Cannot honestly be excluded**; G8 text allows exclusion only while nothing is playable |
| G11 | justify | Open: no monetisation is approved (`docs/v2/GOVERNANCE.md` section 1) | Option frame and break-even method written; no numbers (section 4) | **Not recommended yet.** Draft rationale in 4.4, **needs principal review** |

Reminder from IVPF: a deferral does not unblock G14; only verification or a reviewed exclusion of a `justify` requirement does. Excluding G4, G8 or G11 "to speed G14" is not what this file proposes.

## 1. G4 Market and comparable games

### 1.1 What exists
No report. Indirect inputs only: `docs/OSRS_PARITY.md` (the design reference is an existing commercial game, named for mechanics and interface conventions only), `docs/v2/RESEARCH_LOG.md` row R8 (one mobile-HUD source about that reference game), `docs/v2/FIRST_HOUR_ASSESSMENT.md`. None gives price, review or platform data.

### 1.2 Draft player types (assumption, from the repo's own design; to be tested, not facts)
1. Players of classic skill-based browser or mobile RPGs who like long progression and a player economy (what the progression directive targets).
2. Short-session mobile players: one-tap gathering and a compact first town are the design answer (`docs/v2/FIRST_HOUR_ASSESSMENT.md`).
3. Existing studio audience from the idle games sharing sign-in (`README.md`); unknown size.

### 1.3 What a compliant G4 needs and who can do it
| Need | Who | Note |
|---|---|---|
| 6 to 10 comparable games, each with price, platforms, release date, review count and score from the live store page, labelled verified or estimated | A session with store access, or the owner | Pick candidates across: classic-style MMO (browser and mobile), browser MMORPG, idle/progression RPG. Candidate names are not listed here because none has been checked |
| Public sales or follower signals | Same | Label estimates as estimates |
| A statement on demand, with its evidence | Reviewer | Must follow from the table, not precede it |
| Allowed network | Owner | Allow the store hosts you want checked in the cloud session's network settings, or paste page text into the session |

### 1.4 Draft exclusion rationale (NOT in the roadmap; needs review by a roadmap principal)
*Reason that could be offered:* no commercial release is decided; the game ships free on the studio origin today. *Implications:* G6, G10, G11, G22 depend on G4; excluding it means G10's "each must traced to G4 or G8 evidence" can only cite G8, and G22 (go-to-market) could not be written from evidence. *Evidence for the reason:* `docs/v2/GOVERNANCE.md` section 1 item 4 (no monetisation without approval). *Why not recommended:* the owner has named commercial distribution as an option, and a late exclusion would need a new roadmap revision (new digest, new approval). *Status:* **proposal for review, not applied.**

## 2. G6 Platform, store and rating rules

### 2.1 Target facts from the repo (verified by reading files)
- **Platform:** web, mobile-first, no install; PWA manifest exists (`public/manifest.webmanifest`); served from the studio origin `ivstudios.vercel.app/world/` (`README.md`); deploy configs `vercel.json` and `netlify.toml`. No store listing (Steam, Apple, Google) is decided.
- **Accounts and personal data:** shared sign-in with the idle game and Hearthkeep (one Supabase project, email sign-in; `server/SUPABASE.md`); public name registry; presence and chat are publicly readable (`docs/v2/00-baseline-audit.md` trust-boundary table; `docs/v2/FEATURE_INVENTORY.md` row 37: no rate limit or moderation). A device-local "Play offline" door sends nothing (`docs/v2/DECISIONS.md` D-009).
- **Network:** `docs/v2/NETWORK_INVENTORY.md`.
- **Money and random rewards:** no payments, ads or purchases exist. Random drops exist (monster drop tables, `docs/v2/PROGRESSION_AUDIT.md`) and are earned in play, not bought. A player Exchange trades in in-game gold only.
- **AI-generated content:** all art is generated by code at runtime and there are no image assets (`REUSE.md`; `docs/v2/FEATURE_INVENTORY.md` row 40). Code and documents in this repository are written with an AI assistant. Whether either needs disclosure depends on the platform and is a G6 question, not assumed.
- **Accessibility:** `docs/v2/ACCESSIBILITY_AUDIT.md`, `docs/v2/RESEARCH_LOG.md` row R5 (Game Accessibility Guidelines basic tier).

### 2.2 Rule map for the "web only" answer (structure only; each row needs a sourced rule text)
| Area | Applies today? | Varath fact | To source / who |
|---|---|---|---|
| Store submission and content rules | Not while web only | none | Source per store if a store is chosen |
| Age rating | Open | Audience age unknown; violence is fantasy combat | Rating bodies' questionnaires; owner |
| AI-generated content disclosure | Open | see 2.1 | Platform policies if listed; mark for review |
| Monetisation and random-reward rules | Not today | no purchases; drops are earned | Re-open if G11 picks any paid option |
| Refund policy | Not today | free | With G11 |
| Privacy and children's data | **Yes: accounts exist** | email sign-in, public names, public chat, shared project | **Professional review needed**: privacy notice, minimum age, parental consent where children may play, data deletion. No privacy notice or age gate was found in `src/`, `server/` or `public/` on 2026-12-18 (case-insensitive search for privacy, terms of use or service, COPPA, age gate, date of birth, years old, parental, profanity, blocklist; the only hit is unrelated game content in `src/content/spawns.ts`) |
| Accessibility rules | Partly | audit exists | Named guideline check at G17 |
| Moderation of user text | **Yes: public chat and names** | no filter or report path | Design item; Exchange and auth workstreams |

**What closes G6:** the same table with each row sourced (link, date, who read it), unclear rows marked for professional review, and the Owner told which are open. "Web only, no store" is a valid recorded answer.

## 3. G8 Playtest findings

### 3.1 What exists
No human session. `docs/v2/FIRST_HOUR_ASSESSMENT.md` and `docs/v2/generated/first-hour.md` are a scripted bot and a smoke test; the assessment itself says they are not human playtests. `docs/v2/PHYSICAL_DEVICE_CHECKLIST.md` is the outstanding phone checklist (device testing deferred to the slice milestone, D-029; a deferral moves G8's date, it does not satisfy it).

### 3.2 Protocol (so sessions can start without more design)
- **Build:** pin one commit and the deployed URL; record both in every row. Simulations and bots never count.
- **Count and players:** the Owner sets the count (IVPF default 5). Suggested: 3 on a phone (one outside the team), 2 on desktop; person names kept out of the public repository (use P1..P5; the key lives in the private Vault).
- **Log row (copy per session):** date; build commit; device; player type; what they did in order; where they got stuck (with time); what they enjoyed; their words verbatim; defects found, each with a severity and a `DEF-` id in `docs/v2/DEFECT_REGISTER.md`.
- **Script:** fresh character, no coaching, think-aloud, first 20 minutes (the loop assessed in `docs/v2/FIRST_HOUR_ASSESSMENT.md`), then 10 minutes free play; observer notes only.
- **Redaction:** no emails, account names or screenshots showing them in the public repo.

### 3.3 Exclusion
G8 text: "May be excluded, with the reason recorded, while nothing is playable." Varath World is playable, so an exclusion would not meet the requirement's own condition. **No rationale is drafted for exclusion.** If the owner wants the date moved, record a deferral (`--kind deferral`), accepting that G14 waits.

## 4. G11 Business model and pricing

### 4.1 What exists
Constraints only: no monetisation implemented without approval (`docs/v2/GOVERNANCE.md` section 1); zero spend (`docs/v2/GOVERNANCE.md` section 2a); backend runs on a shared Supabase project whose plan and backups are unconfirmed (`docs/v2/DECISIONS.md` open question 2); proprietary IP, no licence granted (D-027). No price, fee or cost figure has been collected.

### 4.2 Option frame (structure; every number is a placeholder the owner or a researcher fills, labelled estimate)
| Option | Description | Price | Store/platform fee | Refund rate | Cost to serve | Break-even |
|---|---|---|---|---|---|---|
| A. Free, studio-hosted (today) | No revenue; portfolio and audience for the idle games | none | none | n/a | hosting plan + Supabase plan + support hours (to be filled) | not applicable: cost is funded, not recovered |
| B. Premium or early access on a web storefront | One-time purchase | `<P>` | `<fee>` | `<r>` | as A plus support | units = fixed cost / (P x (1 - fee) x (1 - r) - variable cost per unit) |
| C. Free with optional cosmetic purchases | Cosmetics only; no power for sale | none | `<fee>` | `<r>` | as A plus payments handling | same formula on average revenue per payer x payer share |

Hours: agent and owner hours behind each option from `docs/v2/ROADMAP.md` once G14 estimates exist. Fixed cost today is zero by directive, so every paid option first needs a spend approval, which is the Owner's.

### 4.3 What closes G11
2 to 3 options with filled, labelled estimates (fee schedules read from the platform pages on a date), break-even in units and hours, and no price committed.

### 4.4 Draft exclusion rationale (NOT in the roadmap; needs review by a roadmap principal)
*Reason that could be offered:* no business model is decided or approved and Varath World is free on the studio origin. *Implications:* G18 (store page), G22 (go-to-market) and G23 (launch gates) lose their commercial input; any later paid release needs a new roadmap revision that carries G11. G14 would map "no business model" as a documented exclusion. *Evidence:* `docs/v2/GOVERNANCE.md` section 1. *Why not recommended yet:* the question is open rather than answered "never", and exclusion forecloses the cheap moment to put numbers to it. **Proposal for review, not applied.** If the owner chooses it, the change is a new roadmap revision with `standard.exclusions` carrying `{id, why, reviewed_by}` and a new digest and approval.

## 5. Evidence-record plan
When the roadmap is in force, record each file in this section's tables as `ivpf standard record ... --kind evidence ... --by claude-varath --evidence <absolute path of a frozen copy>` only after the content is no longer a skeleton. Recording this skeleton as evidence for G4 or G11 would be misleading: use `--kind note` instead.

## 6. Disposition and gap assessment against the gate text (2026-12-18)

**Owner direction recorded** (D-057, D-058): PWA-first distribution; stores are portability notes, not targets, until a separate business decision; Option A retained; payment infrastructure, purchasable random rewards and real-money trading are out of V2. Alternative models stay in the G11 option table as labelled future options.

**Status of the external research (updated 2026-12-19).** The ChatGPT research and corrected break-even arrived and are merged in [research/SECOND_PASS_MERGE.md](research/SECOND_PASS_MERGE.md); byte-identical raw copies with hashes are in `research/raw/`. It is advisory input only (ChatGPT is not a signed principal; nothing here is IVPF-verified). First-pass rows and labels are unchanged; second-pass rows carry the label *VERIFIED (reviewer-reported)* because the reviewer states its text is a transcription, not a new live read. It is recorded as an IVPF advisory note (`standard record ... --kind note`) once registration exists. Of the three open gate items named below, the target player types (G4) and the compliance statements (G6) are now drafted as evidence, and the corrected break-even is adopted (G11); what remains for the gate is the owner's plan cells and a signed principal's verification.

**Gap assessment against the actual acceptance text** (`roadmap.json`; no requirement added or relaxed):

| Gate | Acceptance asks for | First pass has | Still missing for the gate | Blocks |
|---|---|---|---|---|
| G4 (stage 2) | 2-3 target player types; 6-10 comparables with price, platforms, release date, review count and score, sales/follower signals, checked on live pages; each figure labelled; a demand statement with evidence | 7 rows (5 games verified on live Steam/App Store pages, Tibia reported); demand statement limited to what the table supports | named target player types (none written yet); Android and browser-portal rows; two release dates; a stronger demand statement | **G14 path** (unless excluded by a signed roadmap revision, which is not proposed) |
| G6 (stage 2) | per target platform and store: submission and content rules, age-rating process, AI-content disclosure, monetisation and random-reward rules, refund policy, privacy and children's data rules, accessibility rules; unclear items marked for professional review | 51 rows (25 verified, 12 reported, 4 estimate, 10 unknown); unknowns are flagged for professional review, which the gate allows | **accessibility rules are absent from the first pass**; "how the game will comply" statements for the web/PWA target; Google Play and Steam primary pages | **G14 path** for the web/PWA rows and the accessibility rows; store-only unknowns block store submission, not the gate, provided they stay marked for professional review |
| G11 (stage 3) | 2-3 options with price, store fee, expected refund rate, cost to serve, break-even in units and hours, every estimate labelled, no price committed | processor fees, Apple small-business rate, Steam refund rule, hosting plan limits verified; option table; break-even formula and a worked example (ESTIMATE) | owner's plan cells; Google Play/Steam/itch fees; refund rates (ESTIMATE is permitted if labelled); the worked example is to be redone with the corrected break-even once it is supplied | **G14 path** (options may carry labelled estimates; unknown store fees do not block) |

**Implementation blockers vs release blockers.** To verify G4, G6 and G11 the gate needs evidence of the kinds above, each labelled; it does not need every platform page read. Unknown store fees, Play and Steam policy text, and professional review of minimum age, privacy notice and terms are **public-release and commercial-release blockers**, not implementation blockers. The three genuinely open gate items are: target player types (G4), accessibility rules and web/PWA compliance statements (G6), and the owner's plan cells plus the corrected break-even (G11). Whether stores count as G6 "target platforms" is read here as no (D-057); the verifying principal should confirm that reading, and the store rows stay in the document either way so nothing is lost.
