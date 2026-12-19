#!/usr/bin/env bash
# Evidence recording commands for roadmap varath-world-v2 (prepared 2026-12-19).
# Run on the IVPF computer AFTER: roadmap in force, and the evidence tree is frozen at one commit.
# Usage: FROZEN=~/vw-frozen/vw-evidence-<short-hash> COMMIT=<short-hash> G8LOG=<path to filled playtest log> ./RECORD_COMMANDS.sh
# It records evidence only (--by claude-varath). It never verifies anything: verification is the owner's own step.
set -euo pipefail
: "${FROZEN:?set FROZEN}" "${COMMIT:?set COMMIT}" "${G8LOG:?set G8LOG}"
R=varath-world-v2; D="$FROZEN/docs/v2"; I="$D/ivpf"
rec() { g="$1"; shift; txt="$1"; shift; args=()
  for f in "$@"; do [ -f "$f" ] || { echo "missing evidence file: $f" >&2; exit 2; }; args+=(--evidence "$f"); done
  python3 -m ivpf standard record "$R" "$g" --kind evidence --by claude-varath --text "$txt (commit $COMMIT, recorded $(date -u +%F))" "${args[@]}"; }
rec G1  "Baseline record: 42 commands, results and timeouts as written" "$I/evidence/G1_BASELINE_RECORD.md"
rec G2  "Conflict list, each item fixed, logged as a defect, or marked owner decision" "$I/evidence/G2_CONFLICT_LIST.md"
rec G3  "Rights audit and register; trademark search is an open owner item unless the owner supplied it" "$D/RIGHTS_AUDIT.md" "$D/generated/rights-register.json"
rec G4  "Market comparables, second advisory pass merged, target player types (ESTIMATE)" "$I/research/G4_MARKET_RESEARCH.md" "$I/research/SECOND_PASS_MERGE.md" "$I/evidence/G4_TARGET_PLAYERS.md"
rec G5  "Sourced engine and production comparison" "$I/evidence/G5_SOURCED_COMPARISON.md"
rec G6  "Platform rules, accessibility rules, web/PWA compliance statements" "$I/research/G6_PLATFORM_RULES_RESEARCH.md" "$I/research/G6_ACCESSIBILITY_RULES.md" "$I/evidence/G6_COMPLIANCE_STATEMENTS.md" "$I/research/SECOND_PASS_MERGE.md"
rec G7  "Security, privacy and performance audit (public-safe summary)" "$I/research/G7_SECURITY_EVIDENCE_DRAFT.md"
rec G8  "Playtest log on the named build" "$G8LOG"
rec G9  "Evidence-ranked backlog" "$I/evidence/G9_BACKLOG.md"
rec G10 "Pillars, scope, owner hours" "$I/evidence/G10_PILLARS_SCOPE.md"
rec G11 "Business options, hosting terms, corrected break-even" "$I/research/G11_BUSINESS_MODEL_RESEARCH.md" "$I/research/G11_HOSTING_TERMS.md" "$I/research/SECOND_PASS_MERGE.md"
rec G12 "Technical plan and budgets" "$I/evidence/G12_TECHNICAL_PLAN.md"
rec G13 "Requirement-to-lifecycle traceability" "$I/TRACEABILITY.md"
rec G14 "Master game plan: roadmap, execution registry, readiness" "$D/ROADMAP.md" "$D/TASK_REGISTRY.md" "$I/G14_READINESS.md" "$I/TRACEABILITY.md"
echo "recorded evidence for G1-G14 (not verified)"
