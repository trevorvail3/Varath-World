-- Rolls back sql/11_seed_items.sql (empties the allow-list; the table itself is dropped by rollback/10).
begin;
do $$ begin
  if to_regclass('trustfix.item_allow') is not null then execute 'truncate trustfix.item_allow'; end if;
end $$;
commit;
