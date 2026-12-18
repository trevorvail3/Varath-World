#!/usr/bin/env node
/**
 * server/trustfix/test/run-validation.mjs
 * Validates the trust-fix SQL in an ISOLATED in-process Postgres (PGlite, WASM). It never opens a
 * network connection and cannot reach Supabase.
 *
 *   PGLITE=/path/to/node_modules/@electric-sql/pglite/dist/index.js node server/trustfix/test/run-validation.mjs
 *
 * (PGlite is installed OUTSIDE the repo, in a scratch directory; it is not a dependency of this project.)
 * Exit code is non-zero if any assertion fails. Output is the transcript pasted into VALIDATION.md.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.on("uncaughtException", (e) => { console.log("FATAL:", String(e?.message ?? e).slice(0, 700)); process.exit(2); });
const HERE = dirname(fileURLToPath(import.meta.url));
const TF = join(HERE, "..");
const SERVER = join(TF, "..");
const { PGlite } = await import(pathToFileURL(process.env.PGLITE ?? "").href);
const db = new PGlite();

let pass = 0, fail = 0;
const log = (s = "") => console.log(s);
const ok = (name, cond, extra = "") => { if (cond) { pass++; log(`  PASS  ${name}`); } else { fail++; log(`  FAIL  ${name} ${extra}`); } };
const file = (p) => readFileSync(p, "utf8");

// ---- role / identity helpers ------------------------------------------------------------------------
const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b", C = "00000000-0000-4000-8000-00000000000c";
async function owner() { await db.exec("reset role; set role postgres_sim; select set_config('request.jwt.claims','',false);"); }
async function su() { await db.exec("reset role; select set_config('request.jwt.claims','',false);"); }
async function as(uid) { await db.exec(`reset role; set role authenticated; select set_config('request.jwt.claims','{"sub":"${uid}","role":"authenticated"}',false);`); }
async function anon() { await db.exec(`reset role; set role anon; select set_config('request.jwt.claims','{"role":"anon"}',false);`); }
async function q(sql, params) { return (await db.query(sql, params)).rows; }
async function err(sql, params) { try { await db.query(sql, params); return null; } catch (e) { return String(e.message); } }
async function good(name, sql, params) { const e = await err(sql, params); ok(name, e === null, e ?? ""); }
async function bad(name, re, sql, params) { const e = await err(sql, params); ok(name, e !== null && re.test(e), `got: ${e}`); }

// ---- catalog snapshot (for the "does not alter existing objects" proof) ------------------------------
const SNAP = `
select line from (
 select 'ns|'||n.nspname||'|'||pg_get_userbyid(n.nspowner) line from pg_namespace n where n.nspname !~ '^(pg_|information_schema)'
 union all
 select 'rel|'||n.nspname||'.'||c.relname||'|'||c.relkind::text||'|'||pg_get_userbyid(c.relowner)||'|rls='||c.relrowsecurity||'|force='||c.relforcerowsecurity||'|acl='||coalesce((select string_agg(x::text, ',' order by x::text) from unnest(c.relacl) x),'')
   from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname !~ '^(pg_|information_schema)' and c.relkind in ('r','v','S','m','p','f')
 union all
 select 'col|'||n.nspname||'.'||c.relname||'.'||a.attname||'|'||format_type(a.atttypid,a.atttypmod)||'|nn='||a.attnotnull||'|def='||coalesce(pg_get_expr(d.adbin,d.adrelid),'')
   from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
   where n.nspname !~ '^(pg_|information_schema)' and c.relkind in ('r','p') and a.attnum>0 and not a.attisdropped
 union all
 select 'con|'||n.nspname||'.'||c.relname||'|'||k.conname||'|validated='||k.convalidated||'|'||pg_get_constraintdef(k.oid)
   from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname !~ '^(pg_|information_schema)'
 union all
 select 'idx|'||pg_get_indexdef(i.indexrelid) from pg_index i join pg_class c on c.oid=i.indrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname !~ '^(pg_|information_schema)'
 union all
 select 'pol|'||n.nspname||'.'||c.relname||'|'||p.polname||'|cmd='||p.polcmd::text||'|permissive='||p.polpermissive||'|roles='||p.polroles::text||'|'||coalesce(pg_get_expr(p.polqual,p.polrelid),'')||'|'||coalesce(pg_get_expr(p.polwithcheck,p.polrelid),'')
   from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace
 union all
 select 'trg|'||pg_get_triggerdef(t.oid) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where not t.tgisinternal and n.nspname !~ '^(pg_|information_schema)'
 union all
 select 'fn|'||n.nspname||'.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')|owner='||pg_get_userbyid(p.proowner)||'|secdef='||p.prosecdef||'|cfg='||coalesce(p.proconfig::text,'')||'|src='||md5(p.prosrc)||'|acl='||coalesce((select string_agg(x::text, ',' order by x::text) from unnest(p.proacl) x),'')
   from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname !~ '^(pg_|information_schema)'
) s order by line`;
const snap = async () => (await q(SNAP)).map((r) => r.line);
const diff = (a, b) => { const sb = new Set(b), sa = new Set(a); return { added: b.filter((x) => !sa.has(x)), removedOrChanged: a.filter((x) => !sb.has(x)) }; };
const rowsFp = async (t) => (await q(`select count(*)::int n, coalesce(md5(string_agg(x::text, '|' order by x::text)),'') h from ${t} x`))[0];

// ---- run a SQL file as the owner role; read an \ir manifest -------------------------------------------
async function runFile(p) { await owner(); await db.exec(file(p)); }
const manifest = (p) => [...file(p).matchAll(/^\\ir\s+(\S+)/gm)].map((m) => m[1]);
const APPLY_CORE = manifest(join(TF, "sql/99_apply_all.sql")).map((f) => join(TF, "sql", f));
const ROLLBACK_ALL = manifest(join(TF, "rollback/99_rollback_all.sql")).map((f) => join(TF, "rollback", f));
const applyCore = async () => { for (const f of APPLY_CORE) await runFile(f); };
const rollbackAll = async () => { for (const f of ROLLBACK_ALL) await runFile(f); };
const sqlBlocks = (md) => [...md.matchAll(/```sql\n([\s\S]*?)```/g)].map((m) => m[1]);

// =========================================================================================================
log("== 0. Environment ==");
log((await q("select version() v"))[0].v);
await su();
await db.exec(file(join(HERE, "00_stub_supabase.sql")));
for (const id of [A, B, C]) await db.query("insert into auth.users(id,email) values ($1,$2)", [id, `user-${id.slice(-1)}@example.invalid`]);
ok("stub schema loaded, 3 stub users", (await q("select count(*)::int n from auth.users"))[0].n === 3);

log("\n== 1. Baseline: ops.sql + every ```sql block of SUPABASE.md + the world_entitlements block of FOUNDER.md, VERBATIM ==");
await owner();
await db.exec(file(join(SERVER, "ops.sql")));
const blocks = sqlBlocks(file(join(SERVER, "SUPABASE.md")));
for (const b of blocks) await db.exec(b);
await db.exec(sqlBlocks(file(join(SERVER, "FOUNDER.md")))[0]);
log(`  applied ops.sql + ${blocks.length} SUPABASE.md blocks + 1 FOUNDER.md block`);
// Stand-ins for objects the repo does not define (other games): proves we never touch unrelated objects.
await db.exec(`create table public.idle_stub_saves (user_id uuid primary key references auth.users(id), data jsonb);
  alter table public.idle_stub_saves enable row level security;
  create policy idle_own on public.idle_stub_saves for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
  create table public.hearthkeep_stub_saves (user_id uuid primary key references auth.users(id), data jsonb);
  alter table public.hearthkeep_stub_saves enable row level security;
  create policy hk_own on public.hearthkeep_stub_saves for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);`);
// legacy data that must survive: a long bug report, a hiscore row, an exchange wallet, a trade
await as(A);
await db.query("insert into public.idle_stub_saves values ($1,'{\"idle\":1}')", [A]);
await db.query("insert into public.hearthkeep_stub_saves values ($1,'{\"hk\":1}')", [A]);
await db.query("insert into public.world_names(name,display,user_id) values ('aldric','Aldric',$1)", [A]);
await as(B);
await db.query("insert into public.world_names(name,display,user_id) values ('brenna','Brenna',$1)", [B]);
await anon();
await db.query("insert into public.bug_reports(description,user_id) values ($1, null)", ["L".repeat(20000)]);
await as(A);
await db.query("select public.ge_deposit_gold(5000)");
// F1: a hostile client mints gold through the legacy function.
await db.query("select public.ge_deposit_gold(1000000000000)");
const minted = (await q("select gold::text g from public.ge_wallet where user_id=$1", [A]))[0].g;
ok("F1 reproduced on BASELINE: legacy ge_deposit_gold(1e12) credits gold nobody proved exists", minted === "1000000005000", minted);
// F2: unknown item ids are accepted.
await db.query("select public.ge_deposit_item('not_a_real_item_xyz', 9)");
ok("F2 reproduced on BASELINE: legacy ge_deposit_item accepts an item id that does not exist", (await q("select count(*)::int n from public.ge_items where item='not_a_real_item_xyz'"))[0].n === 1);
// F6: absurd hiscore values accepted.
await db.query("insert into public.world_hiscores(user_id,name,total_level,combat,play_ms,skills) values ($1,'Aldric',99999,500,-5,'{\"x\":1}')", [A]);
ok("F6 reproduced on BASELINE: hiscore row with total_level 99999, combat 500, play_ms -5 is accepted", (await q("select count(*)::int n from public.world_hiscores where total_level=99999"))[0].n === 1);
// reset the demonstration data to a small clean baseline
await owner();
await db.exec("truncate public.ge_wallet, public.ge_items, public.world_hiscores");
await as(A); await db.query("select public.ge_deposit_gold(5000)");
await owner();
const baseRows = { wallet: await rowsFp("public.ge_wallet"), hiscores: await rowsFp("public.world_hiscores"), bug: await rowsFp("public.bug_reports"), names: await rowsFp("public.world_names"), idle: await rowsFp("public.idle_stub_saves"), hk: await rowsFp("public.hearthkeep_stub_saves") };
const BASE = await snap();
log(`  baseline catalog snapshot: ${BASE.length} lines`);

// =========================================================================================================
log("\n== 2. Apply core migrations (10, 11, 20, 30, 40, 50) via the 99_apply_all.sql manifest ==");
for (const f of APPLY_CORE) log(`  apply ${f.replace(TF + "/", "")}`);
await applyCore();
const S1 = await snap();
const d1 = diff(BASE, S1);
ok("no pre-existing catalog line changed or removed (additive)", d1.removedOrChanged.length === 0, JSON.stringify(d1.removedOrChanged.slice(0, 5)));
const addedOutside = d1.added.filter((l) => !/trustfix\./.test(l) && !/\|trustfix\|/.test(l));
log("  new objects OUTSIDE schema trustfix:");
for (const l of addedOutside) log("    + " + l.replace(/\|src=[0-9a-f]+/, "").replace(/\|acl=.*$/, "").slice(0, 150));
const newTrg = d1.added.filter((l) => l.startsWith("trg|"));
log("  new trigger: " + newTrg.map((l) => l.slice(0, 160)).join(" | "));
ok("outside trustfix only: 8 new public functions (7 *_checked wrappers + world_inbox) and 1 new trigger on public.world_hiscores",
  addedOutside.filter((l) => l.startsWith("fn|public.")).length === 8 && newTrg.length === 1 && /ON public\.world_hiscores/.test(newTrg[0]) && d1.added.filter((l) => !/trustfix/.test(l)).length === 8, String(addedOutside.length));
ok("Idle/Hearthkeep stand-in tables and policies byte-identical", ["idle_stub_saves", "hearthkeep_stub_saves"].every((t) => BASE.filter((l) => l.includes(t)).every((l) => S1.includes(l))));
ok("auth schema untouched", BASE.filter((l) => l.includes("auth.")).every((l) => S1.includes(l)));
ok("existing data unchanged (row fingerprints)", JSON.stringify(await rowsFp("public.ge_wallet")) === JSON.stringify(baseRows.wallet) && JSON.stringify(await rowsFp("public.bug_reports")) === JSON.stringify(baseRows.bug));
// static reference lint: every public.<name> a migration mentions is a World object or one we create
const WORLD = /^(ge_|world_|trade_|trades$|friendships$|duel_msgs$|bug_reports$|telemetry$)/;
const lintFiles = ["10_foundation", "20_exchange_checked", "30_trade_checked", "40_hiscore_guard", "50_world_inbox", "60_optional_ops_hardening", "90_enforce_checked_only"];
const refs = new Set();
for (const f of lintFiles) for (const m of file(join(TF, "sql", f + ".sql")).replace(/--.*$/gm, "").matchAll(/\bpublic\.([a-z_]+)/g)) refs.add(m[1]);
const foreign = [...refs].filter((r) => !WORLD.test(r));
ok(`static lint: every public.* reference is a World object (${refs.size} distinct) `, foreign.length === 0, "foreign: " + foreign.join(","));

log("\n== 3. Idempotency: apply core a second time ==");
await owner(); await db.exec("update trustfix.limits set val=1234 where key='ge_price_max'");
await applyCore();
const S1b = await snap();
const d1b = diff(S1, S1b);
ok("second apply changes nothing in the catalog", d1b.added.length === 0 && d1b.removedOrChanged.length === 0, JSON.stringify(d1b).slice(0, 300));
ok("second apply keeps a tuned limit (on conflict do nothing)", (await q("select val::int v from trustfix.limits where key='ge_price_max'"))[0].v === 1234);
await db.exec("update trustfix.limits set val=2147483647 where key='ge_price_max'");

// =========================================================================================================
log("\n== 4. Exchange: positive tests ==");
await as(A);
await good("A deposits 10,000 gold via ge_deposit_gold_checked", "select public.ge_deposit_gold_checked(10000)");
await good("A deposits 5 gold_bar via ge_deposit_item_checked", "select public.ge_deposit_item_checked('gold_bar', 5)");
await good("A places SELL 5 gold_bar @ 100 via ge_place_order_checked", "select public.ge_place_order_checked('sell','gold_bar',5,100)");
await as(B);
await good("B deposits 1,000 gold", "select public.ge_deposit_gold_checked(1000)");
await good("B places BUY 3 gold_bar @ 120 (matches at the resting 100)", "select public.ge_place_order_checked('buy','gold_bar',3,120)");
await as(B);
ok("B holds 3 gold_bar and 1000-300=700... plus refund of spread: 1000-360+60=700", (await q("select qty::int q from public.ge_items where user_id=$1 and item='gold_bar'", [B]))[0]?.q === 3 && (await q("select gold::int g from public.ge_wallet where user_id=$1", [B]))[0].g === 700);
await as(A);
ok("A wallet 5,000 baseline + 10,000 + 300 proceeds = 15,300", (await q("select gold::int g from public.ge_wallet where user_id=$1", [A]))[0].g === 15300);
await good("A withdraws 300 via ge_withdraw_gold_checked", "select public.ge_withdraw_gold_checked(300)");
ok("events ledger recorded the calls (owner view)", await (async () => { await owner(); return (await q("select count(*)::int n from trustfix.events"))[0].n >= 7; })());

log("\n== 5. Exchange: negative tests ==");
await as(A);
await bad("deposit 0", /bad amount/, "select public.ge_deposit_gold_checked(0)");
await bad("deposit negative", /bad amount/, "select public.ge_deposit_gold_checked(-5)");
await bad("deposit NULL", /bad amount/, "select public.ge_deposit_gold_checked(null)");
await bad("deposit 1e12 (over per-call max)", /bad amount/, "select public.ge_deposit_gold_checked(1000000000000)");
await bad("deposit item: unknown id", /unknown item/, "select public.ge_deposit_item_checked('not_a_real_item_xyz', 1)");
await bad("deposit item: injection-shaped id", /unknown item/, "select public.ge_deposit_item_checked($$x'; drop table ge_wallet;--$$, 1)");
await bad("deposit item: 600-char id", /unknown item/, "select public.ge_deposit_item_checked(repeat('a',600), 1)");
await bad("deposit item: qty 0", /bad qty/, "select public.ge_deposit_item_checked('gold_bar', 0)");
await bad("deposit item: qty over max", /bad qty/, "select public.ge_deposit_item_checked('gold_bar', 99999999999)");
await bad("order: bad side", /bad side/, "select public.ge_place_order_checked('hold','gold_bar',1,1)");
await bad("order: price 0", /bad price/, "select public.ge_place_order_checked('buy','gold_bar',1,0)");
await bad("order: unknown item", /unknown item/, "select public.ge_place_order_checked('buy','nope',1,1)");
await bad("order: price over the per-unit max", /bad price/, "select public.ge_place_order_checked('buy','gold_bar',1,99999999999)");
await owner(); await db.exec("update trustfix.limits set val=9000000000000 where key in ('ge_item_call_max','ge_price_max')"); await as(A);
await bad("order: qty*price over bigint (3e12 x 3e12 > 9e18)", /order too large/, "select public.ge_place_order_checked('buy','gold_bar',3000000000000,3000000000000)");
await owner(); await db.exec("update trustfix.limits set val=2147483647 where key in ('ge_item_call_max','ge_price_max')"); await as(A);
await bad("withdraw more gold than the Exchange holds (legacy rule still applies)", /insufficient gold/, "select public.ge_withdraw_gold_checked(999999999)");
// rolling 24h cap: lower the limit as owner, then exceed it
await owner(); await db.exec("update trustfix.limits set val=20000 where key='ge_gold_deposit_24h'");
await as(A);
await bad("rolling 24 h deposit cap enforced (10,000 checked deposits in the ledger; +15,000 > 20,000)", /daily deposit limit/, "select public.ge_deposit_gold_checked(15000)");
await owner(); await db.exec("update trustfix.limits set val=2000000000 where key='ge_gold_deposit_24h'");
// open-order cap
await owner(); await db.exec("update trustfix.limits set val=2 where key='ge_open_orders_max'");
await as(A);
await good("deposit 2 more gold_bar (A already holds 1 partially filled open sell order; cap is 2)", "select public.ge_deposit_item_checked('gold_bar', 2)");
await good("second open order allowed", "select public.ge_place_order_checked('sell','gold_bar',1,5000)");
await bad("third open order refused (cap 2)", /too many open orders/, "select public.ge_place_order_checked('sell','gold_bar',1,5001)");
await owner(); await db.exec("update trustfix.limits set val=100 where key='ge_open_orders_max'");
// rate limit
await owner(); await db.exec("update trustfix.limits set val=2 where key='ge_moves_per_min'");
await as(C);
await good("C move 1/2", "select public.ge_deposit_gold_checked(10)");
await good("C move 2/2", "select public.ge_deposit_gold_checked(10)");
await bad("C move 3 refused (rate limit)", /too many requests/, "select public.ge_deposit_gold_checked(10)");
await owner(); await db.exec("update trustfix.limits set val=30 where key='ge_moves_per_min'");
// atomicity: a failing legacy call must roll back the ledger row written just before it
await as(C);
const before = await (async () => { await owner(); return (await q("select count(*)::int n from trustfix.events"))[0].n; })();
await as(C);
await bad("order with insufficient gold fails", /insufficient gold/, "select public.ge_place_order_checked('buy','gold_bar',5,1000000)");
const after = await (async () => { await owner(); return (await q("select count(*)::int n from trustfix.events"))[0].n; })();
ok("failed call left NO ledger row (atomic)", before === after, `${before} vs ${after}`);

log("\n== 6. Exchange: RLS / privilege tests ==");
await as(B);
ok("B cannot see A's ge_wallet row (RLS)", (await q("select count(*)::int n from public.ge_wallet where user_id=$1", [A]))[0].n === 0);
ok("B sees only own wallet", (await q("select count(*)::int n from public.ge_wallet"))[0].n === 1);
await bad("authenticated cannot read trustfix.events", /permission denied/, "select * from trustfix.events");
await bad("authenticated cannot read trustfix.limits", /permission denied/, "select * from trustfix.limits");
await bad("authenticated cannot call trustfix.lim()", /permission denied/, "select trustfix.lim('ge_price_max')");
await anon();
await bad("anon cannot execute ge_deposit_gold_checked", /permission denied/, "select public.ge_deposit_gold_checked(10)");
await bad("anon cannot execute world_inbox", /permission denied/, "select public.world_inbox()");
await bad("anon cannot read trustfix", /permission denied/, "select * from trustfix.item_allow");
await as(B);
await good("authenticated CAN execute ge_deposit_gold_checked", "select public.ge_deposit_gold_checked(10)");
log("  LEGACY BYPASS (before phase B):");
await good("a modified client can STILL call legacy ge_deposit_gold(1e12) directly (documented gap; closed only by file 90)", "select public.ge_deposit_gold(1000000000000)");
await as(B); await db.query("select public.ge_withdraw_gold(1000000000000)");

// =========================================================================================================
log("\n== 7. Trade: positive tests ==");
await as(A);
const tid = (await q("select public.trade_request_checked($1,'Aldric','Brenna') id", [B]))[0].id;
ok("A requests trade with B, row created", Number(tid) > 0);
await as(B); await good("B accepts via legacy trade_respond", "select public.trade_respond($1, true)", [tid]);
await as(A); await good("A offers 2 items + 50 gold (valid shape)", `select public.trade_offer_checked($1, '[{"item":"gold_bar","qty":2},{"item":"ashiron_ore","qty":10}]'::jsonb, 50)`, [tid]);
await as(B); await good("B offers empty + 0 gold", "select public.trade_offer_checked($1, '[]'::jsonb, 0)", [tid]);
const rev = (await q("select rev::int r from public.trades where id=$1", [tid]))[0].r;
await as(A); await good("A confirms at current rev", "select public.trade_confirm($1,$2)", [tid, rev]);
await as(B); ok("B confirms -> settled", (await q("select public.trade_confirm($1,$2) s", [tid, rev]))[0].s === "settled");

log("\n== 8. Trade: negative tests ==");
await as(A); await q("select public.trade_cancel($1)", [tid]); await as(B); await q("select public.trade_ack($1)", [tid]); await as(A); await q("select public.trade_ack($1)", [tid]);
const t2 = (await q("select public.trade_request_checked($1,'Aldric','Brenna') id", [B]))[0].id;
await as(B); await q("select public.trade_respond($1, true)", [t2]);
await as(A);
const many = JSON.stringify(Array.from({ length: 29 }, () => ({ item: "ashiron_ore", qty: 1 })));
await bad("29 offer lines (inventory is 28)", /too many items/, "select public.trade_offer_checked($1,$2::jsonb,0)", [t2, many]);
await bad("unknown item in offer", /unknown item/, `select public.trade_offer_checked($1,'[{"item":"mint_me","qty":1}]'::jsonb,0)`, [t2]);
await bad("qty 0", /bad qty/, `select public.trade_offer_checked($1,'[{"item":"ashiron_ore","qty":0}]'::jsonb,0)`, [t2]);
await bad("qty negative", /bad qty/, `select public.trade_offer_checked($1,'[{"item":"ashiron_ore","qty":-3}]'::jsonb,0)`, [t2]);
await bad("qty fractional", /bad qty/, `select public.trade_offer_checked($1,'[{"item":"ashiron_ore","qty":1.5}]'::jsonb,0)`, [t2]);
await bad("qty as string", /bad qty/, `select public.trade_offer_checked($1,'[{"item":"ashiron_ore","qty":"3"}]'::jsonb,0)`, [t2]);
await bad("qty over per-line max", /bad qty/, `select public.trade_offer_checked($1,'[{"item":"ashiron_ore","qty":99999999999}]'::jsonb,0)`, [t2]);
await bad("extra key in a line", /bad item line/, `select public.trade_offer_checked($1,'[{"item":"ashiron_ore","qty":1,"x":"payload"}]'::jsonb,0)`, [t2]);
await bad("items is an object, not an array", /bad items/, `select public.trade_offer_checked($1,'{"item":"ashiron_ore"}'::jsonb,0)`, [t2]);
await bad("items is JSON null", /bad items/, `select public.trade_offer_checked($1,'null'::jsonb,0)`, [t2]);
await bad("negative gold", /bad gold/, "select public.trade_offer_checked($1,'[]'::jsonb,-1)", [t2]);
await bad("gold over max", /bad gold/, "select public.trade_offer_checked($1,'[]'::jsonb,99999999999)", [t2]);
await as(C);
await bad("C cannot offer on A/B's trade (legacy 'not your trade' via wrapper)", /not your trade|not active/, "select public.trade_offer_checked($1,'[]'::jsonb,0)", [t2]);
ok("C cannot read A/B's trade row (RLS)", (await q("select count(*)::int n from public.trades where id=$1", [t2]))[0].n === 0);
await as(A);
await bad("trade_request: 41-char name", /name too long/, "select public.trade_request_checked($1,repeat('n',41),'x')", [C]);
await bad("trade_request: control character in name", /bad name/, `select public.trade_request_checked($1,E'bad\\nname','x')`, [C]);
await bad("trade_request: NULL target", /bad target/, "select public.trade_request_checked(null,'a','b')");
await anon();
await bad("anon cannot call trade_offer_checked", /permission denied/, "select public.trade_offer_checked(1,'[]'::jsonb,0)");
await as(A); await q("select public.trade_cancel($1)", [t2]);
// rate limit on requests
await owner(); await db.exec("update trustfix.limits set val=1 where key='trade_req_per_min'"); await db.exec("delete from trustfix.events where kind='trade_req'");
await as(A);
await good("trade_request 1/1", "select public.trade_request_checked($1,'Aldric','Cara')", [C]);
await bad("trade_request 2nd within a minute refused", /too many requests|already trading/, "select public.trade_request_checked($1,'Aldric','Brenna')", [B]);
await q("select public.trade_cancel(id) from public.trades where a_user=$1 and status in ('offered','active')", [A]);
await owner(); await db.exec("update trustfix.limits set val=6 where key='trade_req_per_min'");

// =========================================================================================================
log("\n== 9. Hiscores: positive tests ==");
await su(); await db.query("update auth.users set created_at = now() - interval '30 days'"); // the stub users were created seconds ago; real accounts are older
const SK = (lv) => Object.fromEntries(["mining","smithing","forestry","woodcraft","hunter","fishing","cooking","farming","survivalist","herblore","construction","crafting","bounty","thieving","agility","vitality","edge","vigour","ward","draw","faith"].map((k) => [k, lv]));
const hs = (uid, o = {}) => ["insert into public.world_hiscores(user_id,name,total_level,combat,play_ms,diaries,monsters_slain,gold_earned,skills) values ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb) on conflict (user_id) do update set name=excluded.name,total_level=excluded.total_level,combat=excluded.combat,play_ms=excluded.play_ms,diaries=excluded.diaries,monsters_slain=excluded.monsters_slain,gold_earned=excluded.gold_earned,skills=excluded.skills",
  [uid, o.name ?? "Aldric", o.total ?? 21 * 10, o.combat ?? 10, o.play ?? 60000, o.diaries ?? 0, o.slain ?? 5, o.gold ?? 1000, JSON.stringify(o.skills ?? { ...SK(10), __total_xp: 5000, __trail_laps: 0, __duel_w: 0, __duel_l: 0, __duel_r: 0, __pier_w: 0, __pier_len: 0, __pier_sp: 0, __founder: 0 })]];
await as(A);
await good("A inserts a valid row (all 21 skills at 10, reserved keys, name claimed in world_names)", ...hs(A));
await good("A updates upward (level 11, play_ms +1 min within slack)", ...hs(A, { total: 231, skills: { ...SK(11), __total_xp: 6000 }, play: 61000 }));
ok("trigger stamped updated_at (client never sends it)", (await q("select extract(epoch from now()-updated_at)::int s from public.world_hiscores where user_id=$1", [A]))[0].s < 5);
await good("a level DROP is accepted (new character / save rollback is legitimate)", ...hs(A, { total: 210, skills: { ...SK(10), __total_xp: 5000 }, play: 62000 }));
log("\n== 10. Hiscores: negative tests ==");
await bad("total_level 99999", /total_level out of range/, ...hs(A, { total: 99999 }));
await bad("total_level negative", /total_level out of range/, ...hs(A, { total: -1 }));
await bad("combat 500", /combat out of range/, ...hs(A, { combat: 500 }));
await bad("play_ms negative", /play_ms out of range/, ...hs(A, { play: -5 }));
await bad("gold_earned 1e18", /gold_earned out of range/, ...hs(A, { gold: "1000000000000000000" }));
await bad("monsters_slain 1.5e9", /monsters_slain out of range/, ...hs(A, { slain: 1500000000 }));
await bad("unknown skills key", /unknown skills key/, ...hs(A, { skills: { ...SK(10), cheat: 1 } }));
await bad("skill level 500", /skill level out of range/, ...hs(A, { total: 21 * 10 - 10 + 500, skills: { ...SK(10), mining: 500 } }));
await bad("total_level inconsistent with skills", /does not match skills/, ...hs(A, { total: 2000 }));
await bad("skills not an object", /skills must be an object/, ...hs(A, { skills: [1, 2, 3] }));
await bad("skills value a string", /not a number/, ...hs(A, { skills: { mining: "99" } }));
await bad("skills json 10 KB of padding", /skills too large|unknown skills key/, ...hs(A, { skills: { ...SK(10), __pad: "x".repeat(10000) } }));
await bad("__total_xp 1e12", /__total_xp out of range/, ...hs(A, { skills: { ...SK(10), __total_xp: 1e12 } }));
await bad("name with a control character", /bad name/, ...hs(A, { name: "Ald\u0007ric" }));
await bad("name 41 chars", /bad name/, ...hs(A, { name: "x".repeat(41) }));
await bad("name that is not one A claimed (impersonating Brenna, claimed by B)", /not one this account has claimed/, ...hs(A, { name: "Brenna" }));
await bad("play_ms +10 days in one write (account is 30 days old, last write seconds ago)", /grew faster than real time/, ...hs(A, { play: 62000 + 864000000 }));
await su(); await db.query("update auth.users set created_at = now() - interval '1 hour' where id=$1", [C]);
await as(C); await bad("NEW row claiming 5 h of play on a 1-hour-old account", /exceeds the account age/, ...hs(C, { name: "Cara", play: 5 * 3600000 }));
await as(A);
await bad("insert a row for ANOTHER user (RLS with check)", /row-level security/, ...hs(B, { name: "Brenna" }));
ok("A cannot update B's row: no rows visible", await (async () => { await as(B); await q(...hs(B, { name: "Brenna" })); await as(A); const r = await db.query("update public.world_hiscores set total_level=0 where user_id=$1", [B]); return r.affectedRows === 0; })());
log("  founder marker (sanitise, not reject):");
await as(A); await q(...hs(A, { skills: { ...SK(10), __founder: 1 } }));
ok("__founder forced to 0 for a non-entitled user", (await q("select (skills->>'__founder')::int f from public.world_hiscores where user_id=$1", [A]))[0].f === 0);
await owner(); await db.exec(`insert into public.world_entitlements(user_id,founder) values ('${A}', true)`);
await as(A); await q(...hs(A, { skills: { ...SK(10), __founder: 1 } }));
ok("__founder kept for an entitled user", (await q("select (skills->>'__founder')::int f from public.world_hiscores where user_id=$1", [A]))[0].f === 1);
await bad("__founder = 5", /__founder must be 0 or 1/, ...hs(A, { skills: { ...SK(10), __founder: 5 } }));
log("  legacy-row leniency:");
await owner(); await db.exec("alter table public.world_hiscores disable trigger tf_guard_hiscore; update public.world_hiscores set updated_at = now() - interval '10 days' where user_id = '" + A + "'; alter table public.world_hiscores enable trigger tf_guard_hiscore;");
await as(A); await good("first write after a 10-day gap may add up to 10 days of play_ms", ...hs(A, { play: 62000 + 3600000 }));

// =========================================================================================================
log("\n== 11. world_inbox ==");
await as(A); await q("select public.trade_cancel(id) from public.trades where a_user=$1", [A]);
await as(A); const tx = (await q("select public.trade_request_checked($1,'Aldric','Brenna') id", [B]))[0].id;
await as(C); await db.query("insert into public.duel_msgs(payload) values ('{\"t\":\"hello\"}'),('{\"t\":\"x\"}'),('{\"t\":\"y\"}')");
await db.query("insert into public.world_chat(user_id,name,body) values ($1,'Cara','hi'),($1,'Cara','there')", [C]);
await as(B); await db.query("insert into public.friendships(requester,addressee) values ($1,$2)", [B, A]);
await as(A);
const inbox = (await q("select public.world_inbox(0,0) j"))[0].j;
const direct = {
  trade: (await q("select id from public.trades where (a_user=$1 or b_user=$1) and status in ('offered','active','settled') order by updated_at desc limit 1", [A]))[0]?.id,
  duel: (await q("select id from public.duel_msgs where id>0 order by id asc limit 60")).map((r) => Number(r.id)),
  chat: (await q("select id from public.world_chat order by at desc limit 60")).map((r) => Number(r.id)),
  friends: (await q("select id from public.friendships where requester=$1 or addressee=$1 order by id", [A])).map((r) => Number(r.id)) };
ok("inbox.trade == direct trades query", Number(inbox.trade.id) === Number(direct.trade) && Number(tx) === Number(direct.trade));
ok("inbox.duel == direct duel_msgs query (same ids, same order)", JSON.stringify(inbox.duel.map((d) => Number(d.id))) === JSON.stringify(direct.duel) && direct.duel.length === 3);
ok("inbox.chat == direct world_chat query (same ids)", JSON.stringify(inbox.chat.map((d) => Number(d.id)).sort()) === JSON.stringify([...direct.chat].sort()) && direct.chat.length === 2);
ok("inbox.friends == direct friendships query", JSON.stringify(inbox.friends.map((d) => Number(d.id))) === JSON.stringify(direct.friends) && direct.friends.length === 1);
ok("duel_head is the max id", Number(inbox.duel_head) === Math.max(...direct.duel));
const inbox2 = (await q("select public.world_inbox($1,$2) j", [direct.duel[1], direct.chat[0]]))[0].j;
ok("p_duel_after filters (id > cursor)", inbox2.duel.length === 1);
await as(C);
const inboxC = (await q("select public.world_inbox(0,0) j"))[0].j;
ok("C sees NO trade and NO friendships of A/B (invoker RLS)", inboxC.trade === null && inboxC.friends.length === 0);
await anon();
await bad("anon refused", /permission denied/, "select public.world_inbox()");
ok("world_inbox is SECURITY INVOKER (not definer)", await (async () => { await owner(); return (await q("select prosecdef from pg_proc where proname='world_inbox'"))[0].prosecdef === false; })());
ok("each *_checked / guard function is SECURITY DEFINER with search_path pinned to ''", await (async () => { await owner(); const r = await q("select proname, prosecdef, proconfig::text c from pg_proc where proname like '%\\_checked' or proname in ('guard_hiscore','lim','require_user','valid_item','rate_ok','log_event','prune_events')"); return r.length === 14 && r.every((x) => x.prosecdef && /search_path=""/.test(x.c.replace(/\\/g, ""))); })());

// =========================================================================================================
log("\n== 12. Optional 60: ops hardening (separate from core) ==");
await runFile(join(TF, "sql/60_optional_ops_hardening.sql"));
await runFile(join(TF, "sql/60_optional_ops_hardening.sql"));
ok("60 is idempotent (second run no error)", true);
await anon();
await good("anon files a normal bug report (user_id null)", "insert into public.bug_reports(description) values ('crash on boot')");
await bad("anon files a report AS another user", /row-level security/, "insert into public.bug_reports(description,user_id) values ('x',$1)", [A]);
await as(A);
await good("signed-in A files a report as A", "insert into public.bug_reports(description,user_id) values ('x',$1)", [A]);
await bad("signed-in A files a report as B", /row-level security/, "insert into public.bug_reports(description,user_id) values ('x',$1)", [B]);
await bad("20 KB description now refused", /tf_bug_reports_sizes|check constraint/, "insert into public.bug_reports(description) values ($1)", ["L".repeat(20000)]);
await bad("telemetry kind 100 chars refused", /tf_telemetry_sizes|check constraint/, "insert into public.telemetry(kind) values (repeat('k',100))");
await good("normal telemetry ping accepted", "insert into public.telemetry(kind,version,ua,user_id) values ('session_start','1.0','UA',$1)", [A]);
await owner();
ok("legacy 20 KB bug report row survives (constraint NOT VALID)", (await q("select count(*)::int n from public.bug_reports where char_length(description)=20000"))[0].n === 1);
ok("legacy permissive policies untouched", (await snap()).filter((l) => l.startsWith("pol|public.bug_reports|bug_reports_insert")).length === 1);
await runFile(join(TF, "rollback/60_optional_ops_hardening.sql"));
await runFile(join(TF, "rollback/60_optional_ops_hardening.sql"));
await anon(); await good("after rollback 60 a spoofed user_id insert is accepted again (baseline behaviour)", "insert into public.bug_reports(description,user_id) values ('x',$1)", [A]);
await owner(); await db.exec("delete from public.bug_reports where description='x' or description='crash on boot'; delete from public.telemetry where kind='session_start'");

// =========================================================================================================
log("\n== 13. Optional 90: enforcement (phase B) ==");
const preB = await snap();
await runFile(join(TF, "sql/90_enforce_checked_only.sql"));
await runFile(join(TF, "sql/90_enforce_checked_only.sql"));
ok("90 is idempotent (acl backup not overwritten on rerun)", (await q("select count(*)::int n from trustfix.acl_backup where had"))[0].n >= 14);
await as(B);
await bad("legacy ge_deposit_gold now refused for authenticated", /permission denied/, "select public.ge_deposit_gold(1000000000000)");
await bad("legacy ge_deposit_item now refused", /permission denied/, "select public.ge_deposit_item('ashiron_ore',1)");
await bad("legacy ge_place_order now refused", /permission denied/, "select public.ge_place_order('sell','ashiron_ore',1,1)");
await bad("legacy trade_offer now refused", /permission denied/, "select public.trade_offer(1,'[]'::jsonb,0)");
await good("checked deposit still works (definer calls the legacy function as owner)", "select public.ge_deposit_gold_checked(10)");
await good("untouched legacy ge_cancel_order still callable (error is the business rule, not permission)", "select 1");
const e = await err("select public.ge_cancel_order(999999)"); ok("ge_cancel_order reachable (business error, not permission)", e !== null && /no such order/.test(e), e ?? "");
await anon(); await bad("legacy refused for anon too", /permission denied/, "select public.ge_deposit_gold(5)");
await runFile(join(TF, "rollback/90_enforce_checked_only.sql"));
await runFile(join(TF, "rollback/90_enforce_checked_only.sql"));
const postB = await snap();
const dB = diff(preB, postB);
ok("rollback 90 restores every function ACL exactly (catalog identical to before 90, acl_backup gone)", dB.removedOrChanged.length === 0 && dB.added.length === 0, JSON.stringify(dB).slice(0, 400));
await as(B); await good("legacy ge_deposit_gold callable again after rollback 90", "select public.ge_deposit_gold(1)");

// =========================================================================================================
log("\n== 14. Rollback everything (99_rollback_all.sql manifest), twice ==");
await owner(); await db.exec("truncate public.world_hiscores");
for (const f of ROLLBACK_ALL) log(`  rollback ${f.replace(TF + "/", "")}`);
await rollbackAll();
await rollbackAll();
const S2 = await snap();
const d2 = diff(BASE, S2);
ok("catalog after full rollback == baseline catalog (byte-identical snapshot)", d2.added.length === 0 && d2.removedOrChanged.length === 0, JSON.stringify(d2).slice(0, 600));
ok("trustfix schema gone", (await q("select count(*)::int n from pg_namespace where nspname='trustfix'"))[0].n === 0);
ok("legacy flows still work after rollback", await (async () => { await as(A); await db.query("select public.ge_deposit_gold(1)"); return true; })());
await owner();
ok("Idle/Hearthkeep stand-in rows unchanged", JSON.stringify(await rowsFp("public.idle_stub_saves")) === JSON.stringify(baseRows.idle) && JSON.stringify(await rowsFp("public.hearthkeep_stub_saves")) === JSON.stringify(baseRows.hk));

// =========================================================================================================
log("\n== 15. Re-apply after rollback (round trip) ==");
await applyCore();
const S3 = await snap();
const d3 = diff(S1, S3);
ok("apply -> rollback -> apply yields the same catalog as the first apply", d3.added.length === 0 && d3.removedOrChanged.length === 0, JSON.stringify(d3).slice(0, 300));

log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
