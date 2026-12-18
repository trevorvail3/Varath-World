---
title: G11 Hosting Terms Research (Vercel Hobby, Cloudflare Pages/Workers Free)
type: output
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# G11 hosting terms research

Read date for every VERIFIED row: 2026-12-18. Pages were read through a fetch tool that summarises page text with a small model; quotes below are as returned and should be re-checked against the live page before any decision. Not legal advice; items marked REVIEW need professional review.

## Findings table

| Item | Wording / value | URL | Read date | Label |
|---|---|---|---|---|
| Vercel Hobby: use restriction | "You shall only use the Services under a Hobby plan for your personal or non-commercial use." (Sec. 4) | https://vercel.com/legal/terms | 2026-12-18 | VERIFIED |
| Vercel Hobby: discretion | "We offer a free Hobby plan at our sole discretion." (Sec. 4) | https://vercel.com/legal/terms | 2026-12-18 | VERIFIED |
| Vercel Hobby: other terms apply | "The Hobby plan is subject to all provisions of these Terms of Service, unless expressly stated otherwise." | https://vercel.com/legal/terms | 2026-12-18 | VERIFIED |
| Definition of "commercial" (ads, donations, sales, revenue, "any employee") | Terms do not define "commercial use"; no mention of ads or donations; "revenue" absent. Only the Sec. 4 sentence above. Whether free-to-play with future ads/IAP/donations counts is therefore NOT stated. REVIEW | https://vercel.com/legal/terms | 2026-12-18 | VERIFIED (absence) / interpretation UNKNOWN |
| Vercel: consequence of Hobby violation | "We reserve the right to disable or remove any Project or website deployment on the Hobby plan" (Sec. 4) | https://vercel.com/legal/terms | 2026-12-18 | VERIFIED |
| Vercel: termination | "Vercel may terminate your account and this Agreement immediately if you exceed any Vercel limits" (Sec. 19.1); termination also on ten (10) days' notice for breach | https://vercel.com/legal/terms | 2026-12-18 | VERIFIED |
| Vercel fair-use anchor | Terms contain only an anchor `#fair-use` in Sec. 8 (Acceptable Use); no standalone fair-use text found | https://vercel.com/legal/terms | 2026-12-18 | VERIFIED (absence) |
| Vercel fair-use doc | Page states usage guidelines per plan; "Examples of fair use" / "Never fair use" headings came back empty (content not extracted). Says Hobby team that exceeds limits can be paused; typically wait 30 days. Last updated shown 2026-12-15 | https://vercel.com/docs/limits/fair-use-guidelines | 2026-12-18 | VERIFIED (partial) |
| Vercel Hobby included usage | Fast Data Transfer first 100 GB; Fast Origin Transfer 10 GB; CDN Requests 1,000,000; Function Invocations 1,000,000; Active CPU 4 CPU-hrs; Deployments/day 100; Domains/project 50; Projects 200 | https://vercel.com/docs/plans/hobby | 2026-12-18 | VERIFIED |
| Vercel Hobby doc: commercial wording | Hobby doc page (as extracted) says "free", lists usage; no commercial-use wording extracted | https://vercel.com/docs/plans/hobby | 2026-12-18 | VERIFIED (absence in extract) |
| Vercel pricing page: Hobby description | "The perfect starting place for your web app." Does not describe Hobby as non-commercial on that page (as extracted) | https://vercel.com/pricing | 2026-12-18 | VERIFIED |
| Vercel Pro entry price | "$20/mo." on pricing page; Hobby doc says developer seats "$20 per user / month", Viewer seats free | https://vercel.com/pricing ; https://vercel.com/docs/plans/hobby | 2026-12-18 | VERIFIED |
| Private GitHub repo / Git-author / collaborator extra Hobby restriction | NOT found in Terms (no Git, private repo, commit author wording). GitHub integration doc: a personal-repo Collaborator "cannot create new Vercel projects from that repository"; org repos need Owner or Member with write/admin; outside collaborators cannot import. No Hobby-specific private-repo or commit-author deployment block found on this page. Any such historic rule (commit author must be team member) is UNKNOWN here | https://vercel.com/docs/git/vercel-for-github | 2026-12-18 | VERIFIED (what is stated) / Hobby-specific rule UNKNOWN |
| Cloudflare Terms: commercial restriction on free plan | No commercial-use prohibition for free services found. Closest: Sec. 2.2.1(h) bars "process or collect personal or business credit card information on any web property that is receiving Free Services." Sec. 2.2.1(a) bars "rent, lease, loan, export, or sell access to the Services to any third party." (resale, all users) | https://www.cloudflare.com/terms/ | 2026-12-18 | VERIFIED |
| Cloudflare CDN non-HTML clause | Wording on that page: "a disproportionate percentage of pictures, audio files, or other large files"; right to "disable or limit your access to or use of the CDN"; Paid Services required "to serve video and other large files via the CDN". Fetch summary said Pages/Workers not named; Developer Platform named as an example of Paid Service. Applicability to Pages/Workers static assets is therefore UNCLEAR. REVIEW | https://www.cloudflare.com/service-specific-terms-application-services/ | 2026-12-18 | VERIFIED (wording) / applicability UNKNOWN |
| Cloudflare Pages Free limits | Concurrent builds 1; builds/month 500; files/site 20,000; 25 MiB per asset; build timeout 20 min. No bandwidth/request limit listed for static assets | https://developers.cloudflare.com/pages/platform/limits/ | 2026-12-18 | VERIFIED |
| Cloudflare static asset requests | Static asset requests "Free and unlimited on both free and paid plans" (page says a request is static when it does not invoke a Function) | https://developers.cloudflare.com/pages/functions/pricing/ | 2026-12-18 | VERIFIED |
| Cloudflare Functions on Free | Function requests count toward Workers Free daily limit (100,000 requests/day; resets midnight UTC); 10 ms CPU per request | https://developers.cloudflare.com/pages/functions/pricing/ ; https://www.cloudflare.com/plans/developer-platform/ | 2026-12-18 | VERIFIED |
| Cloudflare paid entry prices | Workers Paid "Starting at $5/mo"; usage rates $0.30 per million requests, $0.02 per million CPU ms | https://www.cloudflare.com/plans/developer-platform/ ; https://www.cloudflare.com/plans/ | 2026-12-18 | VERIFIED |
| Cloudflare R2 (for large files) | 10 GB-month free; $0.015 per GB-month paid (Pages doc suggests R2 for files over 25 MiB) | https://www.cloudflare.com/plans/ | 2026-12-18 | VERIFIED |
| Cloudflare plans page: commercial use of Free | Page says nothing about commercial use of Free tier | https://www.cloudflare.com/plans/ | 2026-12-18 | VERIFIED (absence) |

## Interpretation notes (not legal advice)

- Vercel: the Hobby clause is a flat "personal or non-commercial" restriction with no definition. A free, ad-free, unpaid game with no revenue plausibly fits; adding ads, sales, or donations would be the point to move to Pro or another host. Exact scope is a REVIEW item.
- Cloudflare: no commercial-use bar found for free static hosting; the payment-card clause concerns collecting card data on a free-service property (use a hosted payment provider, not own forms, when payments arrive); the CDN non-HTML clause is the main watch item for a game with large audio/image assets.

## Refused/unreachable hosts

None. All fetched hosts responded: vercel.com, developers.cloudflare.com, www.cloudflare.com. (Fetched but not needed: vercel.com/legal/privacy-policy was skipped as irrelevant.)

## What is still missing

- Vercel fair-use "Examples of fair use / Never fair use" lists (empty in extraction); Vercel Acceptable Use Policy text (target of the `#fair-use` anchor) not read.
- Any Vercel statement defining commercial use, or applying Hobby to ads/donations/IAP: not found; may require Vercel support or counsel.
- Any Hobby-specific private-repo / commit-author deployment rule: not found on current pages; confirm in the Vercel dashboard when connecting.
- Cloudflare: Pages-specific applicability of the CDN non-HTML clause; Cloudflare Self-Serve Subscription Agreement full read for other free-plan limits; Free-plan Pro plan (Cloudflare zone plans) prices not read (plans page showed per-service pricing only).
- Pages vs Workers Static Assets: whether new projects should use Workers static assets (not checked).
- Professional (legal) review of both providers' wording before any monetization.
