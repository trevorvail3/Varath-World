/**
 * tools/net-guard-selftest.ts - proves tools/net-guard.ts fails closed.
 *   npx tsx tools/net-guard-selftest.ts
 * Runs a local page that tries: loopback (allowed), an unrelated external host (must be a violation),
 * the production backend (must be mocked in-browser; with the mock off it must be a violation), and a
 * route-bypass attempt (route.continue to an external host: layer 1 alone must stop it).
 */
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { chromium } from "playwright";
import { backendHost, guardReport, launchGuarded, resetGuardReport } from "./net-guard.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const CHROME = process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium";
let pass = 0, fail = 0;
const ok = (n: string, c: boolean, x = ""): void => { if (c) { pass++; console.log(`  PASS  ${n}`); } else { fail++; console.log(`  FAIL  ${n} ${x}`); } };

const srv = createServer((_q, r) => { r.setHeader("content-type", "text/html"); r.end("<!doctype html><title>t</title>"); });
await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${(srv.address() as { port: number }).port}/`;
const host = backendHost();
ok("backend host is derived from src/client/supabase.ts", typeof host === "string" && host.endsWith(".supabase.co"));
const tryFetch = (p: import("playwright").Page, url: string, method = "GET"): Promise<string> =>
  p.evaluate(async ([u, m]) => { try { const r = await fetch(u as string, { method: m as string, body: m === "POST" ? "{}" : null }); return "status:" + r.status; } catch (e) { return "error:" + String(e).slice(0, 40); } }, [url, method]);

{ // 1. mocked backend
  resetGuardReport();
  const b = await launchGuarded(chromium, { executablePath: CHROME });
  const p = await (await b.newContext()).newPage(); await p.goto(base);
  ok("loopback fetch works", (await tryFetch(p, base)).startsWith("status:200"));
  const r1 = await tryFetch(p, `https://${host}/rest/v1/telemetry`, "POST");
  ok("backend POST is answered by the in-browser mock", r1 === "status:204", r1);
  const r2 = await tryFetch(p, "https://example.com/probe");
  ok("unrelated external host is refused", r2.startsWith("error:"), r2);
  const g = guardReport();
  ok("backend call recorded as mocked, not violation", g.mocked.length === 1 && g.mocked[0]?.path === "/rest/v1/telemetry", JSON.stringify(g.mocked));
  ok("external host recorded as violation", g.violations.length === 1 && g.violations[0]?.host === "example.com");
  await b.close();
}
{ // 2. mock off => backend is a violation too
  resetGuardReport();
  const b = await launchGuarded(chromium, { executablePath: CHROME }, { mockBackend: false });
  const p = await (await b.newContext()).newPage(); await p.goto(base);
  const r = await tryFetch(p, `https://${host}/rest/v1/telemetry`, "POST");
  ok("mock off: backend request fails", r.startsWith("error:"), r);
  ok("mock off: backend request counted as violation", guardReport().violations.length === 1);
  await b.close();
}
{ // 3. route bypass: a caller route that continues to the network must still not leave the machine
  resetGuardReport();
  const b = await launchGuarded(chromium, { executablePath: CHROME, args: ["--proxy-server=http://127.0.0.1:9", "--host-resolver-rules=MAP * 127.0.0.1"] });
  const ctx = await b.newContext(); const p = await ctx.newPage();
  await ctx.route("https://example.com/**", (route) => route.continue());
  await p.goto(base);
  const r = await tryFetch(p, "https://example.com/bypass");
  ok("caller route.continue() + caller args cannot loosen the guard (layer 1)", r.startsWith("error:"), r);
  ok("bypass attempt is recorded", guardReport().violations.length >= 1);
  await b.close();
}
{ // 4. WebSocket attempts are recorded as violations (not just blocked)
  resetGuardReport();
  const b = await launchGuarded(chromium, { executablePath: CHROME });
  const p = await (await b.newContext()).newPage(); await p.goto(base);
  const r = await p.evaluate(() => new Promise<string>((res) => { try { const w = new WebSocket("wss://example.com/x"); w.onopen = () => res("open"); w.onerror = () => res("error"); w.onclose = () => res("closed"); setTimeout(() => res("timeout"), 3000); } catch (e) { res("throw"); } }));
  ok("external WebSocket does not open", r !== "open", r);
  ok("external WebSocket attempt is recorded as a violation", guardReport().violations.some((v) => v.method === "WS" && v.host === "example.com"), JSON.stringify(guardReport().violations));
  await b.close();
}
{ // 5. a violation is not masked when the harness itself exits non-zero
  const { spawnSync } = await import("node:child_process");
  const code = `import { chromium } from "playwright"; import { launchGuarded } from "./tools/net-guard.ts";
    const b = await launchGuarded(chromium, { executablePath: ${JSON.stringify(CHROME)} }); const p = await (await b.newContext()).newPage();
    await p.evaluate(() => fetch("https://example.com/x").catch(() => 0)); await b.close(); process.exit(1);`;
  const r = spawnSync("npx", ["tsx", "--input-type=module", "-e", code], { cwd: join(HERE, ".."), encoding: "utf8" });
  ok("violation + harness exit 1 still exits 3", r.status === 3, `status=${r.status} ${(r.stdout + r.stderr).slice(-200)}`);
}
srv.close();
resetGuardReport(); // the violations above were deliberate; do not trip the exit hook
console.log(`\nnet-guard self-test: ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
