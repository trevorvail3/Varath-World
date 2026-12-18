---
title: Consolidated external research brief for G4, G6 and G11
type: spec
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# One research brief: G4 market, G6 platform and rating rules, G11 business model

**Purpose.** The IVPF game track needs facts this cloud session cannot fetch (store and platform hosts are outside its network). This brief lets an external researcher, such as ChatGPT acting as the advisory reviewer (`REVIEWERS.md`), collect them in one pass so the owner does not have to. Researcher output is **advisory evidence**, not IVPF verification; a signed principal still verifies.

**Hand-off rules.** Give the researcher this file only. It contains no secrets and no private material; do not add any. Ask for answers in the table formats below. Every claim needs a source URL, the date it was read, and a label: **VERIFIED** (read on the live page), **REPORTED** (secondary source), or **ESTIMATE**. No figure from memory. Unknown is an acceptable answer.

**Facts about the game the researcher may use.** Varath World: a 2D top-down tile-based RPG with skill training, combat, crafting, a player-to-player item and gold exchange, quests, bosses; browser-first and mobile-first, installable as a web app, playable offline against a local profile, optional online account (email sign-in) for cloud saves and the exchange. Runs today free on the studio's own web origin. All art is generated in code; code is written with an AI assistant. Design inspiration is a long-running classic skill-based MMORPG (name it only as a comparison). No payments, ads or purchases exist. Proprietary IP; no licence granted. Zero-spend constraint applies to development; any paid option needs a separate owner approval.

## Part 1 — G4: market and comparable games
**Questions.** 1) Which 6–10 games are the closest comparables across: (a) classic-style skill-based MMORPGs on web, (b) the same on mobile, (c) browser MMORPGs, (d) idle/incremental progression RPGs with an economy? 2) For each: platform(s), release date, business model, price or monetisation, store rating and review count, any public player-count/sales/follower signal. 3) What do reviews say players like and dislike about mobile versions of long-progression RPGs (control, session length, monetisation complaints)? 4) What gap, if any, does Varath World's combination fill, supported by the table, not asserted?
**Required evidence.** Live store/listing pages and the game's own site, date-stamped. **Markets/platforms to check:** web (own site, itch.io, browser-game portals), Google Play, Apple App Store, Steam (only as comparison for premium/early-access pricing). **Source expectations:** primary pages first; analytics sites are REPORTED at best.
**Output table:** `game | platform | released | model | price | rating | reviews | signal | source URL | read date | label`.

## Part 2 — G6: platform, store and rating rules
**Questions, for each target** (web on own origin; installable PWA; Google Play via a wrapper; Apple App Store via a wrapper; Steam if later): 1) Submission requirements and review rules that affect this game (user-generated text/chat, accounts, account deletion, trading between players). 2) Content/age-rating process and the likely rating for fantasy combat violence, with the questionnaire name. 3) Rules on AI-generated content and disclosure. 4) Rules for random rewards and any in-game economy where items have no cash value. 5) Privacy: store privacy labels / data-safety forms; requirements for an in-app account-deletion path; children's-data rules in the owner's jurisdiction and the main player jurisdictions (US, UK/EU) — summarise, name the rule, flag for professional review; **do not give legal advice**. 6) Minimum technical rules (target API levels, wrapper restrictions on web-only apps, offline expectations, payment-system rules if purchases are ever added). 7) What a web-only release requires: privacy notice, terms, minimum age, cookies/local-storage notice.
**Evidence:** the platform's own policy pages with section names, read date. **Output table:** `area | platform | rule (quoted briefly) | applies to Varath? | source | read date | label | needs professional review?`.

## Part 3 — G11: business model and pricing (options only; no commitment)
**Questions.** 1) Current fee schedules: web payment processors, Apple, Google, Steam, itch.io (percentages, thresholds, small-business programmes, taxes at a high level). 2) Typical refund rates/policies per platform. 3) For each option — A free studio-hosted (today), B one-time premium/early access, C free with cosmetic-only purchases, D any other option the evidence supports — the prices comparable games actually charge. 4) Hosting and backend cost drivers at 100 / 1,000 / 10,000 monthly active players for a static web client plus a hosted Postgres/auth backend: **give the pricing pages and formulas; the owner's current plans are unknown to the researcher — leave plan cells as `<owner to fill>`**. 5) Break-even formula in units and hours with every input labelled.
**Output:** the option frame table in `GATES_G4_G6_G8_G11.md` section 4.2 filled with labelled values; break-even worked example with stated assumptions.

## What the owner still has to supply
Supabase and hosting plan names/costs (`<owner to fill>`), the owner's jurisdiction and entity type, and whether any paid option is wanted at all (default: none, G11 option A).

## How results are recorded
Paste the researcher's tables into a note file, add the sha256 and the reviewer name, and record with `ivpf standard record ... --kind note` (advisory); only after a roadmap principal reviews do they become `--kind evidence` (see `OWNER_COMMANDS.md`). The researcher is never a principal and never signs.
