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
Patterns: Stripe live/test keys, AWS key ids, PEM private keys, GitHub and Slack tokens, `service_role`, JWT-shaped strings. Result: **no secret values found**. `service_role` appears only in documentation and the SQL test stub as a role name. `src/client/supabase.ts` contains the shipped publishable client key and project reference, which are public by design for a browser client; the safeguard is row-level security and grants, not secrecy. History was not scanned (a pattern search for `service_role` in src/tools history found only the publishable-key commit); a dedicated history scanner was not run. No history rewrite is proposed.

## Minimum hardware statement
UNKNOWN. Needs a physical-device pass (DEF-09); desktop headless and CPU-throttled numbers only. Do not publish a minimum spec until measured.

## Not covered
Production Supabase configuration, hosting settings, CSP (none exists), penetration testing, and any human review.
