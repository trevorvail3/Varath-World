---
title: G7 security and dependency evidence (coordinator-run, advisory)
type: output
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# G7 evidence draft — dependency audit and secret scan

Run 2026-12-18 on branch `claude/zealous-maxwell-gmbk4y` by the coordinator. Not IVPF-verified; not a human security review.

## `npm audit` (registry advisory data as of today)
5 findings: 1 critical, 3 high, 1 moderate, 91 packages total (1 production, 91 dev/optional as npm counts).

| package | severity | direct? | note |
|---|---|---|---|
| vite (^5.4.10, affected range ≤6.4.5) | critical | direct | build/dev tool; npm's fix is a major bump to 8.x |
| esbuild | moderate | transitive via vite | dev-server advisory |
| postcss | high | transitive | non-breaking fix available |
| nanoid | high | transitive | non-breaking fix available |
| source-map-js | high | transitive | non-breaking fix available |

**Reading (ESTIMATE, not verified by reproduction):** all five are build-time tooling; the shipped artefact is a static bundle. Whether any advisory is reachable in the production bundle was not tested. Exposure is therefore the dev server (do not expose `vite dev` to a network) and the build machine.
**Action, not yet taken:** the non-breaking fixes can be applied; the vite major bump changes the build and needs the full regression suite. Both are build changes, so they wait for the plan gate (registry row C1) unless the owner authorises earlier. Nothing was changed.

## Secret scan (pattern grep on tracked files, working tree)
Patterns: Stripe live/test keys, AWS key ids, PEM private keys, GitHub and Slack tokens, `service_role`, JWT-shaped strings. Result: **no secret values found**. `service_role` appears only in documentation and the SQL test stub as a role name. `src/client/supabase.ts` contains the shipped publishable client key and project reference, which are public by design for a browser client; the safeguard is row-level security and grants, not secrecy. **History scan (added 2026-12-18):** pattern search over every added line in all 103 commits on all refs (Stripe/AWS/GitHub/Slack token shapes, PEM private keys, `sb_secret_`, JWT-shaped strings, common webmail addresses). Result: no secret values. The only two private-key-shaped hits are the repository's own scanner pattern strings. A dedicated scanner (gitleaks or similar) was not available, so this is a pattern search, not a tool-certified scan. No history rewrite is proposed.

## Never-ship scan of the built game (added 2026-12-18)
`npm run build`, then a case-insensitive term search of all built JavaScript (2.46 MB, main and lab chunks): `godmode`, `cheat`, `debugger`, `console.log`, `TODO`, `localhost`, `admin`, `sourceMappingURL`: **0 hits each**; no `.map` files shipped; lab code kept out of the main chunk by `check:bundle`. Limits: a term list, not a review of intentionally included debug paths; the lab page (`lab.html`) ships in the same build by design and is a visual workbench.

## Performance and minimum hardware
G7 allows "the nearest machine available, with the gap named". Nearest machine: desktop headless Chromium plus CDP 4x/6x CPU throttle (see PHASE_0_5C_LIGHTING_PERF.md). Gap: no physical phone, no stated minimum hardware. Do not publish a minimum spec until measured on devices (DEF-09).

## Not covered
Production Supabase configuration, hosting settings, CSP (none exists), penetration testing, and any human review.
