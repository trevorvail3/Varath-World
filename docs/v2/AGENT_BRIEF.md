---
title: Implementation agent brief (read before touching code)
type: spec
status: active
created: 2026-12-22
updated: 2026-12-22
---
# Implementation agent brief

Authority: owner directive 2026-12-22 (D-062). Plan: `TASK_REGISTRY.md` rows (acceptance criteria are fixed; never weaken one to pass). Design: `design-bible/`, `visual-bible/`, `ROADMAP.md`. Defects: `DEFECT_REGISTER.md`. Three architecture rules: pure deterministic core (injected now/rng) · intents in, events out · content is data. Preserve save compatibility and item/content ids (no `SAVE_VERSION` bump without a recorded decision in `DECISIONS.md`), the 2D top-down tile-RPG identity, R3 art direction, and never silently replace an unreadable save with a new profile.

## Hard boundaries
- Zero spend. No new paid service, asset purchase or dependency with a fee. No generic AI or proprietary RuneScape assets (procedural/code-generated art is the house method).
- No production change, deployment, repo-visibility change, history rewrite, database/ACL/RLS change, or irreversible player-data migration. Do not restore or enable unsafe online features (player trading, duels, Exchange, presence, hiscores writes) beyond what the public branch already has; registry C13 / `GATE:SEC` rows wait. Do not read, push or reference the private security branch.
- Never put emails, tokens, keys, the backend project reference or security specifics in any file. Run `node tools/publish-guard.mjs --staged` (the pre-commit hook does) and fix findings; neutral commit messages.
- Do not modify `/home/user/ivpf`. Do not claim IVPF verification.

## Running anything that can touch a network (D-060)
Browser tools already go through `tools/net-guard.ts` (`launchGuarded`). Defence in depth: run them inside a network namespace with loopback up:
```
export PW_CHROME=/opt/pw-browsers/chromium
unshare -rn python3 /tmp/claude-0/s/060766406691/scratchpad/lo.py <command>     # e.g. npm run test:layout
```
Never launch a browser any other way; `npm run check:net-isolation` must stay green. Use `timeout`. Never unset proxy variables or disable TLS checks.

## Per row
Define acceptance in the row's evidence file `docs/v2/evidence/<row id>.md` first, implement the smallest change that meets it, run `npm run build` (includes typecheck), `npm run validate` (+ `validate:negative`), the relevant `sim:*`/`audit:*`, `npm run test:layout` where UI changed, and a negative control where the row names one. Label every performance number desktop / emulation / automated; automated browser runs are not human play and not physical-device validation. Record new defects in `DEFECT_REGISTER.md`. Do not claim a result you did not run.

## Delivery
Work in your own git worktree/branch as told. Commit small, verified work packages; end each commit message with the two attribution trailer lines (Co-Authored-By and Claude-Session) that the coordinator's prompt gives you (they are not repeated here because the publish guard rejects email-shaped text in files). Do not push. Do not edit `TASK_REGISTRY.md`, `HANDOFF.md` or `DECISIONS.md` (the coordinator does); put status and decisions in your final report. Keep edits to shared files (`src/main.ts`, `src/client/loop.ts`, `src/core/worldCore.ts`) minimal and localised; prefer new modules. Report: rows done with evidence paths, commands run with results, rows partial or blocked and why, new defects, files touched.
