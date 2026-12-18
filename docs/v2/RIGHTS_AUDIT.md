---
title: RIGHTS_AUDIT (status pointer; detail held privately)
type: note
status: active
created: 2026-12-18
updated: 2026-12-18
---
# RIGHTS_AUDIT

**Status pointer only.** The full rights, exposure and repository-visibility analysis is held in the owner's private records, because this repository is public and that analysis includes IP and strategy statements. This path is kept so cross-references resolve. Re-home the full audit here only after the owner decides repository visibility.

Public-safe records in this repository:

* `docs/v2/PROVENANCE.md` - attribution and provenance register (code, art, audio, dependencies, authorship, ported content).
* `docs/v2/FONT_LICENCES.md` - licence record for the web fonts loaded in production.
* `docs/v2/generated/rights-register.json` - machine-readable register (`node tools/rights-audit.mjs`; `--check` is a screening gate).
* `tools/rights-history-scan.mjs` - read-only full-history scan helper; prints counts and paths only.

State at 2026-12-18 (evidence in the records above): no LICENSE or notices file exists; no licence has been granted by this stub or by the registers; repository visibility is unchanged; owner decisions on licensing, notices, fonts and visibility are open.
