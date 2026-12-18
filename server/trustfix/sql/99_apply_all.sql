-- Applies the CORE additive set (10-50) with psql. NOT APPLIED TO PRODUCTION.
--     cd server/trustfix/sql && psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f 99_apply_all.sql
-- 60 (optional ops hardening) and 90 (enforcement) are deliberately NOT included.
\ir 10_foundation.sql
\ir 11_seed_items.sql
\ir 20_exchange_checked.sql
\ir 30_trade_checked.sql
\ir 40_hiscore_guard.sql
\ir 50_world_inbox.sql
