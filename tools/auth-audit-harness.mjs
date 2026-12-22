#!/usr/bin/env node
/**
 * tools/auth-audit-harness.mjs
 * ----------------------------
 * READ-ONLY, OFFLINE analysis of Varath World's sign-in and save-selection code
 * (docs/v2/AUTH_ARCHITECTURE.md, section 4). It changes nothing in the repo and talks to no
 * real service: every Supabase request is answered from the fixtures below by Playwright's
 * request interception, and the game is served from a local static server under /world/ (the
 * shape the studio proxy gives it). All identifiers and tokens are fake placeholders.
 *
 *   npx vite build --outDir /tmp/aa-dist --emptyOutDir
 *   AUTH_AUDIT_DIST=/tmp/aa-dist npx tsx tools/auth-audit-harness.mjs   (tsx: it imports the guarded launcher)
 *
 * Each scenario prints PASS or FAIL against the EXPECTATION written next to it; most
 * expectations encode the DEFECTIVE behaviour the audit claims, so PASS means "the claim
 * reproduced". The few controls are labelled. It proves behaviour of this bundle in headless
 * Chromium with mocked answers only: it says nothing about production configuration, real
 * GoTrue behaviour, or any physical iPhone.
 */
import { launchGuarded } from "./net-guard.ts";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "playwright";

const CHROME = process.env.PW_CHROME ?? "/opt/pw-browsers/chromium";
const DIST = process.env.AUTH_AUDIT_DIST;
if (!DIST) { console.error("set AUTH_AUDIT_DIST to a vite build output directory"); process.exit(2); }
const PORT = 4331;
const KEY = "varath.sb.session";
const REF = "fakeprojectref0000"; // overwritten below from the bundle
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };

// The game stamps sessions with the ref compiled into the bundle; read it from the bundle
// rather than writing it down here, so no production identifier is stored in this file.
async function bundleRef() {
  const { readdir } = await import("node:fs/promises");
  const files = (await readdir(join(DIST, "assets"))).filter((f) => f.endsWith(".js"));
  for (const f of files) {
    const t = await readFile(join(DIST, "assets", f), "utf8");
    const m = t.match(/https:\/\/([a-z0-9]{20})\.supabase\.co/);
    if (m) return m[1];
  }
  return REF;
}
const PROJECT_REF = await bundleRef();

const now = () => Math.floor(Date.now() / 1000);
const user = { id: "11111111-2222-4333-8444-555555555555", email: "player@example.invalid" };
const sess = (exp, rt = "rt") => ({ access_token: "fake-at", refresh_token: rt, expires_at: exp, user, ref: PROJECT_REF });
const save = (name, playMs) => ({ appearance: { name }, mode: "standard", questsDone: [], playMs });
const slot = (id) => `varath-world-save-v1::${id}`;

const server = http.createServer(async (req, res) => {
  let p = new URL(req.url ?? "/", "http://x").pathname;
  if (!p.startsWith("/world/")) { res.writeHead(404); res.end(); return; }
  p = p.slice("/world".length);
  if (p.endsWith("/")) p += "index.html";
  try {
    const body = await readFile(join(DIST, p));
    res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(PORT, r));
const browser = await launchGuarded(chromium, { executablePath: CHROME });

/** Open the game with a seeded localStorage and mocked Supabase; returns helpers. */
async function open({ session, local = {}, refresh, saves, hash = "", clock = false }) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const calls = { refresh: 0, saves: 0, other: [] };
  await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  await page.route(/ivstudios\.vercel\.app/, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>studio stub</title>" }));
  await page.route(/supabase\.co/, async (r) => {
    const url = r.request().url();
    const send = (x) => (x === "abort" ? r.abort() : r.fulfill({ status: x[0], contentType: "application/json", body: JSON.stringify(x[1]) }));
    if (url.includes("/auth/v1/token")) { calls.refresh++; return send(refresh ?? [400, { error: "invalid_grant" }]); }
    if (url.includes("world_saves")) { calls.saves++; return send(saves ?? [200, []]); }
    calls.other.push(new URL(url).pathname);
    return send([200, []]);
  });
  await page.addInitScript(([k, s, extra]) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.clear();
    if (s) localStorage.setItem(k, JSON.stringify(s));
    for (const [ek, ev] of Object.entries(extra)) localStorage.setItem(ek, ev);
  }, [KEY, session, local]);
  if (clock) await page.clock.install();
  await page.goto(`http://localhost:${PORT}/world/${hash}`);
  const text = async () => (await page.evaluate(() => document.getElementById("app")?.innerText ?? "")).replace(/\s+/g, " ");
  const waitFor = async (re, ms = 6000) => {
    try { await page.waitForFunction((s) => new RegExp(s).test(document.getElementById("app")?.innerText ?? ""), re.source, { timeout: ms }); } catch { /* reported by caller */ }
    return text();
  };
  const ls = (k) => page.evaluate((x) => localStorage.getItem(x), k);
  return { ctx, page, calls, text, waitFor, ls };
}

let failed = 0;
const results = [];
function report(id, claim, ok, detail) {
  if (!ok) failed++;
  results.push({ id, ok });
  console.log(`${ok ? "  PASS" : "  FAIL"} ${id}  ${claim}${detail ? `\n         ${detail}` : ""}`);
}

// ---- A. token refresh: which failures end the shared session? -------------------------------
for (const [id, label, refresh, wantGone] of [
  ["A1", "refresh request never completes (network drop)", "abort", true],
  ["A2", "refresh answered 500 (server fault)", [500, { msg: "boom" }], true],
  ["A3", "refresh answered 429 (rate limited)", [429, { msg: "rate" }], true],
  ["A4", "CONTROL: refresh answered 400 invalid_grant (genuinely spent token)", [400, { error: "invalid_grant" }], true],
]) {
  const t = await open({ session: sess(now() - 100), refresh, saves: [200, []] }); // saves answer OK, so only the refresh failure can end the session
  const screen = await t.waitFor(/sign-in had expired|Couldn't reach/);
  const kept = (await t.ls(KEY)) !== null;
  const said = /sign-in had expired/.test(screen);
  report(id, `expired token + ${label}: shared session ${wantGone ? "deleted" : "kept"} and player told "sign-in had expired"`,
    kept === !wantGone && said, `session ${kept ? "kept" : "deleted"}; screen says expired: ${said}`);
  await t.ctx.close();
}

// ---- B. idle sign-out clears the SHARED session ---------------------------------------------
{
  const t = await open({ session: sess(now() + 3600), saves: [200, [{ data: save("Idler", 3_600_000) }]], clock: true });
  await t.waitFor(/Enter the world/);
  await t.page.click("#char-enter");
  await t.page.waitForTimeout(1500);
  const before = (await t.ls(KEY)) !== null;
  await t.page.clock.fastForward(6 * 60 * 1000); // six minutes with no input
  await t.page.waitForTimeout(1500);
  const after = (await t.ls(KEY)) !== null;
  report("B1", "5 minutes without input signs the player out (shared session removed)", before && !after, `session before ${before}, after ${after}`);
  await t.ctx.close();
}

// ---- C. local save versus cloud save --------------------------------------------------------
{ // cloud answers with an OLDER save; the account's local slot is NEWER (e.g. played while the cloud was unreachable)
  const t = await open({
    session: sess(now() + 3600),
    saves: [200, [{ data: save("Cloudy", 1_000) }]],
    local: { [slot(user.id)]: JSON.stringify(save("Localy", 90_000_000)), "varath-world-accounts": JSON.stringify([user.id]) },
  });
  await t.waitFor(/Enter the world/);
  const blob = JSON.parse((await t.ls(slot(user.id))) ?? "{}");
  report("C1", "cloud row silently overwrites a NEWER local slot (no timestamp or play-time comparison, no prompt)",
    blob?.appearance?.name === "Cloudy", `local slot now holds: ${blob?.appearance?.name}`);
  await t.ctx.close();
}
{ // cloud reached and EMPTY; the account's own local slot holds progress
  const t = await open({
    session: sess(now() + 3600),
    saves: [200, []],
    local: { [slot(user.id)]: JSON.stringify(save("Localy", 90_000_000)), "varath-world-accounts": JSON.stringify([user.id]) },
  });
  const screen = await t.waitFor(/Who will you become|Enter the world/);
  report("C2", "empty cloud + progress in the account's own local slot: creator is shown, local progress is neither offered nor mentioned",
    /Who will you become/.test(screen), `screen: ${screen.slice(0, 80)}`);
  await t.ctx.close();
}
{ // a pre-accounts local character (legacy single-slot key) and an empty cloud
  const t = await open({
    session: sess(now() + 3600),
    saves: [200, []],
    local: { "varath-world-save-v1": JSON.stringify(save("Oldtimer", 50_000_000)) },
  });
  const screen = await t.waitFor(/Who will you become|Enter the world/);
  report("C3", "a legacy (pre-accounts) local character is auto-adopted into the signed-in account with no choice or preview",
    /Oldtimer[\s\S]*Enter the world/.test(screen), `screen: ${screen.slice(0, 80)}`);
  await t.ctx.close();
}
{ // CONTROL: the offline slot must not be adopted
  const t = await open({
    session: sess(now() + 3600),
    saves: [200, []],
    local: { [slot("__offline__")]: JSON.stringify(save("Wren", 5_000)), "varath-world-accounts": JSON.stringify(["__offline__"]) },
  });
  const screen = await t.waitFor(/Who will you become|Enter the world/);
  report("C4", "CONTROL: the offline slot is not adopted into an account", /Who will you become/.test(screen), `screen: ${screen.slice(0, 60)}`);
  await t.ctx.close();
}

// ---- D. gate, redirect target, stale session, link landings ---------------------------------
{
  const t = await open({ session: null });
  await t.waitFor(/Sign in to play/);
  const href = await t.page.evaluate(() => document.getElementById("gate-signin")?.getAttribute("href") ?? "");
  report("D1", "the sign-in link is an absolute address on the studio origin, whatever origin the game is served from",
    /^https:\/\/[a-z.]+\/account\?next=%2Fworld%2F$/.test(href) && !href.includes("localhost"), `href origin is not the page origin: ${new URL(href).origin !== `http://localhost:${PORT}`}`);
  await t.ctx.close();
}
{
  const t = await open({ session: { ...sess(now() + 3600), ref: "someotherref" } });
  const screen = await t.waitFor(/Sign in to play/);
  const gone = (await t.ls(KEY)) === null;
  report("D2", "a session issued by a different project is discarded with no explanation on the game's own screen",
    gone && !/earlier|project|signed out/i.test(screen.replace(/Sign in to enter the world\./i, "")), `session deleted: ${gone}`);
  await t.ctx.close();
}
{ // recovery link landing on the game: handed to the studio with the fragment
  const t = await open({ session: null, hash: "#access_token=FAKE&type=recovery" });
  await t.page.waitForTimeout(1500);
  const url = t.page.url();
  report("D3", "a recovery link landing on the game is forwarded to the studio account page with the fragment intact",
    /ivstudios\.vercel\.app\/account/.test(url) && /type=recovery/.test(url), "forwarded: " + /ivstudios\.vercel\.app\/account/.test(url));
  await t.ctx.close();
}
{ // email-confirmation (signup) link landing on the game
  const t = await open({ session: null, hash: "#access_token=FAKE&refresh_token=FAKE&type=signup" });
  const screen = await t.waitFor(/Sign in to play/);
  const hash = await t.page.evaluate(() => location.hash);
  report("D4", "a signup-confirmation link landing on the game is ignored: gate shown, no session, no message, fragment left in the address bar",
    /Sign in to play/.test(screen) && (await t.ls(KEY)) === null && /access_token/.test(hash), `fragment still present: ${/access_token/.test(hash)}`);
  await t.ctx.close();
}
{ // expired / spent link error landing on the game
  const t = await open({ session: null, hash: "#error=access_denied&error_code=otp_expired" });
  await t.page.waitForTimeout(1500);
  report("D5", "CONTROL: an error-code link landing on the game is forwarded to the studio", /ivstudios\.vercel\.app\/account/.test(t.page.url()), "");
  await t.ctx.close();
}

await browser.close();
server.close();
console.log(`\n${results.length - failed}/${results.length} expectations held (PASS = the audited behaviour reproduced in this bundle with mocked answers).`);
process.exit(failed > 0 ? 1 : 0);
