---
title: G1 build and test baseline record
type: output
status: draft
created: 2026-12-18
updated: 2026-12-18
---

# G1 build and test baseline record

Evidence for IVPF G1 ("Build and test baseline"). Recorded 2026-12-18 by a Claude sub-agent in a detached scratch worktree of the repo, for the coordinator to review. Not signed by an IVPF principal.

- **Commit:** `6dc96a513384dd4d6b7d3a9beca96edab3c6e8be` (branch `claude/zealous-maxwell-gmbk4y`, subject "docs(v2): record distribution and commercial direction; gate gap assessment for G4, G6, G11"). Worktree contained only committed files (untracked files in the main checkout were not present).
- **Engine:** node v22.23.5, npm 10.9.9, Linux 6.18 sandbox, headless Chromium via Playwright.
- **Installed package versions (from `node_modules`):** vite 5.4.21, typescript 5.9.3, playwright 1.62.1, tsx 4.23.13.
- **Install:** `npm ci` exit 0. `npm audit` (run after install, informational): 5 vulnerabilities (1 moderate, 3 high, 1 critical); not triaged here, belongs to G7/G16.
- **Method:** each command run once, from the worktree root, capped at 300 s with `timeout`, last non-empty output line captured. No retries, no code edits. Full logs are in the scratch directory only and are not committed.

## Results

| Command | Exit | Last output line | Time and notes |
|---|---|---|---|
| `npx tsc --noEmit` | 0 | (no output) | 18s; `npx tsc --noEmit`; no output = no errors |
| `npm run build` | 0 | ✓ built in 5.01s | 23s; `tsc --noEmit && vite build`; vite warns chunks over 500 kB (warning only) |
| `npm run check:bundle` | 0 | OK: no src/lab code in the main bundle | 1s |
| `npm run validate` | 0 | 0 error(s), 141 warning(s) | 1s; warnings not itemised here |
| `npm run validate:negative` | 0 | CAUGHT  item-unobtainable | 1s; negative control: validator run with `--inject`; result line shows an injected defect was CAUGHT |
| `npm run test:phase1` | 2 | usage: phase1-equivalence.ts <baselineDist> <seamDist> [outDir] | 1s; SKIPPED-BY-ARGS: needs `<baselineDist> <seamDist> [outDir]`; exit 2 is the usage message, not a test failure. Not run with arguments |
| `npm run sim:appearance` | 0 | PASS | 1s |
| `npm run sim:artseam` | 0 | artseam: 45 checks, 0 failed | 0s |
| `npm run sim:art` | 0 | PASS | 0s |
| `npm run sim:bonus` | 0 | OK | 1s |
| `npm run sim:camps` | 0 | PASS | 1s |
| `npm run sim:collection` | 0 | PASS | 1s |
| `npm run sim:death` | 0 | OK | 0s |
| `npm run sim:feats` | 0 | PASS | 3s |
| `npm run sim:ironman` | 0 | PASS | 1s |
| `npm run sim:mastery` | 0 | PASS | 1s |
| `npm run sim:quests` | 0 | UNVERIFIED q_roof_of_your_own: bot cannot drive a 'build' step | 7s; 48/49 quests complete in the bot; 1 UNVERIFIED (`q_roof_of_your_own`, bot cannot drive a build step). Exit 0 despite this |
| `npm run sim:matrix` | 0 | \| L100 \| 3.72 \| 1.45 \| 1.00 \| 3.78 \| 2.99 \| 2.66 \| 5.77 \| 1.44 \| | 71s; table output; no pass/fail line |
| `npm run sim:rates` | 0 | forestry  t10 hatchet_10  lvl100    630ms  26.17/min | 109s; table output; no pass/fail line |
| `npm run sim:routines` | 0 | PASS | 1s |
| `npm run sim:status` | 0 | OK | 5s |
| `npm run sim:storage` | 0 | OK | 0s |
| `npm run sim:styles` | 0 | OK | 4s |
| `npm run sim:thieving` | 0 | OK | 1s |
| `npm run sim:tick` | 0 | pursuit (rat_2) vs running player: 0% of ticks in reach | 1s |
| `npm run sim:towns` | 0 | PASS | 1s |
| `npm run sim:ttk` | 0 | vorlag                 125  2600    86.5s     92   57.7     100    0 | 44s; table output; no pass/fail line |
| `npm run sim:world` | 0 | PASS | 1s |
| `npm run sim:zones` | 0 | PASS | 1s |
| `npm run audit:skills` | 0 | \| faith \| 0 \| – \| – \| – \| – \| no registry actions (trained by another system) \| | 1s |
| `npm run audit:quests` | 0 | \| Quest \| Type \| Act \| Steps \| Step kinds \| Choices \| Chain depth \| Level gate \| Flags \| | 0s |
| `npm run audit:weapons` | 0 | (20 flagged. Only static stats are compared. Attack options, specials, weaknesses and speed interplay are not modelled here.) | 1s |
| `npm run audit:economy` | 0 | - Standing sinks in code: the 2% sale tax; waypoint tithe; shop purchases (food, potions, tools); furniture gold. No upkeep, repair or decay system exists (read | 1s |
| `npm run test:cloud` | 0 | every signed-in start leads somewhere a player can act on | 31s; headless Chromium; live Supabase was not reachable from the sandbox (see Could not run); whether the test mocks it was not checked |
| `npm run sim:matrix:kit` | 0 | \| L100 \| 3.72 \| 1.45 \| 1.00 \| 3.78 \| 2.99 \| 2.66 \| 5.77 \| 1.44 \| | 58s |
| `npm run sim:matrix:dodge` | 0 | \| L100 \| 3.72 \| 1.45 \| 1.00 \| 3.78 \| 2.99 \| 2.66 \| 5.77 \| 1.44 \| | 72s |
| `npm run test:onboarding` | 0 | supabase calls: {"GET /rest/v1/world_saves":1,"GET /rest/v1/world_entitlements":1,"GET /rest/v1/world_names":1,"POST /rest/v1/world_names":1,"GET /rest/v1/duel_ | 47s; headless Chromium; logs a list of Supabase REST calls; live Supabase was not reachable from the sandbox |
| `npm run sim:firsthour` | 0 | Levels now: mining 1, smithing 1, fishing 5, vitality 1, edge 1. Save round-trip lossy keys: none. | 3s |
| `npm run test:layout` | 0 | no hard failures | 174s; headless Chromium, 7 viewports, emulated; not a physical device |
| `npm run test:net` | 124 | ✓ built in 4.65s | 300s; FAILED: killed by the 5-minute cap (exit 124). Build step finished; `tools/netmeter.ts` then threw `page.waitForTimeout: Target page, context or browser has been closed` when the timeout killed it. Proxy log showed one rejected connection to the Supabase host (403, this sandbox does not allow it). Root cause of the hang not investigated; not retried |
| `npm run perf` | 124 | region-marrow  10.6 ms  ·  peak 11.1 ms | 300s; FAILED: killed by the 5-minute cap (exit 124) after printing some per-region frame costs. Not retried |
| `npm run perf:phase1` | 2 | usage: phase1-perf.ts <baselineDist> <seamDist> [out.json] [rounds] [frames] | 1s; SKIPPED-BY-ARGS: needs `<baselineDist> <seamDist> [out.json] [rounds] [frames]`; exit 2 is the usage message |

**Tally:** 42 commands recorded: 38 exit 0; 2 failed by timeout (`npm run test:net`, `npm run perf`, exit 124); 2 skipped because they need arguments (`npm run test:phase1`, `npm run perf:phase1`, exit 2 usage message). Plus `npm ci` exit 0.

Not run (not part of the brief): `dev`, `preview` (servers), `shots`, `sheet` (screenshot tools), `docs:counts` (rewrites tracked files).

Interpretation limits: sims and audits exiting 0 means they completed without a failing assertion; several (`sim:matrix`, `sim:rates`, `sim:ttk`, `audit:*`) print tables with no pass/fail line, so exit 0 there shows only that they ran.

## Could not run

- Physical device testing (iPhone, Android): **owner** (see `docs/v2/PHYSICAL_DEVICE_CHECKLIST.md`). `test:layout` and `test:onboarding` are emulated desktop Chromium.
- Live Supabase (auth, cloud save, exchange, presence, RLS): **owner** (or anyone with an unrestricted network and the project credentials). The sandbox proxy returned 403 for the Supabase host.
- `npm run test:net` and `npm run perf`: exceeded the 5-minute cap here; **cause unknown**. Someone with a longer budget or an unrestricted network can rerun them; likely a sandbox network or headless timing issue, not confirmed.
- `npm run test:phase1` and `npm run perf:phase1`: need two built `dist` folders (baseline and seam) as arguments; whoever has both builds (any agent with the Phase 1 baseline commit) can run them. Phase 1 equivalence evidence already exists in `docs/v2/generated/phase1-seam/equivalence.json`, not re-verified here.
- Audio listening and human playtest: **owner** (G8).

## How to freeze

`git -C /home/user/Varath-World archive --format=tar.gz -o varath-world-6dc96a5.tar.gz 6dc96a513384dd4d6b7d3a9beca96edab3c6e8be` then `sha256sum varath-world-6dc96a5.tar.gz` and record the hash in the IVPF register.
