/**
 * tools/net-guard.ts
 * ------------------
 * Fail-closed network isolation for every headless-browser harness in tools/.
 *
 * WHY. The full game client posts a telemetry row to its production backend on every boot
 * (src/main.ts `ping("session_start")` -> src/client/ops.ts), including in `?test=1` mode, and
 * starts signed-in pollers when a session exists. A harness that loads the real client on a
 * machine with open network access would therefore write to production. Relying on a sandbox
 * proxy to refuse those calls is not an acceptable control; the harness itself must make
 * production unreachable.
 *
 * HOW (three independent layers).
 *  1. Browser level: Chromium is launched with `--no-proxy-server` and
 *     `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost` (ours always come last, so a
 *     caller cannot loosen them). Every non-loopback name fails to resolve; nothing can leave the
 *     machine even if a route handler is bypassed.
 *  2. Context level: every context created through the wrapped browser gets a route that
 *     FULFILS requests to the configured backend host with an empty local reply (an explicit
 *     mock; they never reach the network) and ABORTS every other non-loopback http(s)/ws(s)
 *     request.
 *  3. Accounting: every non-loopback request is recorded. Requests to any host other than the
 *     mocked backend are VIOLATIONS: the process exit code becomes 3 and a summary is printed.
 *     Backend calls are counted and listed (method + path only, no bodies, no headers).
 *
 * The backend host is derived at run time from src/client/supabase.ts (it is not repeated here).
 * NOT COVERED (this is a harness guard, not an OS-level network guarantee): WebRTC, WebTransport /
 * QUIC and raw sockets to IP literals; service-worker fetches (none exist in src today); persistent
 * or connected browser contexts (`launchPersistentContext`, `connectOverCDP`); anything a
 * non-Chromium engine or a non-playwright tool does; any tool that does not launch through
 * `launchGuarded` (nothing enforces this for future code); non-browser Node code that calls the
 * network directly. Accounting exists only in a process that called `launchGuarded`.
 * Layer 1 (no proxy, resolver maps every name except loopback to NOTFOUND) is what stops named
 * hosts even if layer 2 is bypassed; IP-literal traffic relies on layer 2 only.
 * Opt out of the mock (everything non-loopback is then a violation) with `mockBackend: false`.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Browser, BrowserContext, BrowserType, LaunchOptions } from "playwright";

export interface NetRecord { method: string; host: string; path: string; verdict: "mocked" | "aborted" | "loopback-ok" }
export interface GuardReport { mocked: NetRecord[]; violations: NetRecord[]; launches: number }

const HERE = dirname(fileURLToPath(import.meta.url));
const report: GuardReport = { mocked: [], violations: [], launches: 0 };
let exitHooked = false;

/** Host of the production backend, read from the client source. */
export function backendHost(): string | null {
  try {
    const src = readFileSync(join(HERE, "..", "src", "client", "supabase.ts"), "utf8");
    const m = /const SUPABASE_URL\s*=\s*"https?:\/\/([^/"]+)/.exec(src);
    return m?.[1] ?? null;
  } catch { return null; }
}

/** Known third-party hosts the production page loads (web fonts; see docs/v2/FONT_LICENCES.md). Mocked locally, never contacted. */
const STATIC_MOCK = new Set(["fonts.googleapis.com", "fonts.gstatic.com"]);
const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]", "::1"]);
export const GUARD_ARGS = ["--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"];

export function guardReport(): GuardReport { return report; }
export function resetGuardReport(): void { report.mocked.length = 0; report.violations.length = 0; report.launches = 0; }

export function summary(): string {
  const byPath = new Map<string, number>();
  for (const r of report.mocked) byPath.set(`${r.method} ${r.path.split("?")[0]}`, (byPath.get(`${r.method} ${r.path.split("?")[0]}`) ?? 0) + 1);
  const lines = [`[net-guard] launches=${report.launches} violations=${report.violations.length} mockedBackendCalls=${report.mocked.length} (kept in-browser; nothing left the machine)`];
  for (const [k, n] of [...byPath].slice(0, 12)) lines.push(`[net-guard]   mocked ${n}x ${k}`);
  for (const v of report.violations.slice(0, 12)) lines.push(`[net-guard]   VIOLATION ${v.method} ${v.host}${v.path.split("?")[0]} (${v.verdict})`);
  return lines.join("\n");
}

function hookExit(): void {
  if (exitHooked) return;
  exitHooked = true;
  process.on("exit", (code) => {
    if (report.launches === 0) return;
    console.log(summary());
    if (report.violations.length > 0) {
      // A violation always fails the run, even when the harness itself already
      // failed for another reason (that reason is printed, not hidden).
      if (code !== 0) console.log(`[net-guard] harness exit code was ${code}; ${report.violations.length} violation(s) force exit 3`);
      process.exitCode = 3;
    }
  });
}

async function guardContext(ctx: BrowserContext, mockBackend: boolean): Promise<void> {
  const host = backendHost();
  ctx.on("request", (req) => {
    let u: URL;
    try { u = new URL(req.url()); } catch { return; }
    if (!/^(https?|wss?):$/.test(u.protocol)) return;
    if (LOOPBACK.has(u.hostname)) return;
    const rec = { method: req.method(), host: u.hostname, path: u.pathname + u.search };
    if (STATIC_MOCK.has(u.hostname) || (mockBackend && host !== null && u.hostname === host)) report.mocked.push({ ...rec, verdict: "mocked" });
    else report.violations.push({ ...rec, verdict: "aborted" });
  });
  // WebSockets: record every attempt (host != loopback) as a violation, then refuse it.
  await ctx.routeWebSocket(/.*/, (ws) => {
    let u: URL | null = null;
    try { u = new URL(ws.url()); } catch { /* ignore */ }
    if (u && LOOPBACK.has(u.hostname)) { ws.connectToServer(); return; }
    report.violations.push({ method: "WS", host: u?.hostname ?? "?", path: u ? u.pathname : "", verdict: "aborted" });
    void ws.close({ code: 1008, reason: "net-guard" });
  });
  await ctx.route(/^(https?|wss?):\/\//, async (route) => {
    const u = new URL(route.request().url());
    if (LOOPBACK.has(u.hostname)) return route.fallback();
    if (mockBackend && host !== null && u.hostname === host) {
      const m = route.request().method();
      if (m === "GET" || m === "HEAD") return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
      return route.fulfill({ status: 204, body: "" });
    }
    if (STATIC_MOCK.has(u.hostname)) return route.fulfill({ status: 200, contentType: u.hostname === "fonts.googleapis.com" ? "text/css" : "font/woff2", body: "" });
    return route.abort("blockedbyclient");
  });
}

export interface GuardOptions { mockBackend?: boolean }

/** Drop-in for `chromium.launch(opts)`. */
export async function launchGuarded(type: BrowserType, opts: LaunchOptions = {}, g: GuardOptions = {}): Promise<Browser> {
  hookExit();
  const mock = g.mockBackend !== false;
  const args = [...(opts.args ?? []).filter((a) => !/^--(proxy-server|no-proxy-server|host-resolver-rules)/.test(a)), ...GUARD_ARGS];
  const { proxy: _proxy, ...rest } = opts;
  const browser = await type.launch({ ...rest, args });
  report.launches++;
  const newContext = browser.newContext.bind(browser);
  browser.newContext = (async (o?: Parameters<Browser["newContext"]>[0]) => { const c = await newContext(o); await guardContext(c, mock); return c; }) as Browser["newContext"];
  const newPage = browser.newPage.bind(browser);
  browser.newPage = (async (o?: Parameters<Browser["newPage"]>[0]) => { const p = await newPage(o); await guardContext(p.context(), mock); return p; }) as Browser["newPage"];
  return browser;
}
