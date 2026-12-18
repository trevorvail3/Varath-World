---
title: G12 technical plan and performance budgets (draft)
type: output
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# G12 technical plan and performance budgets (draft, not IVPF-verified)

Records what the repo and existing evidence already establish; no new architecture is proposed. Trace labels: **G5** = [G5_SOURCED_COMPARISON.md](G5_SOURCED_COMPARISON.md) row; **G7** = [G7 draft](../research/G7_SECURITY_EVIDENCE_DRAFT.md); **G11** = [G11 draft](../research/G11_BUSINESS_MODEL_RESEARCH.md) and [hosting terms](../research/G11_HOSTING_TERMS.md). A choice with neither is marked "no supporting G5/G7 evidence yet". MEASURED means a command I ran in a scratch worktree of the current HEAD, listed in the last section.

## 1. Engine and tooling
There is no game engine: a plain TypeScript and HTML5 canvas app (comment in `vite.config.ts`), deterministic core under `src/core`, client under `src/client`.

| Item | Version | Source |
|---|---|---|
| TypeScript | 5.9.3 installed (`^5.6.3` declared) | package-lock.json, package.json |
| Vite | 5.4.21 installed (`^5.4.10`); esbuild 0.21.5 | package-lock.json |
| tsx, Playwright, @types/node | 4.23.13; 1.62.1; declared `^26.4.0` | package-lock.json, package.json |
| Node | v22.23.5 local (npm 10.9.9); CI workflow pins Node 20 | `node -v`; `.github/workflows/deploy.yml` |
| Build target | `es2020`, `base "./"`, two entry pages (`index.html`, `lab.html`) | `vite.config.ts` |
| Runtime dependencies | none in `package.json`; cloud client is hand-written `fetch` (`src/client/supabase.ts`) | package.json; AUTH_ARCHITECTURE.md |

Trace: update/render separation, fixed 600 ms tick and bounded catch-up match the MDN practice (G5 rows 1-2). Vite specifics, `manualChunks` and CI size thresholds: G5 row 8 UNKNOWN, row 7 gap. G7: five advisories (vite critical, three high, one moderate), all build-time per G7's own ESTIMATE; fix needs the vite major bump and waits for C1.

## 2. Target platforms and minimum hardware
- **Primary:** browser, mobile-first, installable PWA (D-057). Stores (Google Play, App Store, Steam) are portability non-targets: no wrapper, account, fee or submission now.
- **PWA state:** `public/manifest.webmanifest` and `icon.svg` exist (single SVG icon, `display: standalone`); **no service worker exists** (MEASURED, section 8). G6 row 41 says Chromium installability needs 192 px and 512 px icons; the manifest declares one `any`-size SVG, so installability on that rule is unconfirmed. Trace: G6 rows 41-42, 44-45 (iOS 16.4+ install via Share menu; Safari tab storage eviction after seven days; private mode behaves like sessionStorage); G5 row 20.
- **Minimum hardware: UNKNOWN.** G7 allows "the nearest machine, with the gap named": the nearest machine is headless Chromium on this runner with CDP 4x and 6x CPU throttle. **Measured:** desktop, 4x and 6x emulation, a phone viewport at DPR 3 (emulated). **Not measured:** any physical phone, GPU-accelerated canvas, thermal throttling, battery, real download time. Do not publish a minimum spec (G7 draft; DEF-09).

## 3. Frame-time budget
Source: [visual-bible/02-technical.md](../../visual-bible/02-technical.md) 2.8 and [design-bible/38](../../design-bible/38-performance-accessibility-budgets.md) (proposals).
- Desktop: render mean at most 4 ms (lab measured 2.1-2.9 ms).
- Mobile target: at least 50 fps sustained under 4x throttle; lighting at most 2 ms JS per frame, at most 24 visible lights.
- Living-world increment (doc 38): at most 0.3 ms desktop, at most 1.0 ms at 4x; binding row has 1.06 ms headroom (4x night, 52.8 fps lab).
- **Conflict to resolve:** the lab meets these, but the **production** client does not. Doc 47 measured the production callback at about 9-10 ms at 1x and 30-36 ms at 4x, against an assumed 10 ms (60 fps) callback budget with a 40 percent reserve (the reserve is an assumption). The lab-to-production port (C3) carries this risk.
- Trace: G5 row 16 (50 ms long-task definition) supports having budgets; G5 row 18 UNKNOWN for the choice of "4x". No supporting G5/G7 evidence for the 4 ms, 50 fps and 2 ms numbers themselves.

## 4. Memory budget
- Lab: live canvases flat across 30 style switches; atlas under 15 MB (not re-measured in 0.5C, per 02-technical 2.8). 
- Production after boot (doc 47 `generated/budget/measured-boot.json`, MEASURED by that tool, 5 reps): JS heap 11.2 MB (desktop 1x), 12.7 MB (phone profile 1x), 13.4 MB and 16.3 MB at 4x; 17-25 live canvases, 5.4-9.8 megapixels.
- Soak: 7 minutes desktop and phone-emulated only; the 30 minute target (2 hours before release) is unmet (DEF-10).
- No physical-device memory limit is known. No supporting G5/G7 evidence for a numeric memory cap.

## 5. Load-time budget
- MEASURED by doc 47: navigation to game ready, median 577 ms desktop 1x, 512 ms phone profile 1x, 2,028 ms and 1,883 ms at 4x, on loopback with cached assets; real download time not measured. Includes parse of the main bundle and procedural asset generation.
- Budget: **none exists in any approved document.** Marked "no supporting G5/G7 evidence yet". G5 row 7 offers a general critical-path example (170 KB, page-oriented, VERIFIED page) that does not fit a canvas game; no figure is adopted here.
- Atlas build target: 150 ms desktop, 450 ms at 4x (DEF-02, open).

## 6. Install-size budget and measurement
- **Budget: none exists.** No supporting G5/G7 evidence yet; G5 row 7 records that CI has no size threshold.
- MEASURED from a fresh `npm run build` of HEAD `6dc96a5` in a scratch worktree:

| Artefact | Raw bytes | Gzip bytes |
|---|---|---|
| `dist/assets/main-*.js` (main chunk) | 1,576,523 | 457,705 (`gzip -9`; Vite prints 460.72 kB) |
| `dist/assets/main-*.css` | 121,522 | 22,569 |
| `dist/assets/lab-*.js` (visual lab, same build) | 883,653 | 302,961 |
| Whole `dist/` (9 files) | 2,593,829 | not measured as a total |

The lab page ships in the same deploy by design (G7 draft). The game alone is roughly main js plus css plus html; no offline cache size exists because there is no service worker. No code-splitting (G5 row 6 gap).

## 7. Save format, versioning and durability
- Format: JSON in `localStorage`, one index key plus one key per account name (`src/client/storage.ts`); the pure core builds a versioned record in `src/core/save.ts`. `SAVE_VERSION = 1`, ordered `SAVE_MIGRATIONS` currently empty; a save from a newer client is rejected rather than guessed (`save.ts` lines 227-246). Rule R3: no version bump without a tested migration and approval. Trace: G5 row 14 (versioned-schema pattern, VERIFIED for IndexedDB only).
- Gaps (ROADMAP Phase 2 SD-1..SD-7, none implemented): write failures swallowed; unreadable save treated as no save; no backup slot, export, `persist()` or quota awareness. Trace: G5 rows 9-12 (G5-B8 evaluate IndexedDB, G5-B9, G5-B10 high priority), G6 rows 44-45. Save size was not measured (G5 gap). Cloud versus local policy: DEF-31, AUTH_ARCHITECTURE.md.

## 8. Backend design and monthly running cost
- Design: static client; optional sign-in and cloud save through the existing shared Supabase project (session key `varath.sb.session` shared with Varath Idle, Hearthkeep and the studio site; RLS is the safeguard; AUTH_ARCHITECTURE.md). Tables and RLS in `server/SUPABASE.md`. Online features (Exchange, trading, duels) are held behind the security workstream (D-055).
- Limits read (G11, VERIFIED 2026-12-18, advisory): Supabase Free 500 MB database, 5 GB egress, 50,000 MAU, project pauses after one week of inactivity; Pro from $25 per month. Vercel Hobby 100 GB transfer, 1M requests, and terms restrict it to personal or non-commercial use with "commercial" undefined (hosting terms; D-059). Cloudflare Pages static requests free and unlimited (G11).
- **Monthly cost: UNKNOWN.** The owner's actual Supabase and hosting plan, backups and recovery are unconfirmed (DEF-16); every plan cell stays `<owner to fill>`. Current spend constraint: zero new spend (D-053, R12).

## 9. Build and release pipeline
- Scripts (package.json): `build` = `tsc --noEmit && vite build`; `check:bundle`, `validate` plus `validate:negative`, about 20 `sim:*` regression sims, `test:layout`, `test:cloud`, `test:net`, `perf`.
- Hosting configs present: `.github/workflows/deploy.yml` (GitHub Pages: `npm ci`, `npm run build`, upload `dist`, on pushes to main and one named branch, Node 20), `vercel.json`, `netlify.toml`. Which one serves production was **not** established here.
- Not present: CI that runs tests or sims (the workflow only builds and deploys, as read in lines 1-70), size thresholds, CSP (G7), a tagged-rollback drill (R20, Phase 9). Provider independence is the stated direction (D-059): plain static bundle, no host-specific code. The IVPF release-candidate proof (G19) is not available until G14.

## Commands run (MEASURED)
`git worktree add --detach <scratch> HEAD`; `ln -s node_modules`; `npm run build` (6.06 s, exit 0, typecheck included); `stat -c%s` and `gzip -9 -c | wc -c` on each artefact; `du -sb dist`; `find dist -type f | wc -l`; `grep -rc serviceWorker src public index.html` (all zero). The worktree was removed afterwards.

## Not claimed
- Not IVPF-verified; no signed principal; G5 and G7 sources are advisory drafts built from fetch-tool extracts.
- Minimum hardware, physical-device frame, memory and battery figures are UNKNOWN. Load times are loopback emulation only.
- Frame, memory, load and install-size budgets for production are proposals or absent; no approved install-size or load-time budget exists.
- Monthly cost, Supabase plan, backups and the production host are unconfirmed and need the owner.
- Save size, IndexedDB suitability, PWA installability on real browsers and the iOS storage behaviour were not tested.
- The build used the working tree HEAD; the vite 6.4.6 patch prepared in the private Vault was not applied or read.
