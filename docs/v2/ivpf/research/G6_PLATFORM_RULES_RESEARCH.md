---
title: G6 platform, store and rating rules research (advisory)
type: output
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# G6: platform, store and rating rules (Part 2 of RESEARCH_BRIEF_G4_G6_G11)

**Status: advisory evidence only. Nothing here is IVPF-verified, and nothing here is legal advice.** Rules are named and flagged for professional review. All pages were read on 2026-12-18 through a restricted fetch tool, which summarises page text; quotes are the tool's extracts and are kept under 25 words. Labels: VERIFIED = read on the live official page now; REPORTED = secondary or search-result source; ESTIMATE = reasoned from other rows, not read; UNKNOWN = not found, never filled from memory.

Targets: W = web on own origin; P = installable PWA; GP = Google Play via wrapper; AS = Apple App Store via wrapper; ST = Steam (later).

All read dates in the table are 2026-12-18. "Pro review" = needs professional (legal/compliance) review.

## Table

| # | Area | Platform | Rule (brief) | Applies to Varath? | Source | Label | Pro review? |
|---|---|---|---|---|---|---|---|
| 1 | 1 UGC / chat | AS | Guideline 1.2: UGC apps need "a method for filtering objectionable material", a report mechanism, ability to "block abusive users", and published contact info | Yes if free-text names, chat or player messages exist; exchange listings with text count as UGC (ESTIMATE) | https://developer.apple.com/app-store/review/guidelines/ (1.2) | VERIFIED | Yes |
| 2 | 1 Accounts | AS | 5.1.1(v): "If your app supports account creation, you must also offer account deletion within the app." | Yes: optional email account exists | same (5.1.1(v)) | VERIFIED | Yes |
| 3 | 1 Wrapper | AS | 4.2: app should "elevate it beyond a repackaged website" (features, content, UI) | Yes: a bare wrapper of the web build risks rejection; native-feeling features needed | same (4.2) | VERIFIED | No |
| 4 | 1 HTML5 games | AS | 4.7 covers "HTML5 and JavaScript mini apps and mini games"; 4.7.2 forbids exposing native platform APIs to the software without Apple permission | Possibly: fetch tool returned only fragments; whether a full RPG falls under 4.7 is UNKNOWN | same (4.7) | VERIFIED (fragment only) | Yes |
| 5 | 1 UGC / accounts / minimum functionality | GP | Google Play developer policy text on UGC, account deletion, minimum functionality | UNKNOWN: policy page not reachable | https://support.google.com/googleplay/android-developer/answer/9859455 refused | UNKNOWN | Yes |
| 6 | 1 TWA wrapper | GP | TWA: "the app and the site it opens are expected to come from the same developer"; verified by Digital Asset Links; Chrome 72+; must meet Add to Home Screen requirements | Yes: the usual wrapper route for a PWA; origin must be own | https://developer.android.com/develop/ui/views/layout/webapps/trusted-web-activities | VERIFIED (Android Developers page; page text looks dated) | No |
| 7 | 1 Accounts / UGC | ST | Subscriber Agreement: "You may not become a Subscriber if you are under the age of 13"; UGC licensed to Valve; subscriptions not transferable | Partly: describes Steam user rules, not a developer submission rule. Steam developer onboarding rules UNKNOWN | https://store.steampowered.com/subscriber_agreement/ | VERIFIED | Yes |
| 8 | 1 Submission | ST | Steam Direct fee, onboarding, review rules | UNKNOWN: partner host refused | https://partner.steamgames.com/doc/gettingstarted/onboarding refused | UNKNOWN | Yes |
| 9 | 1 Submission | W / P | No store review step. Hosting provider terms not read | N/A to store review. Own-origin responsibility sits with the studio | no source needed; absence is an inference | ESTIMATE | Yes |
| 10 | 2 Age rating | AS | Tiers 4+, 9+, 13+, 16+, 18+. 9+: "infrequent cartoon/fantasy violence"; 13+: "frequent cartoon/fantasy violence"; loot boxes listed at 9+; social media at 13+ | Yes: skill training plus combat suggests frequent fantasy violence | https://developer.apple.com/help/app-store-connect/reference/age-ratings | VERIFIED | Yes |
| 11 | 2 Age rating | AS | 2.3.6: "Answer the age rating questions in App Store Connect honestly so that your app aligns properly with parental controls." | Yes | Apple guidelines 2.3.6 | VERIFIED | No |
| 12 | 2 Likely Apple rating | AS | Questionnaire name: age rating questionnaire in App Store Connect. Likely result for frequent fantasy combat: 13+ per row 10 tiers, lower if combat is infrequent | Yes | derived from row 10 | ESTIMATE | Yes |
| 13 | 2 Rating process | GP | Google Play uses the IARC questionnaire (name per Wikipedia); Play Console page not read | Yes | https://en.wikipedia.org/wiki/International_Age_Rating_Coalition ; Play Console page refused | REPORTED | No |
| 14 | 2 Rating labels | GP / ST / other | IARC yields ESRB, PEGI, USK, ACB ratings from one questionnaire; generic ratings 3+, 7+, 12+, 16+, 18+ | Yes (Play) | same Wikipedia page | REPORTED | No |
| 15 | 2 Rating bodies | GP | ESRB: E, E10+, T, M, AO; descriptor "Fantasy Violence" (unrealistic violence); notices "Users Interact", "In-Game Purchases (Includes Random Items)" | Likely Fantasy Violence descriptor plus Users Interact if chat or exchange; likely band E10+ or T (ESTIMATE) | https://en.wikipedia.org/wiki/Entertainment_Software_Rating_Board | REPORTED | Yes |
| 16 | 2 Rating bodies | GP (EU) | PEGI 3/7/12/16/18; PEGI 12 allows "fantasy violence ... toward human-like characters"; "Online" descriptor for online interactions | Likely PEGI 7 or 12 (ESTIMATE) | https://en.wikipedia.org/wiki/Pan_European_Game_Information | REPORTED | Yes |
| 17 | 2 Rating | ST | Steam content survey and regional ratings | UNKNOWN: Steam partner docs refused; a search result calls it the Steamworks Content Survey | search result only | UNKNOWN | Yes |
| 18 | 2 Rating | W / P | No rating process for own-origin web | N/A; nothing read | none | UNKNOWN | No |
| 19 | 3 AI content | AS | 5.1.2(i): "You must clearly disclose where personal data will be shared with third parties, including with third-party AI". No rule found on disclosing AI-written code or AI-made art | Likely not: art is generated in code, no runtime AI; AI-assisted coding is not addressed on the page read | Apple guidelines 5.1.2(i) | VERIFIED (for the quoted rule); no-disclosure-rule finding is partial | Yes |
| 20 | 3 AI content | GP | Policy covers apps that generate content from text, voice or image prompts; apps that only host AI content or use AI as a minor add-on are excluded; generative AI apps need in-app flagging | Likely not applicable (no runtime generative feature) | search results citing https://support.google.com/googleplay/android-developer/answer/14094294 (page itself refused) | REPORTED | Yes |
| 21 | 3 AI content | ST | Steam content survey asks about AI: "pre-generated" vs "live-generated"; focus is content "consumed by players", not efficiency tools such as coding assistants | Possible: depends on whether code-generated art counts as AI-generated (it is procedural, not AI, per brief). Not for me to decide | search results (pcgamer.com, others); Valve page refused | REPORTED | Yes |
| 22 | 3 AI content | W / P | No platform AI disclosure rule found | N/A | none | UNKNOWN | Yes |
| 23 | 4 Random rewards | AS | 3.1.1: loot box apps "must disclose the odds of receiving each type of item to customers prior to purchase" | Only if purchasable random rewards are ever added. None today | Apple guidelines 3.1.1 | VERIFIED | Yes |
| 24 | 4 Random rewards | AS (rating) | Loot boxes raise age rating (9+ per row 10); in Australia loot boxes give 16+ | Only if purchasable random rewards exist | age-ratings page | VERIFIED | Yes |
| 25 | 4 Random rewards | GP | Odds disclosure before purchase (2019 coverage); current Google text not read | Only if purchasable | https://fenwick.com/insights/publications/google-play-now-requires-disclosure-of-loot-box-odds (via search results) | REPORTED | Yes |
| 26 | 4 Random rewards | ESRB | Label "In-Game Purchases (Includes Random Items)" covers loot boxes | Only if purchasable | ESRB Wikipedia page | REPORTED | No |
| 27 | 4 Economy with no cash value | AS | Apple: in-game currency from IAP "may not expire"; apps "may not use their own mechanisms to unlock content or functionality". Rules for player-to-player trading of items with no cash value: not found | Free items and gold with no purchase: not addressed. Gold-to-cash conversion would raise gambling/payments issues (ESTIMATE) | Apple guidelines 3.1.1 | VERIFIED for quotes; trading rule UNKNOWN | Yes |
| 28 | 4 Economy | AS (rating) | Gambling and "frequent simulated gambling" sit at 18+ tier | Only if exchange or rewards resemble gambling; flag | age-ratings page | VERIFIED | Yes |
| 29 | 4 Economy | ST | Steam Wallet funds "have no cash value and are not exchangeable for cash"; "Valve does not recognize any transfers of Subscriptions"; Community Market rules for developer items UNKNOWN | Not directly: describes Steam accounts, not third-party items | Steam Subscriber Agreement | VERIFIED (quotes); developer-item trading rules UNKNOWN | Yes |
| 30 | 4 Economy | GP | Google rules on in-game economies and real-money trading | UNKNOWN | refused | UNKNOWN | Yes |
| 31 | 5 Privacy labels | AS | Privacy details required for new apps and updates; "Privacy Policy (Required): The URL to your publicly accessible privacy policy"; data collected must be declared even if not for ads | Yes: email, account and cloud-save data are collected | https://developer.apple.com/app-store/app-privacy-details/ | VERIFIED | Yes |
| 32 | 5 Consent | AS | 5.1.1(ii): apps that collect user or usage data "must secure user consent for the collection" | Yes (analytics/accounts) | Apple guidelines 5.1.1(ii) | VERIFIED | Yes |
| 33 | 5 Kids | AS | 5.1.4(a): "Apps intended primarily for kids should not include third-party analytics or third-party advertising." Kids Category is 1.3 | Only if the app is marketed to children; Varath is not intended primarily for kids (ESTIMATE; decision belongs to owner) | Apple guidelines 5.1.4 | VERIFIED | Yes |
| 34 | 5 Age signals | AS | Apple age rating page: apps with social features must use the Declared Age Range API for under-13 users when "Social Media Disabled for Users Under 13" is claimed | Only if the app claims that rating; exchange may count as social (ESTIMATE) | age-ratings page | VERIFIED | Yes |
| 35 | 5 Data safety form | GP | Play data safety form and account-deletion web-link requirement | UNKNOWN: Play Console pages refused; developer.android.com account-deletion URL returned 404 | refused / 404 | UNKNOWN | Yes |
| 36 | 5 Privacy | ST | Steam privacy/data requirements for developers | UNKNOWN | refused | UNKNOWN | Yes |
| 37 | 5 US children | all | COPPA: covers online collection of personal information from children under 13; applies to services "directed to children" or with "actual knowledge"; verifiable parental consent needed | Applies if under-13 users sign up with email (actual knowledge) or if a child-directed finding is made | https://en.wikipedia.org/wiki/Children%27s_Online_Privacy_Protection_Act ; ftc.gov and ecfr.gov refused | REPORTED | Yes |
| 38 | 5 EU/UK children | W/all | GDPR Art 8: children under 16 need parental consent; member states may lower to 13. Art 3(2): applies to non-EEA services offering to people in the EEA. Art 17: right to erasure | Applies if EEA or UK players are targeted or accepted. Owner jurisdiction UNKNOWN to this note | https://en.wikipedia.org/wiki/General_Data_Protection_Regulation ; eur-lex refused | REPORTED | Yes |
| 39 | 5 UK children | W/all | UK Age Appropriate Design Code (Children's code): applies to services "likely to be accessed by a person under the age of 18"; high-privacy defaults, data minimisation, no nudge techniques | Likely relevant if UK players and teenage users are plausible | https://en.wikipedia.org/wiki/Age_Appropriate_Design_Code ; ico.org.uk refused | REPORTED | Yes |
| 40 | 6 API level | GP | "New apps and app updates must target Android 16 (API level 36) or higher" from 31 Aug 2026; existing apps API 35; extension to 1 Nov 2026 | Yes: new wrapper must target API 36 or higher (extension date has passed) | https://developer.android.com/google/play/requirements/target-sdk | VERIFIED | No |
| 41 | 6 PWA install | P / GP | Chromium installability needs name or short_name, 192px and 512px icons, start_url, display; "must be served using the https protocol" | Yes | https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable | VERIFIED | No |
| 42 | 6 PWA per browser | P | Firefox "does not support installing PWAs using a manifest file" on desktop; iOS 16.4+ installs from Share menu in Safari, Chrome, Edge, Firefox, Orion; Safari desktop supports Add to Dock | Yes | same MDN page | VERIFIED | No |
| 43 | 6 Offline | P | Users "expect the app to tell them there's trouble, instead of silently failing or crashing" when requests fail | Yes: matches local profile design | https://web.dev/articles/what-are-pwas | VERIFIED | No |
| 44 | 6 Storage eviction | P / AS-web | WebKit ITP deletes script-writable storage "after seven days of Safari use without user interaction"; home screen web apps exempt (2020 post, may be superseded) | Yes: Safari-tab play can lose local profiles; installed PWA safer. Current behaviour not re-tested | https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/ | VERIFIED (dated post) | No |
| 45 | 6 localStorage | W / P | localStorage is per origin and persists, but "in private mode ... treated like sessionStorage" | Yes: local-profile loss in private browsing | https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API | VERIFIED | No |
| 46 | 6 Wrapper offline / extras | GP / AS | Apple 4.2 and Play TWA "must meet" install criteria; native feature expectations beyond that: UNKNOWN for Play | See rows 3 and 6 | n/a | UNKNOWN (Play minimum functionality) | Yes |
| 47 | 6 Payments | AS | 3.1.1: apps "may not use their own mechanisms to unlock content or functionality" (digital goods go through IAP) | Only if purchases are added | Apple guidelines 3.1.1 | VERIFIED | Yes |
| 48 | 6 Payments | GP / ST | Google Play Billing and Steam purchase rules | UNKNOWN | refused | UNKNOWN | Yes |
| 49 | 7 Web-only: privacy notice | W / P | Rule requiring a privacy notice for an own-origin web game: UNKNOWN as a single official page. GDPR/COPPA rows above imply one when personal data is collected | Yes: accounts and email collect personal data | derived from rows 37-38 | ESTIMATE | Yes |
| 50 | 7 Web-only: terms and minimum age | W / P | No official page read. For comparison Steam sets 13 as minimum (row 7); GDPR Art 8 sets 13-16 for consent | Yes: terms and a minimum-age gate are a design choice with legal input | rows 7, 37, 38 | ESTIMATE | Yes |
| 51 | 7 Web-only: cookie / local-storage notice | W / P | ePrivacy Art 5(3): storage in the browser needs "clear and comprehensive information" and consent, except storage "strictly necessary for the delivery of a service requested by the user" | Likely: strictly necessary save data may be exempt; analytics or tracking would not be. Needs review | https://en.wikipedia.org/wiki/EPrivacy_Directive | REPORTED | Yes |

## Notes on findings that matter for Varath

- The largest open risk is Apple 4.2 for a thin wrapper, plus 1.2 and 5.1.1(v) once chat, exchange text or accounts exist (rows 1-3).
- Google Play target level is API 36 or higher for any new wrapper submitted now (row 40).
- Local profile storage is fragile in Safari tabs and private browsing (rows 44-45); this matters to the offline claim.
- No row establishes a rating. Rating is set by the owner's questionnaire answers; rows 12, 15, 16 are ESTIMATE or REPORTED only.

## Sources refused or unreachable

DNS/proxy refused (outside the session's allowed network domains), fetched 2026-12-18:
- support.google.com (answer/9859455 Play developer policy)
- play.google.com (about/developer-content-policy/)
- partner.steamgames.com (onboarding)
- www.globalratings.com (IARC)
- www.ftc.gov (COPPA FAQ)
- ico.org.uk (Children's code)
- developer.chrome.com (TWA docs)
- pegi.info
- www.esrb.org
- eur-lex.europa.eu (GDPR text)
- www.ecfr.gov (16 CFR 312)
- www.law.cornell.edu (16 CFR 312.2)
- gdpr-info.eu

Reachable but not useful:
- https://developer.android.com/privacy-and-security/risks/account-deletion returned HTTP 404.
- https://store.steampowered.com/steam_rules returned the Steam store home page, not rules.
- WebSearch returned only snippets and secondary pages for Google Play AI policy, Google loot-box policy and Steam AI disclosure; the underlying Google and Valve pages were not read.

Reachable hosts used: developer.apple.com, developer.android.com, developer.mozilla.org, web.dev, webkit.org, store.steampowered.com, en.wikipedia.org.

## What is still missing

- Google Play: developer policy sections (UGC, account deletion, minimum functionality, AI-generated content, monetisation and loot boxes), data safety form, Play Console age-rating questionnaire. Needs support.google.com and play.google.com.
- Steam: Steam Direct fee and onboarding, content survey and AI disclosure text, trading and Community Market rules. Needs partner.steamgames.com.
- IARC, ESRB and PEGI primary pages (only Wikipedia read).
- Primary legal texts: COPPA rule, GDPR Art 8 and 17, ePrivacy Art 5(3), UK Children's code (ICO). Only Wikipedia summaries read. The owner's jurisdiction and entity type are not given, so applicable law is UNKNOWN.
- Apple: guideline sections after about 5.2 were not fully re-read; the Apple age-rating page truncated after 100,000 characters (Korea, Vietnam, OS-version variations).
- Apple rules specific to player-to-player item exchange and to an economy with no cash value (none found).
- Any official page stating web-only requirements (privacy notice, terms, minimum age); rows 49-50 are ESTIMATE.
- Actual rating outcomes: require the owner to complete real questionnaires.
- Professional review of every row flagged "Yes".

## Tally

51 rows, counted from the Label column (VERIFIED includes rows with a stated gap):
- VERIFIED 25: rows 1, 2, 3, 4, 6, 7, 10, 11, 19, 23, 24, 27, 28, 29, 31, 32, 33, 34, 40, 41, 42, 43, 44, 45, 47
- REPORTED 12: rows 13, 14, 15, 16, 20, 21, 25, 26, 37, 38, 39, 51
- ESTIMATE 4: rows 9, 12, 49, 50
- UNKNOWN 10: rows 5, 8, 17, 18, 22, 30, 35, 36, 46, 48

## Second advisory pass (added 2026-12-19)

A second advisory pass from ChatGPT (reviewer, not a principal) was merged without changing any row above: see [SECOND_PASS_MERGE.md](SECOND_PASS_MERGE.md), section for G6. Its rows are labelled *VERIFIED (reviewer-reported)*; rows where both passes agree are marked AGREES. Raw files: `raw/CHATGPT_EXTERNAL_RESEARCH_2026-12-18.md`.
