-- Rolls back EVERYTHING in server/trustfix/sql, newest first, with psql:
--     cd server/trustfix/rollback && psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f 99_rollback_all.sql
-- Every included script is guarded (`if exists` / to_regclass), so it is safe on a database where only
-- some migrations were applied, and safe to run twice.
-- WARNING: 10_foundation rollback deletes trustfix.events (the audit ledger) and tuned limits.
\ir 90_enforce_checked_only.sql
\ir 60_optional_ops_hardening.sql
\ir 50_world_inbox.sql
\ir 40_hiscore_guard.sql
\ir 30_trade_checked.sql
\ir 20_exchange_checked.sql
\ir 11_seed_items.sql
\ir 10_foundation.sql
