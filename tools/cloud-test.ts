/**
 * tools/cloud-test.ts — does a SIGNED-IN start ever dead-end?
 *
 * WHY THIS EXISTS. "The Varath World link doesn't work on the IV Studios page
 * but it does elsewhere." Both addresses serve the same bundle; the difference
 * is that the studio's address shares one sign-in across every game, so World
 * is opened ALREADY signed in, holding a session another game wrote. Any
 * refusal from the save server — an expired or already-renewed token, a policy
 * error — fell into one screen, "Couldn't reach your saved world", whose only
 * button reloaded into the same refusal. On World's own address you have just
 * typed a password, so the token is fresh and none of it happens.
 *
 * So this serves dist/ under /world/ (the proxied shape), seeds a shared
 * session, answers every Supabase call from a fixture, and asserts each answer
 * leads somewhere a player can act on. No network: the fixtures ARE the server.
 *
 *   npm run build && npx tsx tools/cloud-test.ts
 */
import { launchGuarded } from "./net-guard.ts";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "playwright";

const CHROME = process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium";
const DIST = join(import.meta.dirname, "..", "dist");
const REF = "iutyspbplhhamedhmvzu";
const KEY = "varath.sb.session";
const PORT = 4320;
const TYPES: Record<string, string> = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json",
};

const now = (): number => Math.floor(Date.now() / 1000);
const user = { id: "u-1", email: "t@example.com" };
const sess = (exp: number, rt = "rt"): object =>
  ({ access_token: "at", refresh_token: rt, expires_at: exp, user, ref: REF });

type Reply = [number, unknown] | "abort";
interface Case {
  name: string;
  session: object | null;
  saves?: Reply;
  refresh?: Reply;
  /** Another game renews the pair while World is mid-refresh with the old one. */
  race?: boolean;
  expect: RegExp;
  /** Whether the shared session must survive — it is every game's sign-in. */
  kept: boolean;
  /** The signed-out gate: no form of its own, and a way to the studio and back. */
  gate?: boolean;
  /** Extra localStorage to seed — an offline character already on this device. */
  local?: Record<string, string>;
}

const CASES: Case[] = [
  // There is no sign-in in the game: signed out is a door to the studio and back.
  { name: "signed out", session: null, expect: /Sign in to play[\s\S]*Create an account[\s\S]*Play offline/, kept: false, gate: true },
  // Signed in with a character: the game opens on that character, not mid-step.
  // Offline play is offered again (V2, 2026-12-18); a character already kept offline
  // on this device is continued, not replaced.
  { name: "signed out, with an offline character", session: null, gate: true, kept: false,
    local: { "varath-world-save-v1::__offline__": JSON.stringify({ version: 1, skills: {}, appearance: { name: "Wren" } }) },
    expect: /Sign in to play[\s\S]*Continue your offline character/ },
  // ISOLATION (V2): a local character is never merged into an account on its own. With an
  // empty cloud, a signed-in player gets the creator, not the offline or another account's save.
  { name: "signed in, empty cloud, offline character on device: not adopted", session: sess(now() + 3600), saves: [200, []], kept: true,
    local: { "varath-world-save-v1::__offline__": JSON.stringify({ version: 1, skills: {}, appearance: { name: "Wren" } }), "varath-world-accounts": JSON.stringify(["__offline__"]) },
    expect: /Who will you become/ },
  { name: "signed in, empty cloud, another account's slot on device: not adopted", session: sess(now() + 3600), saves: [200, []], kept: true,
    local: { "varath-world-save-v1::11111111-2222-4333-8444-555555555555": JSON.stringify({ version: 1, skills: {}, appearance: { name: "Other" } }), "varath-world-accounts": JSON.stringify(["11111111-2222-4333-8444-555555555555"]) },
    expect: /Who will you become/ },
  { name: "signed in, has a character", session: sess(now() + 3600),
    saves: [200, [{ data: { appearance: { name: "Brannoc" }, mode: "ironman", questsDone: ["a", "b"], playMs: 7_200_000 } }]],
    expect: /Brannoc[\s\S]*Ironman · 2 quests done · 2h played[\s\S]*Enter the world/, kept: true },
  { name: "signed in, empty save", session: sess(now() + 3600), saves: [200, []], expect: /Who will you become/, kept: true },
  { name: "token refused (401)", session: sess(now() + 3600), saves: [401, { code: "PGRST301", message: "JWT expired" }], expect: /sign-in had expired/, kept: false },
  { name: "policy refusal (403)", session: sess(now() + 3600), saves: [403, { code: "42501", message: "permission denied" }], expect: /refused[\s\S]*permission denied[\s\S]*Retry[\s\S]*Sign out/, kept: true },
  { name: "network down", session: sess(now() + 3600), saves: "abort", expect: /Couldn't reach[\s\S]*Retry[\s\S]*Sign out/, kept: true },
  { name: "expired, renewed", session: sess(now() - 100), refresh: [200, { access_token: "at2", refresh_token: "rt2", expires_in: 3600, user }], saves: [200, []], expect: /Who will you become/, kept: true },
  { name: "expired, refresh spent", session: sess(now() - 100), refresh: [400, { error: "invalid_grant" }], saves: [401, {}], expect: /sign-in had expired/, kept: false },
  { name: "renewed by another game", session: sess(now() - 100), race: true, saves: [200, []], expect: /Who will you become/, kept: true },
];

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
await new Promise<void>((r) => server.listen(PORT, r));

const browser = await launchGuarded(chromium, { executablePath: CHROME });
let failed = 0;
for (const c of CASES) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  await page.route(/supabase\.co/, async (r) => {
    const url = r.request().url();
    const send = (x: Reply | undefined): Promise<void> => x === "abort" ? r.abort()
      : r.fulfill({ status: x?.[0] ?? 200, contentType: "application/json", body: JSON.stringify(x?.[1] ?? []) });
    if (url.includes("/auth/v1/token")) {
      if (c.race) {
        await page.evaluate(([k, s]) => localStorage.setItem(k as string, JSON.stringify(s)),
          [KEY, { ...sess(now() + 3600, "rt-other"), access_token: "other" }]);
        return send([400, { error: "invalid_grant", error_description: "Already Used" }]);
      }
      return send(c.refresh ?? [400, {}]);
    }
    if (url.includes("world_saves")) {
      if (c.race && r.request().headers()["authorization"] !== "Bearer other") return send([401, {}]);
      return send(c.saves);
    }
    return send([200, []]);
  });
  await page.addInitScript(([k, s, extra]) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.clear();
    if (s) localStorage.setItem(k as string, JSON.stringify(s));
    for (const [ek, ev] of Object.entries((extra ?? {}) as Record<string, string>)) localStorage.setItem(ek, ev);
  }, [KEY, c.session, c.local ?? {}] as const);
  await page.goto(`http://localhost:${PORT}/world/`);
  let text = "";
  try {
    await page.waitForFunction((re) => new RegExp(re).test(document.getElementById("app")?.innerText ?? ""),
      c.expect.source, { timeout: 6000 });
  } catch { /* reported below */ }
  text = (await page.evaluate(() => document.getElementById("app")?.innerText ?? "")).replace(/\s+/g, " ");
  const kept = await page.evaluate((k) => localStorage.getItem(k) !== null, KEY);
  let ok = c.expect.test(text) && kept === c.kept;
  if (c.gate) {
    const g = await page.evaluate(() => ({
      inputs: document.querySelectorAll("#app input").length,
      href: document.getElementById("gate-signin")?.getAttribute("href") ?? "",
    }));
    if (g.inputs > 0 || !/\/account\?next=%2Fworld%2F$/.test(g.href)) {
      ok = false;
      text += ` [inputs=${g.inputs} href=${g.href}]`;
    }
  }
  if (!ok) failed++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${c.name}${ok ? "" : `\n        session ${kept ? "kept" : "gone"} (want ${c.kept ? "kept" : "gone"})\n        screen: ${text.slice(0, 200)}`}`);
  await ctx.close();
}
await browser.close();
server.close();
if (failed > 0) { console.log(`\n${failed} signed-in start(s) went nowhere useful`); process.exit(1); }
console.log("\nevery signed-in start leads somewhere a player can act on");
