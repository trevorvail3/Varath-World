#!/usr/bin/env node
/**
 * tools/rights-audit.mjs
 * ----------------------
 * Read-only rights/provenance audit for Varath World (IVPF G3 / G16 evidence).
 *
 *   node tools/rights-audit.mjs            # writes docs/v2/generated/rights-register.json
 *   node tools/rights-audit.mjs --stdout   # print JSON instead of writing
 *
 * HISTORY: a shallow clone (the sandbox default) hides most of the history. For a complete contributor
 * audit point RIGHTS_GIT_DIR at a full read-only bare clone of the repository:
 *   git clone --bare https://github.com/<owner>/Varath-World /some/scratch/full.git
 *   RIGHTS_GIT_DIR=/some/scratch/full.git node tools/rights-audit.mjs
 * The register records which history was used and whether it was complete.
 *
 * It only READS: git history, package-lock.json files, tracked file names,
 * HTML/CSS/TS text. It makes no network calls. It never prints e-mail
 * addresses: contributors are aggregated by identity name and e-mail DOMAIN.
 * It does not grant or imply any licence; "licence" fields describe THIRD-PARTY
 * packages only. The project's own code is proprietary (owner directive
 * 2026-12-18, D-027).
 *
 * Third-party licence data comes from package-lock.json ("license" field as
 * published by the registry). Anything not an SPDX id the script knows is
 * flagged for a human; it is a screening aid, not legal advice.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync } from "node:fs";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "docs/v2/generated/rights-register.json");
const sh = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 });
const GITDIR = process.env.RIGHTS_GIT_DIR || null;                       // optional full-history bare clone
const gh = (...args) => sh("git", GITDIR ? ["--git-dir", GITDIR, ...args] : args);  // history-reading git calls
const isShallow = () => gh("rev-parse", "--is-shallow-repository").trim() === "true";
const read = (p) => readFileSync(join(ROOT, p), "utf8");

// ---- 1. contributors (aggregated; no e-mails) ------------------------------------------------
function contributors() {
  const rows = gh("log", "--all", "--format=%an\t%ae\t%cn\t%ce\t%ad\t%B%x00", "--date=short").split("\0").map((s) => s.replace(/^\n/, "")).filter(Boolean);
  const ids = new Map();
  const coauthors = new Map();
  const committers = new Map();
  const classify = (domain) => /anthropic\.com$/.test(domain) ? "AI coding agent (Claude / Anthropic)"
    : /vercel|dependabot|github|noreply/.test(domain) ? "bot or platform identity" : "human (owner identity per owner statement; unverified by repo)";
  let first = "9999", last = "0000";
  for (const r of rows) {
    const [an, ae, cn, , date, ...body] = r.split("\t");
    committers.set(cn, (committers.get(cn) ?? 0) + 1);
    const domain = (ae.split("@")[1] || "").toLowerCase();
    const key = `${an}|${domain}`;
    const v = ids.get(key) ?? { name: an, emailDomain: domain, class: classify(domain), commitsAuthored: 0, committerNamesSeen: new Set() };
    v.commitsAuthored++; v.committerNamesSeen.add(cn); ids.set(key, v);
    if (date < first) first = date; if (date > last) last = date;
    for (const m of body.join("\t").matchAll(/^Co-Authored-By:\s*([^<\n]+)</gim)) {
      const n = m[1].trim(); coauthors.set(n, (coauthors.get(n) ?? 0) + 1);
    }
  }
  return {
    totalCommitsAllBranches: rows.length, firstCommit: first, lastCommit: last,
    identities: [...ids.values()].map((v) => ({ ...v, committerNamesSeen: [...v.committerNamesSeen] })),
    coAuthorTrailers: Object.fromEntries([...coauthors].sort()),
    botIdentitiesFound: [...ids.values()].filter((v) => v.class.startsWith("bot")).length,
    branches: gh("branch", "-a", "--format=%(refname:short)").trim().split("\n"),
    committerIdentities: Object.fromEntries([...committers].sort()),
    historySource: GITDIR ? "full read-only bare clone (RIGHTS_GIT_DIR)" : "working clone",
    historyComplete: !isShallow(),
    historyWarning: isShallow() ? "SHALLOW: older commits and all their authors are NOT visible. Re-run with RIGHTS_GIT_DIR pointing at a full clone." : null,
    everCommittedAssetPaths: (() => { const all = gh("log", "--all", "--name-only", "--format=").split("\n").filter(Boolean); const u = [...new Set(all)];
      const kinds = { image: /\.(png|jpe?g|gif|webp|svg|ico|avif|bmp)$/i, audio: /\.(mp3|wav|ogg|m4a|flac|aac|opus|mid)$/i, font: /\.(woff2?|ttf|otf|eot)$/i, video: /\.(mp4|webm|mov)$/i, model: /\.(glb|gltf|obj|fbx)$/i };
      const out = { distinctPathsEver: u.length }; for (const [k, re] of Object.entries(kinds)) { const hit = u.filter((f) => re.test(f)); const dirs = {}; for (const f of hit) { const d = f.replace(/\/[^/]*$/, ""); dirs[d] = (dirs[d] ?? 0) + 1; } out[k] = { count: hit.length, byDirectory: dirs }; }
      out.licenceOrNoticeFilesEver = u.filter((f) => /(^|\/)(LICEN[CS]E|COPYING|NOTICE|AUTHORS|CREDITS|THIRD[-_]PARTY|PROVENANCE)/i.test(f)); return out; })(),
    note: "Identity names and e-mail DOMAINS only. A git author name is self-asserted and proves nothing about who typed the work or who owns it.",
  };
}

// ---- 2. third-party dependencies (package-lock) ----------------------------------------------
const COPYLEFT = /(^|[^A-Z])(A?GPL|LGPL|MPL|EPL|CDDL|SSPL|EUPL|OSL|CC-BY-SA|CC-BY-NC|CPAL|Sleepycat)/i;
const PERMISSIVE = new Set(["MIT", "ISC", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0", "0BSD", "Unlicense", "CC0-1.0", "BlueOak-1.0.0", "Python-2.0", "MIT-0"]);
function deps(dir, label) {
  const lockPath = join(dir, "package-lock.json");
  if (!existsSync(join(ROOT, lockPath))) return null;
  const lock = JSON.parse(read(lockPath));
  const pkg = JSON.parse(read(join(dir, "package.json")));
  const direct = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]);
  const runtime = new Set(Object.keys(pkg.dependencies ?? {}));
  const list = [];
  for (const [k, v] of Object.entries(lock.packages ?? {})) {
    if (!k) continue;
    const name = k.replace(/^.*node_modules\//, "");
    const lic = v.license ?? null;
    const flag = lic == null ? "MISSING" : typeof lic !== "string" ? "NON_SPDX_OBJECT" : COPYLEFT.test(lic) ? "COPYLEFT_REVIEW"
      : /\b(AND|OR|WITH)\b|\(/.test(lic) ? "COMPOUND_REVIEW" : PERMISSIVE.has(lic) ? null : "UNKNOWN_REVIEW";
    list.push({ name, version: v.version, license: lic, dev: !!v.dev, optional: !!v.optional, direct: direct.has(name), runtimeDirect: runtime.has(name), flag });
  }
  list.sort((a, b) => a.name.localeCompare(b.name));
  const byLicense = {}; for (const d of list) byLicense[d.license ?? "MISSING"] = (byLicense[d.license ?? "MISSING"] ?? 0) + 1;
  return {
    label, lockfile: lockPath, count: list.length, runtimeDependencies: [...runtime], byLicense,
    flagged: list.filter((d) => d.flag), copyleft: list.filter((d) => d.flag === "COPYLEFT_REVIEW").map((d) => d.name),
    nonDev: list.filter((d) => !d.dev).map((d) => `${d.name}@${d.version} ${d.license}`),
    packages: list,
  };
}

// ---- 3. tracked-file asset scan -------------------------------------------------------------
function assets() {
  const files = sh("git", ["ls-files"]).trim().split("\n");
  const kinds = { image: /\.(png|jpe?g|gif|webp|svg|ico|avif|bmp)$/i, audio: /\.(mp3|wav|ogg|m4a|flac|aac|opus|mid)$/i, font: /\.(woff2?|ttf|otf|eot)$/i, video: /\.(mp4|webm|mov)$/i, model: /\.(glb|gltf|obj|fbx)$/i };
  const out = {};
  for (const [k, re] of Object.entries(kinds)) {
    const hit = files.filter((f) => re.test(f));
    const byDir = {}; for (const f of hit) { const d = f.split("/").slice(0, 3).join("/").replace(/\/[^/]*\.[a-z0-9]+$/i, ""); byDir[d] = (byDir[d] ?? 0) + 1; }
    out[k] = { count: hit.length, byDirectory: byDir };
  }
  const shotsIgnored = /^shots\/$/m.test(read(".gitignore"));
  const shotsOnDisk = existsSync(join(ROOT, "shots")) ? readdirSync(join(ROOT, "shots")).length : 0;
  const hasLicenseFile = files.filter((f) => /(^|\/)(LICEN[CS]E|COPYING|NOTICE|AUTHORS|CREDITS|THIRD[-_]PARTY)/i.test(f));
  const provenanceFiles = files.filter((f) => /PROVENANCE/i.test(f));
  const audioApi = (p) => { const t = read(p); return { file: p, procedural: /createOscillator|createBufferSource/.test(t), loadsFiles: /new Audio\(|decodeAudioData|\.mp3|\.ogg|\.wav|fetch\(/.test(t) }; };
  return {
    trackedFiles: files.length, ...out,
    shotsDirIgnoredByGit: shotsIgnored, shotsEntriesOnDisk: shotsOnDisk,
    licenseOrNoticeFilesTracked: hasLicenseFile, provenanceFilesTracked: provenanceFiles,
    audioCodeCheck: [audioApi("src/client/audio.ts"), audioApi("rpg/src/game/audio.ts")],
    note: "Image files tracked are the single public/icon.svg plus generated screenshots under docs/v2/generated; shots/ is git-ignored.",
  };
}

// ---- 4. fonts and external hosts ------------------------------------------------------------
function externals() {
  const pages = ["index.html", "lab.html", "rpg/index.html"];
  const fontLinks = [];
  for (const p of pages) {
    const t = read(p);
    for (const m of t.matchAll(/<link[^>]+href="(https?:\/\/[^"]+)"[^>]*>/g)) fontLinks.push({ page: p, url: m[1] });
  }
  const families = [];
  for (const l of fontLinks) for (const m of l.url.matchAll(/family=([^:&]+)/g)) families.push({ page: l.page, family: decodeURIComponent(m[1].replace(/\+/g, " ")) });
  const hosts = {};
  const walk = (d) => { for (const e of readdirSync(join(ROOT, d))) { const p = join(d, e); if (/node_modules|dist$/.test(p)) continue; const s = statSync(join(ROOT, p)); if (s.isDirectory()) walk(p); else if (/\.(ts|html|css|json|webmanifest)$/.test(p) && !/package-lock/.test(p)) for (const m of read(p).matchAll(/https?:\/\/([a-zA-Z0-9.-]+)/g)) { const h = m[1]; (hosts[h] ??= new Set()).add(p); } } };
  for (const d of ["src", "public"]) walk(d);
  for (const f of ["index.html", "lab.html", "rpg/index.html", "vercel.json", "netlify.toml"]) if (existsSync(join(ROOT, f))) for (const m of read(f).matchAll(/https?:\/\/([a-zA-Z0-9.-]+)/g)) (hosts[m[1]] ??= new Set()).add(f);
  const css = read("src/style.css");
  const stacks = [...new Set([...css.matchAll(/font-family:\s*([^;]+);/g)].map((m) => m[1].replace(/\s+/g, " ").trim()))];
  return {
    webFontLinks: fontLinks, webFontFamiliesLoaded: families,
    fontFilesBundled: 0,
    cssFontStacksDistinct: stacks.length, cssFontStacksSample: stacks.slice(0, 8),
    externalHosts: Object.fromEntries(Object.entries(hosts).map(([h, s]) => [h, [...s].slice(0, 6)]).sort()),
    note: "Cinzel and EB Garamond are loaded at runtime from Google Fonts in the production page (index.html). Their licences (SIL OFL 1.1 per the Google Fonts catalogue) are REPORTED, not verified from this repo; no font file is committed.",
  };
}

// ---- 5. third-party / proprietary-term screening --------------------------------------------
function terms() {
  const files = sh("git", ["ls-files", "src", "rpg/src", "index.html", "lab.html", "public", "README.md", "package.json"]).trim().split("\n").filter((f) => /\.(ts|css|html|json|md|svg|webmanifest)$/.test(f));
  const pats = {
    "jagex|runescape": /jagex|runescape/gi,
    "osrs|old school|old-school": /osrs|old[ -]school/gi,
    "OSRS-named proper nouns (lumbridge/varrock/zamorak/saradomin/guthix/gielinor/tzhaar/dharok/abyssal…)": /\b(lumbridge|varrock|falador|draynor|zamorak|saradomin|guthix|armadyl|bandos|zaros|gielinor|tzhaar|dharok|verac|torag|guthan|karil|ahrim|abyssal whip|dragon scimitar|party ?hat|vorkath|zulrah)\b/gi,
    "feature names shared with RuneScape (player-facing risk)": /\b(grand exchange|achievement diaries?|clue (scroll|trail)s?|hiscores?|slayer)\b/gi,
  };
  const out = {};
  for (const [label, re] of Object.entries(pats)) {
    const per = {}; let n = 0;
    for (const f of files) { const t = read(f); const m = t.match(re); if (m) { per[f] = m.length; n += m.length; } }
    out[label] = { total: n, files: Object.keys(per).length, top: Object.entries(per).sort((a, b) => b[1] - a[1]).slice(0, 6) };
  }
  // Player-visible string literals (heuristic): quoted strings in src/content containing the terms
  const vis = [];
  for (const f of files.filter((f) => f.startsWith("src/content/"))) {
    for (const [i, line] of read(f).split("\n").entries()) {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue;
      if (/(name|text|desc|lines|label|title)\s*[:=].*\b(grand exchange|osrs|runescape|jagex|slayer)\b/i.test(line)) vis.push(`${f}:${i + 1}`);
    }
  }
  return { screening: out, playerVisibleStringCandidates: vis.slice(0, 40), mechanicsCloneStatement: "docs/OSRS_PARITY.md records an explicit intent to clone OSRS mechanics and interface conventions while keeping Varath names and lore. Game mechanics/ideas are generally not protected by copyright, but names, art, text and data tables can be; a content comparison against the OSRS wiki has NOT been done (network-limited)." };
}

// ---- 6. deployment integrations dependent on repo visibility --------------------------------
function deployments() {
  const wf = existsSync(join(ROOT, ".github/workflows")) ? readdirSync(join(ROOT, ".github/workflows")) : [];
  const pages = wf.map((f) => ({ file: f, usesGitHubPages: /deploy-pages|configure-pages|upload-pages-artifact/.test(read(`.github/workflows/${f}`)), triggers: (read(`.github/workflows/${f}`).match(/branches:\s*\n((?:\s+-\s+.*\n)+)/) ?? [, ""])[1].trim().split("\n").map((s) => s.replace(/^\s*-\s*/, "")) }));
  return {
    githubActionsWorkflows: pages,
    vercelJson: existsSync(join(ROOT, "vercel.json")), netlifyToml: existsSync(join(ROOT, "netlify.toml")),
    studioOrigin: "README says production is proxied under the studio's one origin via the separate ivstudios repo (not in this repo; unverified).",
    note: "Repo files show: a GitHub Pages workflow, a vercel.json, a netlify.toml. Whether any of them is connected to a live project is NOT visible from the repo.",
  };
}

// ---- 7. claims in existing docs that the evidence contradicts --------------------------------
function docChecks(a, e) {
  const reuse = read("REUSE.md");
  return [
    { doc: "REUSE.md", claim: "not a single .png/.jpg/.svg/.mp3/.wav/.ogg or font file in the whole repo", holds: a.image.count === 0 && a.font.count === 0 && a.audio.count === 0, evidence: `${a.image.count} tracked image files (public/icon.svg + generated screenshots under docs/v2/generated), ${a.font.count} font files, ${a.audio.count} audio files` },
    { doc: "REUSE.md", claim: "Fonts: system fonts only", holds: e.webFontLinks.length === 0, evidence: `index.html loads ${[...new Set(e.webFontFamiliesLoaded.filter((f) => f.page === "index.html").map((f) => f.family))].join(", ")} from Google Fonts` },
    { doc: "REUSE.md", claim: "zero runtime dependencies", holds: true, evidence: "root package.json has devDependencies only (the rpg/ prototype is separate and DOES depend on three.js)" },
    { doc: "REUSE.md", claim: "Everything here is your own code ... reuse is entirely fine", holds: null, evidence: `Internal-reuse guidance (the file's own first line says 'for a different game'); it grants no licence to third parties but its wording is permissive and the file sits in a public repo. Contains a copy-pasteable mulberry32 snippet. ${/licen[cs]e/i.test(reuse) ? "mentions licence" : "never mentions licence or ownership"}.` },
    { doc: "docs/v2/visual-bible/06-production.md + PHASE_0_5B_VISUAL.md", claim: "No third-party ... fonts; fonts are system fonts", holds: e.webFontLinks.length === 0, evidence: "production page loads two Google Fonts families; the claim is true only of the lab and of canvas-drawn art" },
  ];
}

const a = assets(), e = externals();
const register = {
  schema: "varath-world.rights-register/1",
  generated: new Date().toISOString().slice(0, 10),
  status: "DRAFT EVIDENCE REGISTER. Not legal advice. Not owner-approved. Records what the repository shows; ownership statements come from the owner directive (D-027), not from the repo.",
  ownerStatements: ["Varath World is original IronVail Game Studios IP in the Verothic universe (directive 2026-12-18C s.4)", "Proprietary ownership with option of future commercial distribution", "Do not add an open-source licence or grant reuse rights"],
  repository: { remote: sh("git", ["remote", "get-url", "origin"]).trim().replace(/\/\/[^@/]*@/, "//"), visibilityRecorded: "public (IVPF_RECONCILIATION G3; not changed; cannot be verified offline)", licenseFileTracked: a.licenseOrNoticeFilesTracked.length > 0, noticesFileTracked: false },
  contributors: contributors(),
  dependencies: [deps(".", "root (game, tools)"), deps("rpg", "rpg/ prototype (first-person; not part of the production build)")].filter(Boolean),
  assets: a, fontsAndExternals: e, trademarkScreening: terms(), deployments: deployments(),
};
register.docClaimChecks = docChecks(a, e);
register.noticesFileMustContain = [
  "Project copyright line and proprietary-rights statement (owner to word; NOT an open-source licence)",
  "Third-party notices for anything SHIPPED to players: at build time Vite injects small runtime helpers (MIT); list vite/rollup helper licences if bundled code includes them (verify against dist)",
  "Web fonts: Cinzel and EB Garamond (SIL OFL 1.1, reported) with their copyright lines and the OFL text, OR remove the Google Fonts link and use system fonts",
  "Statement that all art and audio are generated by project code (no third-party assets)",
  "AI-assistance disclosure: code, art-painters and docs authored with AI coding agents (method, not an asset source) - wording is an owner decision",
  "If rpg/ ever ships: three.js (MIT) notice",
  "Trademark disclaimer: not affiliated with or endorsed by the owner of RuneScape/Old School RuneScape, if the OSRS-inspired positioning is kept in any public text",
  "Varath Idle / Hearthkeep canon-sharing note (same owner; internal)",
];
// integrity pinning (G16 "pinned versions with hashes")
for (const d of register.dependencies) { const l = JSON.parse(read(d.lockfile)); const ps = Object.entries(l.packages).filter(([k]) => k); d.integrityHashesPresent = ps.filter(([, v]) => v.integrity).length; d.integrityHashesMissing = ps.filter(([, v]) => !v.integrity).length; }
const body = JSON.stringify(register, null, 2) + "\n";
if (process.argv.includes("--check")) {
  // Screening gate. Exit 1 only on BLOCKING findings; WARN lines are the known open items.
  const block = [], warn = [];
  for (const d of register.dependencies) { for (const f of d.flagged) block.push(`${d.label}: ${f.name}@${f.version} licence=${f.license} (${f.flag})`); if (d.integrityHashesMissing) block.push(`${d.label}: ${d.integrityHashesMissing} lockfile entries without integrity hash`); }
  if (register.assets.licenseOrNoticeFilesTracked.length === 0) warn.push("no licence/notices/credits file is tracked (G16 requires a credits and notices file; none exists)");
  if (register.fontsAndExternals.webFontLinks.length) warn.push("production page loads web fonts from a third party: " + [...new Set(register.fontsAndExternals.webFontFamiliesLoaded.map((f) => f.family))].join(", ") + " (licence recorded nowhere in the repo)");
  if (register.assets.font.count + register.assets.audio.count) warn.push("font/audio files are tracked: each needs a notices entry");
  for (const c of register.docClaimChecks) if (c.holds === false) warn.push(`doc claim contradicted by evidence: ${c.doc}: ${c.claim}`);
  for (const w of warn) console.log("WARN  " + w);
  for (const b of block) console.log("BLOCK " + b);
  console.log(block.length ? `check: FAIL (${block.length} blocking)` : `check: PASS (no blocking findings; ${warn.length} open warnings)`);
  process.exit(block.length ? 1 : 0);
}
if (process.argv.includes("--stdout")) process.stdout.write(body);
else { mkdirSync(dirname(OUT), { recursive: true }); writeFileSync(OUT, body); console.log(`wrote ${OUT.replace(ROOT + "/", "")} (${body.length} bytes)`); }
const flaggedCount = register.dependencies.reduce((n, d) => n + d.flagged.length, 0);
console.log(`identities=${register.contributors.identities.length} commits=${register.contributors.totalCommitsAllBranches} deps=${register.dependencies.map((d) => d.count).join("+")} flaggedDeps=${flaggedCount} images=${a.image.count} fonts=${a.font.count} audio=${a.audio.count}`);
