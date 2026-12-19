# Varath World V2 — source of truth

**As of 2026-12-18** (originally written 2026-12-14). This folder is the single authoritative home for V2 planning, governance, decisions and status. If another document disagrees with it, this folder wins, except where a row below says otherwise.

| Document | Holds | Kind |
|---|---|---|
| [GOVERNANCE.md](GOVERNANCE.md) | Operating rules, approval gates, evidence rules, the 21-requirement standard (superseded by IVPF G1 to G23, see [ivpf/TRACEABILITY.md](ivpf/TRACEABILITY.md)) | Rules (ratified by owner decision D-004, 2026-12-14) |
| [ROADMAP.md](ROADMAP.md) | Phases 0–9, status, traceability from older plans | Plan + status |
| [DECISIONS.md](DECISIONS.md) | Dated decision log and open owner questions | Log |
| [00-baseline-audit.md](00-baseline-audit.md) | Phase 0 evidence: commands, counts, findings | Evidence (append-only per audit date) |
| [FEATURE_INVENTORY.md](FEATURE_INVENTORY.md) | Every system classed (verified / partial / stub / planned …) with sources and V2 treatment | Living; update when a feature changes class |
| [PHASE_0_5_VISUAL.md](PHASE_0_5_VISUAL.md) | Visual identity: five playable styles, measurements, recommendation, owner selection request (+ [VISUAL_AUDIT.md](VISUAL_AUDIT.md)) | Superseded by 0.5B (direction accepted as exploratory) |
| [IVPF_RECONCILIATION.md](IVPF_RECONCILIATION.md) | Authoritative IVPF game track (G1–G23) mapped to current evidence; owner actions; D-007 |
| [DEFECT_REGISTER.md](DEFECT_REGISTER.md) | Outstanding visual/technical defects with criteria and target phases |
| [ZOOM_ARCHITECTURE.md](ZOOM_ARCHITECTURE.md) | Integer-scale zoom decision record |
| [PHASE_0_5B_VISUAL.md](PHASE_0_5B_VISUAL.md) | Medieval Pixel Fantasy: R1/R2/R3 interpretations in the real Varath region, visibility audit, perf, quality review, recommendation, owner selection request (+ [R_FAMILY_SPEC.md](R_FAMILY_SPEC.md)) | Superseded by 0.5C (selection made: R3 provisional) |
| [PHASE_0_5C_ACCEPTANCE.md](PHASE_0_5C_ACCEPTANCE.md) | R3 visual baseline: owner acceptance package (before/after, lighting, memory, visibility, limitations, decisions, phone checklist) (+ [PHASE_0_5C_LIGHTING_PERF.md](PHASE_0_5C_LIGHTING_PERF.md)) | **Current owner gate** |
| [visual-bible/README.md](visual-bible/README.md) | Visual Design Bible (6 sections): authoritative visual standard on owner acceptance | **Active: R3 locked (D-015, 2026-12-18)** |
| [CONVERSION_PLAN.md](CONVERSION_PLAN.md), [VERTICAL_SLICE_VISUAL_SPEC.md](VERTICAL_SLICE_VISUAL_SPEC.md) | Production conversion inventory/plan and the Knuckle Hills + Ironvale slice spec (no conversion started) | Planning |
| [PHASE0_CLOSURE.md](PHASE0_CLOSURE.md) | Phase 0 closure package: results, risk register, executive assessment, revised roadmap, owner decisions | Current gate document |
| [INTERFACE_STANDARD.md](INTERFACE_STANDARD.md) | Permanent mobile/interface acceptance requirements (UI-1..UI-11) | Binding |
| [NETWORK_INVENTORY.md](NETWORK_INVENTORY.md) | Every request, rate before/after, tradeoffs | Update when polling changes |
| [FIRST_HOUR_ASSESSMENT.md](FIRST_HOUR_ASSESSMENT.md) | Fresh-character progression assessment | Re-run `npm run sim:firsthour` |
| [EXTENDED_SESSION.md](EXTENDED_SESSION.md) | Soak/stability results, labelled by environment | Re-run `tools/soak.ts` |
| [ACCESSIBILITY_AUDIT.md](ACCESSIBILITY_AUDIT.md) | axe + manual findings A1-A10 | Re-run `tools/a11y-audit.ts` |
| [RESEARCH_LOG.md](RESEARCH_LOG.md) | External sources, applicability, limits | Append |
| [PHYSICAL_DEVICE_CHECKLIST.md](PHYSICAL_DEVICE_CHECKLIST.md) | Owner's 15-minute phone acceptance list (outstanding) | Fill in |
| [generated/](generated/) | `counts.md`, `quests-audit.md`, `skills-audit.md`, `weapons-audit.md` | **Generated**, never hand-edit |

## Precedence

1. **Code and registries** (`src/content/*`, `src/core/*`) are the truth about what the game *is*. Counts come only from `npm run docs:counts`.
2. `docs/v2/*` is the truth about what the game *will be* and the rules for getting there.
3. `docs/OSRS_PARITY.md` is the **historical record** of Phases 1–4 (combat parity, thieving, endgame, Greater World), with a Phase 2 scope that is now folded into ROADMAP.md. It is not edited further except to fix factual errors.
4. `docs/CANON_LEDGER.md` governs the canon relationship to the Varath idle game.
5. The Vault notes under `Projects/Brands/ironvail-studios/varath-world/` are a **map that points here**. They hold no counts and no plan detail of their own.

## Commands

```bash
npm run typecheck          # tsc --noEmit
npm run build              # typecheck + vite build
npm run validate           # content validator (exit 1 on any ERROR)
npm run validate:negative  # plants 7 defects; must CATCH all 7
npm run docs:counts        # regenerate generated/counts.md
npm run audit:quests       # also audit:skills, audit:weapons
npm run sim:<name>         # 20 seeded sims; see package.json
npm run shots              # browser screenshot tour (needs /opt/pw-browsers)
```

## How to keep this true

- Change behaviour → update ROADMAP.md status in the same commit.
- A decision is made → one line in DECISIONS.md, dated.
- Never write a count by hand. Link `generated/counts.md`.
- Evidence goes in an audit file with the exact command, commit and exit code. "Passed" means a command ran and exited 0 in this repo; it does not mean the game is good.
