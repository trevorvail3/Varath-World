# Second advisory pass: merge of ChatGPT's external research and break-even worksheet (G4, G6, G11)

Received 2026-12-19 (owner attachments). Read-through and arithmetic check: 2026-12-19 by Claude. **Status: advisory evidence, not IVPF-verified.** It is recorded as an advisory note once IVPF registration exists (`standard record ... --kind note`, `OWNER_COMMANDS.md`); until then this file and the raw copies are the record. ChatGPT is an independent advisory reviewer, not a signed principal.

## 1. Provenance and handling

| Item | Value |
|---|---|
| Raw copy, research | `raw/CHATGPT_EXTERNAL_RESEARCH_2026-12-18.md`, sha256 `e5439467099ea5e04405c03e152e8d62b7eb9339b4322558465f11242d8360b0` (byte-identical to the attachment) |
| Raw copy, worksheet | `raw/CHATGPT_BREAK_EVEN_2026-12-18.md`, sha256 `d13c66ea7600d931b1c9df0bf2edd9c6727099ae4902b7ece84ebd559f80dc71` (byte-identical) |
| Raw files | Never edited. All corrections live in this file and in the dated sections appended to the first-pass documents. |
| Label rule | ChatGPT's own header says its text "is a consolidated transcription of the earlier browsing review, not a new live-source verification". So its VERIFIED means *the reviewer reported reading the page*. In this repository such a row is recorded as **VERIFIED (reviewer-reported)**. Claude did not re-read any of these pages in this pass (no new research cycle was run). Nothing is promoted to plain VERIFIED. |
| Agreement rule | Where the first pass (tool-read by Claude, 2026-12-18) and the second pass independently report the same figure, the row is marked **AGREES**: two separate tool-extracted reads, still not a human read. |
| First-pass labels | Unchanged. Where the second pass fills an UNKNOWN, the first-pass row keeps UNKNOWN and gains a pointer to the new row. |

## 2. G4: market

Second pass has 10 rows; 5 are new to the first pass, 5 overlap.

| Second-pass row | vs first pass | Disposition |
|---|---|---|
| Old School RuneScape, Steam ($14.99/mo, $131.88 annual + soundtrack) | AGREES (first pass: same figures) | Keep first-pass row (it also has rating and review count; the second pass has none: UNKNOWN independently) |
| Old School RuneScape, iOS ($12.49 or $14.99; $29.99 three months; Bond $8.99/$9.99) | AGREES | Keep |
| Melvor Idle, Steam ($9.99; $3.99 promotion) | AGREES | Keep |
| Melvor Idle, iOS ($9.99 upgrade; $13.90 expanded; $4.99 DLC) | AGREES | Keep |
| Idle Clans, Android (qualitative reviews dated 9 Oct, 14 Oct, 5 Dec 2026) | NEW. First pass had Idle Clans only on Steam (74% of 1,762) and could not read Google Play | Added as **VERIFIED (reviewer-reported), qualitative only**. Answers the open Android and mobile-review gap in part; ratings, installs and own-site price remain UNKNOWN |
| Guild Idle (itch.io, free browser idle RPG, account-free local saves) | NEW | Added; fills the browser-portal category the first pass called thin. Qualitative; no counts |
| Realm of Idling (itch.io, free multiplayer idle RPG; "17 skills, 700+ items" is the developer's own claim) | NEW | Added as an advertised claim, not a measurement. **Citation weakness:** the URL given is an itch.io profile root, not a game page; recheck before relying on it |
| Tibia | Both UNKNOWN for price | Unresolved in both passes |
| RuneScape, Eldevin | Second pass: "Not confirmed". First pass read both live (81% of 22,295; 79% of 1,806) | Keep first-pass rows. The second pass adds nothing |

What changed for the gate: the "browser-portal" and "Android" holes are partly filled (qualitatively, not numerically). The second pass adds **no** new price, rating or count, so the demand statement does not get stronger. It also warns, correctly, that free browser alternatives exist and that "no optional purchases" is not established. The differentiator (active skill progression with offline-first mobile browser play) stays a *hypothesis to test in G8*, not a finding.

## 3. G6: platform rules

Second pass has 29 rows. Mapping to first-pass row numbers (`G6_PLATFORM_RULES_RESEARCH.md`):

| Area | Second-pass result | First-pass row | Effect |
|---|---|---|---|
| Apple UGC 1.2, deletion 5.1.1(v), wrapper 4.2 | Same rules | 1, 2, 3 | AGREES |
| Apple 4.7 (HTML5 mini games) | UNKNOWN | 4 | Both passes unresolved; professional review |
| Google UGC / user policy | VERIFIED (reviewer-reported) | 5 (was UNKNOWN: page unreachable) | **Fills a gap** |
| Google deletion and Data safety | VERIFIED partial | 35 (was UNKNOWN) | Fills part; full form requirements pending |
| Google target API 36 from 31 Aug 2026 | Reported | 40 | AGREES |
| Google TWA | Technical compatibility does not establish store acceptance | 6, 46 | AGREES, qualification kept |
| Google runtime-AI policy | VERIFIED; hosting-only content outside that policy; no runtime AI today | 20 | AGREES |
| Google billing and paid random-reward odds disclosure | VERIFIED | 25 (was 2019 secondary source), 48 | Upgrades the source. **Citation oddity:** the same URL (`.../answer/18977446`) is given for UGC and for billing/random rewards. One page covering both is possible but unusual; recheck when needed |
| Steam onboarding (identity, bank, tax, agreement, fee) | VERIFIED | 8 (was UNKNOWN) | Fills a gap |
| Steam AI content survey | VERIFIED; live generation needs safeguards; efficiency tools distinguishable | 17, 21 | Fills 17; AGREES with 21 |
| IARC | VERIFIED | 13, 14 | AGREES (first pass was a Wikipedia read) |
| ESRB Users Interact / random-item notice | VERIFIED | 15, 26 | Upgrades 26 from REPORTED |
| PEGI fantasy violence criteria | VERIFIED | 16 | AGREES |
| COPPA, UK Children's Code, GDPR Arts 3, 8, 13, 17 | VERIFIED | 37, 38, 39 | AGREES |
| UK storage-consent necessity exemption | VERIFIED | 51 (first pass cited ePrivacy Art. 5(3) only) | Adds a UK source |
| EU ePrivacy national implementation | UNKNOWN | 51 | Unresolved in both; professional review |
| Safari/PWA storage (2020 ITP post) | VERIFIED historical; "current behaviour needs testing" | 44 | AGREES. Still needs a test on a real WebKit device |
| Vercel Hobby noncommercial | VERIFIED | `G11_HOSTING_TERMS.md` | AGREES (first pass quotes the clause) |

**Not rechecked by the second pass (its own list):** Apple age tiers, detailed privacy labels, private-browsing behaviour, current PWA install criteria, Apple payment exceptions, Steam developer trading rules, Google minimum functionality. These stay at first-pass labels. The first-pass accessibility file (`G6_ACCESSIBILITY_RULES.md`) is not touched by the second pass: it still has 13 UNKNOWN rows.

**Net:** the second pass moves roughly seven first-pass UNKNOWN rows to reviewer-reported VERIFIED (5, 8, 17, 25, 26, 35 partly, 48 partly), and changes no first-pass fact. It does not touch the open G6 gate items: "how the game will comply" statements and accessibility rules (drafted in `evidence/G6_COMPLIANCE_STATEMENTS.md`). Rating, privacy-policy, minimum-age and territorial questions remain professional review; "no rating assigned" stands.

## 4. G11: money

| Item | Second pass | First pass | Disposition |
|---|---|---|---|
| Stripe domestic | 2.9% + $0.30 | same | AGREES |
| Stripe international (+1.5%), conversion (+1%), disputes ($15 received; $15 counter, returned if won) | New | UNKNOWN | **Fills a gap** (reviewer-reported) |
| Stripe refund treatment | UNKNOWN | First pass: "no costs for issuing a refund, original processing cost not returned" read on stripe.com/pricing | **Keep first pass (more specific)**. Stripe Tax price still UNKNOWN in both |
| Paddle | 5% + $0.50; bespoke below $10 | same | AGREES |
| Paddle refunds | "Generally non-refundable unless legally required; discretionary requests within 14 days" | UNKNOWN | **Caution:** this is Paddle's *buyer* refund policy. It does not say whether Paddle returns its fee on a refund, so the fee-retention assumption for Paddle stays unconfirmed (the worksheet admits this) |
| Apple standard 30% | New | UNKNOWN | Fills a gap (reviewer-reported) |
| Apple Small Business 15% up to $1M; $99/year | same | same | AGREES |
| Apple refunds | request service, no universal window | UNKNOWN | Fills a gap, process only |
| Google $25 registration | New | UNKNOWN | Fills a gap |
| Google legacy 15% on first $1M, 30% above | New | UNKNOWN | Fills a gap |
| Google "updated fees" (10% subscription; 20%/25% standard; plus 5% billing) | "VERIFIED partial; confirm territory/cohort" | UNKNOWN | **Do not use in a calculation.** Reviewer itself says it is partial and regional |
| Google refunds (48 hours) | New | UNKNOWN | Fills a gap |
| Steam Direct $100, recoupable after $1,000 adjusted gross revenue | New | UNKNOWN | Fills a gap |
| Steam revenue share | UNKNOWN | UNKNOWN | Open in both |
| Steam refunds | under two hours; window recheck incomplete | two weeks and under two hours | First pass is more complete; keep |
| itch.io | 0 to 100% configurable, default 10%; typical processing 2.9% + $0.30 | UNKNOWN | Fills a gap |
| Vercel Hobby | personal noncommercial | quoted clause (Sec. 4) | AGREES |
| Cloudflare static / Workers | free unlimited static requests; Workers $5 minimum | same | AGREES |
| Supabase Free / Pro and allowances | same figures | same | AGREES |
| Supabase compute and MAU definition | UNKNOWN independently | First pass read both (MAU definition, compute sizes) | **Keep first pass** |

The second pass leaves "Actual plan/cost" and "Jurisdiction/entity" as `<owner to fill>`. That is owner input, listed in the owner package, not research.

### 4.1 Break-even worksheet: adopted, arithmetic reproduced

The corrected worksheet **replaces** the first-pass break-even method (first pass assumed h = 0 and had no economic or hours view). The formulas are adopted unchanged; Claude re-computed every worked-example figure independently (Python, 2026-12-19) and all match: fee $0.648 / $1.10; contribution $10.752 / $10.30; cash break-even 3 / 3; labour-only recovery 559 / 583; economic break-even 12 / 13; 12-month recovery $7,500 and 698 / 729 purchases; capacity table 4 / 40 / 400 GB static and 0.3 / 3 / 30 GB backend.

All inputs remain ESTIMATE; no price is selected. Extra sensitivity (same F = $25, w = $20, H = 300, h = 5, m = 12, r = 5%; Claude's computation; ESTIMATE):

| Price P | Processor | Net per sale n | Cash break-even (units/month) | Economic break-even (units/month) | 12-month recovery (units) | Owner hours covered by 1,000 sales |
|---:|---|---:|---:|---:|---:|---:|
| $5 | Stripe | $4.305 | 6 | 30 | 1,743 | 214 |
| $5 | Paddle | $4.00 | 7 | 32 | 1,875 | 199 |
| $12 | Stripe | $10.752 | 3 | 12 | 698 | 536 |
| $12 | Paddle | $10.30 | 3 | 13 | 729 | 514 |
| $20 | Stripe | $18.12 | 2 | 7 | 414 | 905 |
| $20 | Paddle | $17.50 | 2 | 8 | 429 | 874 |

Reading it honestly: the break-even point is dominated by **owner labour**, not fees. Cash break-even is 2 to 7 sales a month at any plausible price, but recovering 300 build hours at $20/hour takes roughly 400 to 1,900 sales. For a free studio-hosted Option A (the standing decision, D-058) there is no sales break-even at all: the question is only whether the cash cost to serve stays near zero. The $5 / Paddle row sits below Paddle's published "bespoke pricing under $10" note, so it is not a usable figure. Refund fraction, dispute loss, variable servicing and taxes are zero or omitted and understate cost.

### 4.2 Capacity worksheet: what it says about hosting

Using the worksheet's example inputs (S = 20 sessions, B = 2 MB static per session, a = 0.5 online, R = 100 requests, K = 3 KB; all ESTIMATE):

| Monthly players | Static GB | Backend GB | Against Vercel Hobby (100 GB included transfer) | Against Supabase Free (5 GB uncached egress) |
|---:|---:|---:|---|---|
| 100 | 4 | 0.3 | within | within |
| 1,000 | 40 | 3 | within | within |
| 10,000 | 400 | 30 | **over 4x** | **over 6x** |

Two points the worksheet does not make. (1) B = 2 MB per session is deliberately pessimistic: today's client is 2.59 MB raw / roughly 0.46 MB gzipped for the main chunk, and with the service worker the install/offline work (DEF-37, now a core requirement) will add, repeat sessions download almost nothing, so static transfer would be much lower than 400 GB. That is a measurable claim for the performance task, not something to assume. (2) Cloudflare's static requests are unlimited, so a hosting change removes the static-transfer constraint, not the backend one. Hosting migration and paid plans remain unauthorized (D-059).

## 5. Remaining uncertainties (nothing here is hidden)

- Every second-pass figure is a model-assisted read reported by a reviewer who says it is a transcription; none is a human page read. Load-bearing numbers must be rechecked by eye before any decision uses them.
- Still UNKNOWN in both passes: Tibia price; Steam revenue share; Stripe Tax price; refund rates (all stores); Apple 4.7 applicability; EU ePrivacy national rules; Google updated-fee cohort; Android ratings and installs; all numeric demand evidence.
- Two citation weaknesses to recheck: the Realm of Idling profile-root URL; the single Google URL used for two different policy areas.
- Owner cells (plan names and costs; jurisdiction and entity) are still `<owner to fill>`.
- No price, store route, payment processor, wrapper or hosting change is authorized by any of this.
