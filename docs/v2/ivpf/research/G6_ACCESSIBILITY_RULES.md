---
title: G6 Accessibility Rules Research (WCAG, platform, legal)
type: output
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# G6 accessibility rules: free browser/PWA 2D game

Not legal advice. Read date for every row: 2026-12-18. Labels: VERIFIED = read on the primary source in this session; REPORTED = secondary source (Wikipedia) only; UNKNOWN = primary source unreachable or not retrieved, no claim made. No memory-only claims are used. Every row needs professional (legal/accessibility) review before reliance.

Scope assumed: free browser game, installable PWA, touch and keyboard, canvas rendering plus DOM menus, possibly app-store wrapped later.

## A. Web standards and browser features

| Area | Rule/criterion (quote) | Applies to Varath | Enforceability | URL | Label | Prof. review |
|---|---|---|---|---|---|---|
| Motion | "prefers-reduced-motion ... detects whether a user has asked their device to minimize non-essential motion" (values no-preference, reduce) | Yes: game animation, screen shake, parallax should honour it (design inference) | Voluntary (browser feature) | https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion | VERIFIED | No |
| Motion | "Widely available ... across browsers since January 2020" | Yes: safe to depend on for CSS; canvas code reads it via matchMedia (inference) | Voluntary | same | VERIFIED | No |
| Motion | "Animations such as scaling or panning large objects can be vestibular motion triggers." | Yes: camera pans/zooms in a 2D game | Voluntary | same | VERIFIED | No |
| WCAG version | WCAG 2.2 became a W3C Recommendation on 5 Oct 2023, adds nine criteria, removes 4.1.1 (per Wikipedia) | Yes as the reference target | Voluntary standard; legal via other laws | https://en.wikipedia.org/wiki/Web_Content_Accessibility_Guidelines | REPORTED | Yes |
| WCAG levels | Levels A, AA, AAA; WCAG 3.0 still a draft (Wikipedia, update Sept 2025) | Depends: AA is the usual legal target | Voluntary | same | REPORTED | Yes |
| WCAG 1.4.1 colour | Not read on primary (W3C unreachable) | Likely yes (colour-only signalling in HUD/enemies); wording unverified | Voluntary | https://www.w3.org/TR/WCAG22/ | UNKNOWN | Yes |
| WCAG 1.4.3 contrast | Not read on primary | Likely yes for DOM menus; threshold unverified | Voluntary | same | UNKNOWN | Yes |
| WCAG 1.4.4 resize | Not read on primary | Likely yes for DOM text | Voluntary | same | UNKNOWN | Yes |
| WCAG 1.4.10 reflow | Not read on primary | Likely yes for DOM menus on mobile | Voluntary | same | UNKNOWN | Yes |
| WCAG 2.1.1 keyboard | Not read on primary | Likely yes for menus and core play | Voluntary | same | UNKNOWN | Yes |
| WCAG 2.2.2 pause/stop/hide | Not read on primary | Depends on any auto-moving UI | Voluntary | same | UNKNOWN | Yes |
| WCAG 2.3.1 three flashes | Not read on primary | Likely yes (effects, hit flashes) | Voluntary | same | UNKNOWN | Yes |
| WCAG 2.3.3 animation from interactions | Not read on primary; MDN fetch text did not reach its WCAG note | Depends | Voluntary (AAA) | same | UNKNOWN | Yes |
| WCAG 2.5.x pointer/target size (incl. 2.5.8) | Not read on primary | Likely yes for touch controls; pixel thresholds unverified | Voluntary | same | UNKNOWN | Yes |
| Game guidance | Game Accessibility Guidelines content not read | Likely relevant as practice guide | Voluntary | https://gameaccessibilityguidelines.com/ | UNKNOWN | No |

## B. Platform and store requirements

| Area | Rule (quote) | Applies to Varath | Enforceability | URL | Label | Prof. review |
|---|---|---|---|---|---|---|
| Apple review | No dedicated accessibility review rule in the visible text (first 100,000 of 114,387 characters); only 3.2.1(ii) mentions "accessibility" as an app category | Depends: no store-policy accessibility mandate found in the portion read | Store policy | https://developer.apple.com/app-store/review/guidelines/ | VERIFIED (partial read) | Yes |
| Apple 4.2 | "Your app should include features, content, and UI that elevate it beyond a repackaged website." | Yes if wrapped for iOS: a thin PWA wrapper risks rejection | Store policy | same | VERIFIED | Yes |
| Apple 4.7 | Covers "HTML5 and JavaScript mini apps and mini games"; must follow privacy guidelines | Depends: applies if the wrapped game is treated as an HTML5 game app | Store policy | same | VERIFIED | Yes |
| Apple HIG | Page text not retrieved (fetcher returned only the title); the tool's summary was memory-based and is discarded, including any target-size figure | Unknown | Voluntary guidance (store-policy link not shown) | https://developer.apple.com/design/human-interface-guidelines/accessibility | UNKNOWN | Yes |
| Android | "Accessible engineering ... is also required for anyone designing apps for governments or large institutions." | No for a free consumer game on this source alone; reason: requirement is stated for government/institution customers | Customer/contract, not store policy | https://developer.android.com/guide/topics/ui/accessibility | VERIFIED | Yes |
| Android | Hub lists "color contrast, touch target size, content labeling" as practices, plus Accessibility Scanner for testing; no numeric thresholds on this page | Yes as test aid | Voluntary | same | VERIFIED | No |

## C. Law

| Area | Rule (as reported) | Applies to Varath | Enforceability | URL | Label | Prof. review |
|---|---|---|---|---|---|---|
| EU EAA scope | Covers services such as banking and e-commerce; websites and mobile apps must be accessible (Wikipedia) | Depends: scope for a free game with no sales not stated by source | Legal (EU, national transposition) | https://en.wikipedia.org/wiki/European_Accessibility_Act | REPORTED | Yes |
| EU EAA date | Compliance due 2025; WCAG article says applicable 28 June 2025 | Depends | Legal | same; https://en.wikipedia.org/wiki/Web_Content_Accessibility_Guidelines | REPORTED | Yes |
| EU EAA micro-enterprise | Exempt: "an enterprise which employs fewer than 10 persons" and turnover/balance sheet not above EUR 2 million (service providers) | Possibly exempt if Varath's operator qualifies; entity facts not checked here | Legal | same | REPORTED | Yes |
| EU EAA and games | Article does not mention video games | Source silent; do not guess | Legal | same | UNKNOWN | Yes |
| EU EAA standard | Wikipedia says EAA references WCAG 2.1 AA; EN 301 549 incorporates WCAG 2.0 A/AA in clause 9.2 | Depends | Legal / harmonised standard | https://en.wikipedia.org/wiki/Web_Content_Accessibility_Guidelines | REPORTED | Yes |
| EU penalties | Set nationally, e.g. Austria up to EUR 80,000 (EUR 50,000 for SMEs/micro), France EUR 7,500 per infraction | Depends | Legal | https://en.wikipedia.org/wiki/European_Accessibility_Act | REPORTED | Yes |
| EU Commission page | Official EAA page not read | Unknown | Legal | https://commission.europa.eu/ | UNKNOWN | Yes |
| US DOJ rule | 2024 DOJ rule sets WCAG 2.1 AA for state and local government web content and mobile apps | No: Varath is not a state/local government | Legal | https://en.wikipedia.org/wiki/Web_Content_Accessibility_Guidelines | REPORTED | Yes |
| US ADA, private business | ada.gov guidance not read; whether a free private game is covered is not established | Unknown | Legal | https://www.ada.gov/ | UNKNOWN | Yes |

## Counts

VERIFIED 8, REPORTED 10, UNKNOWN 13, ESTIMATE 0 (31 rows incl. Apple "partial read" counted as VERIFIED).

## Refused/unreachable hosts

Fetch failed with DNS/allowlist error (getaddrinfo ENOTFOUND): www.w3.org (both WCAG pages), gameaccessibilityguidelines.com, www.ada.gov, commission.europa.eu. Not bypassed. Reached: developer.mozilla.org, developer.apple.com (HIG returned title only), developer.android.com, en.wikipedia.org.

## What is still missing

1. Primary WCAG 2.2 wording and levels for all success criteria listed above (needs www.w3.org allowed).
2. Game Accessibility Guidelines content (needs gameaccessibilityguidelines.com).
3. ADA.gov position on private-business web content; official Commission EAA page (including whether free games and non-sales services are in scope).
4. Apple HIG text and any numeric target-size or contrast guidance; remainder (14,387 characters) of the App Store guidelines page; Google Play policy pages (not attempted).
5. Operator facts for micro-enterprise exemption (employees, turnover, jurisdiction) and counsel review of all legal rows.
