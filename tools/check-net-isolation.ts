/**
 * tools/check-net-isolation.ts - static check (registry C0.2/C0.3, D-060).
 * Fails (exit 1) if any tool launches a browser or opens a network channel without the guarded launcher in tools/net-guard.ts.
 *   npm run check:net-isolation
 * Rules (scans tools/ and sims/ and scripts/ if present):
 *   - a direct `<engine>.launch(` / `launchPersistentContext` / `connectOverCDP` / `.connect(` call outside tools/net-guard*.ts
 *   - a `fetch(`/`new WebSocket(`/`http(s).request|get(` whose first argument is a literal http(s)/ws(s) URL that is not loopback
 *   - a tool that calls `launchGuarded` is fine; a tool that references playwright but never launches is fine.
 * `--self-test` proves the check fails on an unguarded launch (negative control).
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const EXEMPT = /(^|\/)net-guard(-selftest)?\.ts$|(^|\/)check-net-isolation\.ts$/;
const RULES: Array<[string, RegExp]> = [
  ["direct browser launch", /\b(chromium|firefox|webkit)\.launch\s*\(/],
  ["persistent/connected browser", /\b(launchPersistentContext|connectOverCDP)\b|\b(chromium|firefox|webkit)\.connect\s*\(/],
  ["literal external URL", /\b(fetch|WebSocket|request|get)\s*\(\s*["'`](https?|wss?):\/\/(?!127\.0\.0\.1|localhost|\[::1\])/],
];

export function scanText(name: string, text: string): string[] {
  if (EXEMPT.test(name)) return [];
  const out: string[] = [];
  text.split("\n").forEach((line, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
    for (const [what, re] of RULES) if (re.test(line)) out.push(`${name}:${i + 1}: ${what}`);
  });
  return out;
}

function files(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? (e.name === "node_modules" || e.name === "fixtures" ? [] : files(join(dir, e.name))) : /\.(ts|mjs|js)$/.test(e.name) ? [join(dir, e.name)] : []);
}

if (process.argv.includes("--self-test")) {
  const bad = scanText("tools/x.ts", `const b = await chromium.launch({});`);
  const bad2 = scanText("tools/y.ts", `await fetch("https://example.com/x");`);
  const good = scanText("tools/z.ts", `const b = await launchGuarded(chromium, {}); await fetch("http://127.0.0.1:1/");`);
  const ok = bad.length === 1 && bad2.length === 1 && good.length === 0;
  console.log(ok ? "check-net-isolation self-test: PASS (unguarded launch and external URL are caught)" : `self-test FAIL ${JSON.stringify({ bad, bad2, good })}`);
  process.exit(ok ? 0 : 1);
}
const findings = ["tools", "sims", "scripts"].flatMap((d) => files(join(ROOT, d))).flatMap((f) => scanText(f.slice(ROOT.length + 1), readFileSync(f, "utf8")));
if (findings.length) { console.log(findings.join("\n")); console.log(`check-net-isolation: FAIL (${findings.length} unguarded)`); process.exit(1); }
console.log("check-net-isolation: OK (0 unguarded browser launches or external URLs)");
