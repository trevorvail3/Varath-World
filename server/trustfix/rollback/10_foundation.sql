-- Rolls back sql/10_foundation.sql. Drops ONLY the `trustfix` schema and its contents.
-- WARNING: this deletes trustfix.events (the audit ledger) and any limits you tuned.
-- Run the later rollbacks (90, 60, 50, 40, 30, 20) first; 99_rollback_all.sql does this in order.
begin;
drop schema if exists trustfix cascade;
commit;
