---
title: G11 business model and pricing research (options only, advisory)
type: output
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# G11 business model and pricing: options only

**Status.** Advisory evidence from a cloud research session. Not IVPF-verified. No price, plan or option is chosen or committed. Default remains option A (free, studio-hosted); any paid option needs a separate owner approval. Not legal or tax advice.

**Labels.** VERIFIED = read on the live official page on the read date. REPORTED = secondary source. ESTIMATE = assumption, not a fact. UNKNOWN = not read. All read dates are 2026-12-18. Page text was read through a fetch tool that summarises pages; wording below is quoted from those summaries.

## 1. Current fee schedules actually read

| Provider | Fee / rule | Source URL | Read date | Label |
|---|---|---|---|---|
| Stripe (web card payments) | "2.9% + $0.30 per successful transaction for domestic cards." International-card surcharge, currency-conversion fee, dispute fee not listed on that page | https://stripe.com/pricing | 2026-12-18 | VERIFIED (domestic card rate); others UNKNOWN |
| Stripe disputes | Dispute reverses the payment; Stripe debits payment amount plus a dispute fee; fee amount not stated on the page read | https://docs.stripe.com/disputes | 2026-12-18 | VERIFIED (mechanism); amount UNKNOWN |
| Stripe Tax | Automates sales tax/VAT/GST calculation, registration help, filing; pay-as-you-go or subscription; price not read (see https://stripe.com/tax/pricing, not fetched) | https://docs.stripe.com/tax | 2026-12-18 | VERIFIED (exists); price UNKNOWN |
| Paddle Checkout (merchant of record) | "5% + 50¢ per Checkout transaction"; no monthly fees; Paddle is merchant of record and handles global tax, fraud, chargebacks, buyer support; for products under $10 "contact us for bespoke pricing" | https://www.paddle.com/pricing | 2026-12-18 | VERIFIED |
| Apple App Store Small Business Program | Reduced commission 15% on paid apps and in-app purchases; eligible if prior-calendar-year proceeds up to US$1M (and not above US$1M in current year); standard rate applies to future sales once exceeded; re-qualify the year after. Standard rate not stated on pages read | https://developer.apple.com/app-store/small-business-program/ and https://developer.apple.com/app-store/business-models/ | 2026-12-18 | VERIFIED (15% and threshold); standard rate UNKNOWN |
| Apple Developer Program | "99 USD per membership year"; fee waiver for eligible nonprofits, accredited educational institutions, governments | https://developer.apple.com/programs/whats-included/ | 2026-12-18 | VERIFIED |
| Google Play service fee and registration fee | Not read (support.google.com and play.google.com unreachable; developer.android.com pages read contain no fee figures) | n/a | 2026-12-18 | UNKNOWN |
| Steam Direct fee and revenue share | Not read (partner.steamgames.com unreachable) | n/a | 2026-12-18 | UNKNOWN |
| itch.io revenue share and fees | Not read (itch.io unreachable) | n/a | 2026-12-18 | UNKNOWN |
| Taxes (high level) | Stripe: tax is a separate product the seller configures (Stripe Tax). Paddle: merchant of record handles global tax. Apple/Google/Steam/itch: UNKNOWN from pages read. Vercel and Supabase prices are stated excluding taxes (Vercel page) | URLs above | 2026-12-18 | VERIFIED for Stripe/Paddle/Vercel statements; others UNKNOWN |

## 2. Refund policies

| Provider | Policy as read | Source URL | Label |
|---|---|---|---|
| Steam | Refund "within two weeks of purchase and with less than two hours of playtime"; requests outside may still be reviewed; Early Access: two-hour limit, 14 days from release date for pre-release titles; DLC refundable if unused; subscriptions within 48 hours | https://store.steampowered.com/steam_refunds/ | VERIFIED |
| Stripe | "no costs for issuing a refund" for cards, but "payment processing and currency conversion costs from the original transaction are not returned" | https://stripe.com/pricing | VERIFIED |
| Paddle | As merchant of record it handles chargebacks and buyer support; refund terms not read | https://www.paddle.com/pricing | UNKNOWN (refund terms) |
| Apple | Refund page fetch returned Page Not Found (https://developer.apple.com/support/refund/); policy not read | n/a | UNKNOWN |
| Google Play, itch.io | Unreachable | n/a | UNKNOWN |
| Typical refund rates per platform | Not found on any official page read | n/a | UNKNOWN (the worked example uses an ESTIMATE) |

## 3. Option frame (section 4.2 of GATES_G4_G6_G8_G11.md)

I did not have that file in scope for this task, so this table is a self-contained frame to be pasted into it.

| Option | What it is | Fee/processing path read | Comparable prices read on a page | Notes |
|---|---|---|---|---|
| A. Free, studio-hosted (today) | No payments | None | n/a | Cost is hosting/backend only (section 4) |
| B. One-time premium / early access | Pay once | Stripe 2.9% + $0.30 (VERIFIED) or Paddle 5% + $0.50 (VERIFIED); store routes: Apple 15% only under the Small Business Program (VERIFIED), others UNKNOWN | Steam: FINAL FANTASY XIV Online $19.99; Project Zomboid $24.99 list (sale price shown $16.74); Enshrouded $39.99 list; Hades II $29.99 list (these are Steam search-page listings, not comparable browser RPGs; sale prices vary) | Steam two-hour/14-day refund window applies if sold there. No browser-RPG one-time price read |
| C. Free with cosmetic-only purchases | In-app/web purchases of cosmetics | Same processors; Apple IAP 15% under programme | Old School RuneScape (Steam): Free to Play, 1-Month Membership $14.99, 12-Month Membership + OST $131.88, pack $17.08 shown as 32% off $24.98. MapleStory and Warframe appear as Free in the Steam search list (cosmetic prices not read) | OSRS membership unlocks content, so it is not cosmetic-only; shown only as a price comparison. Steam page (accessed 2026-12-18): "Very Positive, 82% of 18,551" all English reviews. Source https://store.steampowered.com/app/1343370/ |
| D. Other | Membership/subscription (as OSRS), donations, pay-what-you-want | itch.io terms UNKNOWN | OSRS membership prices above | No other evidence read |

Search-page source: https://store.steampowered.com/search/?filter=topsellers&category1=998&genre=RPG (read 2026-12-18; prices were a snapshot including sales, and the page did not identify 2D or browser games). Label: VERIFIED as a listing snapshot, weak as a comparable.

## 4. Hosting and backend cost drivers (static client plus hosted Postgres/auth)

Plan cells for the owner's actual plan are `<owner to fill>`.

### 4.1 Plan limits read

| Item | Limit / price as read | Source | Label |
|---|---|---|---|
| Vercel Hobby | $0/mo; Fast Data Transfer first 100 GB; CDN requests first 1,000,000; function invocations first 1,000,000; Fast Origin Transfer first 10 GB; cannot buy extra usage; a Hobby team exceeding limits can be paused and in most cases waits 30 days. Commercial-use restriction: not stated on pages read, UNKNOWN (check Vercel terms) | https://vercel.com/pricing , https://vercel.com/docs/plans/hobby , https://vercel.com/docs/limits/fair-use-guidelines | VERIFIED |
| Vercel Pro | $20/mo with $20 included credit; function invocations $0.60 per 1M; Active CPU from $0.128/hr; Fast Origin Transfer from $0.06/GB; Fast Data Transfer shown as "Flat Rate CDN", overage rate not read; developer seats $20/user/month | same | VERIFIED; FDT overage UNKNOWN |
| Cloudflare Pages | Static asset requests "free and unlimited" on free and paid plans; Functions count against Workers quota; Workers Free 100,000 requests/day; Workers Paid from $5/mo with 10M requests/month then $0.30 per additional million; Pages Free 500 builds/month, 20,000 files per site | https://developers.cloudflare.com/pages/functions/pricing/ , https://developers.cloudflare.com/pages/platform/limits/ , https://www.cloudflare.com/plans/developer-platform/ | VERIFIED |
| Supabase Free | $0; Auth 50,000 MAU; database 500 MB; egress 5 GB (+5 GB cached); storage 1 GB; 2 active projects; "Free projects are paused after 1 week of inactivity" | https://supabase.com/pricing | VERIFIED |
| Supabase Pro | From $25/month; 100,000 MAU then $0.00325 per MAU; 8 GB disk then $0.125/GB; egress 250 GB then $0.09/GB; cached egress 250 GB then $0.03/GB; storage 100 GB then $0.0213/GB; $10/month compute credit covers one Micro; paid projects not paused | https://supabase.com/pricing | VERIFIED |
| Supabase MAU definition | Distinct users who sign in or refresh their token in the billing cycle, counted once per cycle | https://supabase.com/docs/guides/platform/manage-your-usage/monthly-active-users | VERIFIED |
| Supabase compute sizes | Nano (Free) $0, 60 default connections; Micro ~$10, 1 GB RAM, 60; Small ~$15, 2 GB, 90; Medium ~$60, 4 GB, 120; Large ~$110 dedicated 2 vCPU, 160 | https://supabase.com/docs/guides/platform/compute-and-disk | VERIFIED (approximate "~" as stated) |

### 4.2 Cost-driver formulas (inputs are labelled; values are the owner's to supply)

- Static bandwidth GB/month = MAU x S x B / 1024, where S = sessions per player per month and B = MB transferred per session (first load + updates; service-worker caching lowers it). All three inputs UNKNOWN until measured.
- Egress from database = MAU x S x R x K / 1024^2, where R = API requests per session and K = KB per response. UNKNOWN until measured.
- Auth cost above quota = max(0, MAU - quota) x $0.00325 (Pro rate, VERIFIED); quota 50,000 Free, 100,000 Pro.
- Database size GB = players with cloud save x average profile KB / 1024^2 plus exchange rows. UNKNOWN.
- Fixed plan costs = the sum of the plan prices above.

### 4.3 Per-tier table

| Monthly active players | Supabase auth MAU vs plan quota (read) | Static hosting vs plan limit (read) | Bandwidth, DB size, egress at this scale | Owner's plan and monthly cost |
|---|---|---|---|---|
| 100 | 100 is under 50,000 (Free quota) | Under Vercel Hobby 100 GB and 1M requests unless S x B is very large | Depends on S, B, R, K: UNKNOWN | `<owner to fill>` |
| 1,000 | 1,000 is under 50,000 | Same check: 1,000 x S x B / 1024 GB against 100 GB | UNKNOWN | `<owner to fill>` |
| 10,000 | 10,000 is under 50,000 | Same check at 10,000 x S x B / 1024 GB against 100 GB | UNKNOWN | `<owner to fill>` |

Note: Auth MAU does not reach any plan quota read at these tiers; the practical limits are the 500 MB Free database, 5 GB Free egress, one-week Free-project pausing (which affects an always-on game), and the Vercel Hobby no-extra-usage cap. Whether Hobby terms permit a monetised game is UNKNOWN.

## 5. Break-even formula and worked example

**Per-purchase net with refunds.** n = (1 - r) x P - f, where
- P = price per unit charged (owner choice; none committed).
- r = refund rate as a fraction of purchases (UNKNOWN; ESTIMATE below).
- f = processor fee per transaction = (p x P) + c, with p the percentage and c the fixed fee. For Stripe p = 0.029, c = 0.30 (VERIFIED). For Paddle p = 0.05, c = 0.50 (VERIFIED). This assumes the fee is not returned on refund; Stripe's page says original processing cost is not returned (VERIFIED); Paddle refund treatment UNKNOWN. Tax is excluded.

**Break-even in units.** U = (F + h x w) / n per month, or U_total = (D + F x m) / n over m months, where
- F = fixed monthly costs (hosting, backend; section 4; `<owner to fill>`).
- h = owner hours per month of upkeep, w = value per hour the owner assigns (default 0 under the zero-spend rule).
- D = one-off cost already sunk or to recoup (for example build hours H x w, plus any one-off store fee such as Apple's US$99/year, VERIFIED).

**Break-even in hours.** Hours of upkeep covered by revenue = (U x n - F) / w for w > 0, and the build-hours recouped = (U x n - F x m) / w.

**Worked example (ESTIMATE; all inputs are assumptions, not recommendations):**
- P = $12 (ESTIMATE, no price committed), r = 5% (ESTIMATE), F = $25/month (ESTIMATE, matching the Supabase Pro starting price read), w = $20/hour (ESTIMATE), H = 300 build hours (ESTIMATE), h = 0.
- Stripe: f = 0.029 x 12 + 0.30 = $0.648; n = 0.95 x 12 - 0.648 = $10.752. Monthly break-even on F: 25 / 10.752 = 2.33, so 3 units/month. Recouping D = 300 x 20 = $6,000: 6000 / 10.752 = 558.0, so 559 units.
- Paddle: f = 0.05 x 12 + 0.50 = $1.10; n = 0.95 x 12 - 1.10 = $10.30. Monthly: 25 / 10.30 = 2.43, so 3 units/month. Recouping $6,000: 6000 / 10.30 = 582.5, so 583 units.
- Reading it: a $12 price on Paddle is close to the "under $10 bespoke pricing" note on the Paddle page; no inference drawn.

## Sources refused or unreachable

- support.google.com (Google Play fee page): host did not resolve in this session.
- play.google.com: did not resolve.
- partner.steamgames.com (Steam Direct, revenue share): did not resolve.
- itch.io: did not resolve.
- developer.apple.com/support/refund/ and developer.paddle.com/concepts/sell/merchant-of-record: pages returned not found; Apple refund policy and Paddle MoR page not read.
- developer.android.com/distribute and /distribute/play-billing were reachable but contain no fee figures.

## What is still missing

- Google Play service fee tiers and registration fee; Steam Direct fee and revenue share and recoup rule; itch.io revenue share; Apple standard (non-programme) commission; Apple, Google, itch.io and Paddle refund policies; Stripe dispute fee and international/currency fees; Stripe Tax price.
- Refund rates by platform: no official source read.
- Prices of comparable browser or mobile skill-based MMORPGs on their own pages (only Steam listings and one Steam F2P membership read).
- Vercel Hobby commercial-use terms; Vercel Fast Data Transfer overage; measured S, B, R, K inputs; owner's plan names and costs, jurisdiction and entity type (`<owner to fill>`); GATES_G4_G6_G8_G11.md section 4.2 was not opened.
- Any decision on whether a paid option is wanted at all.

## Second advisory pass (added 2026-12-19)

A second advisory pass from ChatGPT (reviewer, not a principal) was merged without changing any row above: see [SECOND_PASS_MERGE.md](SECOND_PASS_MERGE.md), section for G11. Its rows are labelled *VERIFIED (reviewer-reported)*; rows where both passes agree are marked AGREES. Raw files: `raw/CHATGPT_EXTERNAL_RESEARCH_2026-12-18.md`, `raw/CHATGPT_BREAK_EVEN_2026-12-18.md`.

**Break-even method superseded (2026-12-19):** the worked example and formulas in the break-even section above were the first-pass version (labour h = 0). The corrected worksheet, with economic break-even and capacity table, is adopted in SECOND_PASS_MERGE.md 4.1-4.2; its figures were reproduced independently. Inputs remain ESTIMATE.
