#!/usr/bin/env node
// publish-guard: fail-closed content check before anything is committed to or published from a PUBLIC repo.
// Exit 0  = scanned >= 1 input, rules self-tested, nothing found.
// Exit 1  = finding(s). Exit 2 = the check itself could not run (treated as FAIL, never as pass).
// It never prints matched text, only rule id, file and line.
//   node tools/publish-guard.mjs --staged            added lines of the staged diff
//   node tools/publish-guard.mjs --range A..B        added lines of a commit range
//   node tools/publish-guard.mjs [--mode private] f  whole files (mode private = secrets only)
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";

const SECRET = [
  ["email", /[A-Za-z0-9._%+-]+@(?!example\.(com|org|test|invalid)\b)[A-Za-z0-9-]+\.[A-Za-z]{2,}/, "a@b.io"],
  ["jwt", /eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{5,}/, "eyJabcdefghijklmnopq.abcdefghijklmnopqrs.abcdefg"],
  ["private-key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/, "-----BEGIN RSA PRIVATE KEY-----"],
  ["token-prefix", /\b(ghp_|gho_|github_pat_|sk_live_|sk_test_|xox[abp]-|sb_secret_|AKIA)[A-Za-z0-9_-]{8,}/, "ghp_abcdefgh1234"],
  ["project-host", /\b[a-z0-9]{20}\.supabase\.(co|in)\b/, "abcdefghijklmnopqrst.supabase.co"],
  ["bearer", /\bBearer\s+[A-Za-z0-9._-]{20,}/, "Bearer abcdefghijklmnopqrstuvw"],
];
// Vulnerability-specific wording that belongs only in the private Vault.
const SENSITIVE = [
  ["frozen-candidate-ref", /\bsecurity-(candidate|markup)|a705d93/i, "security-candidate-x"],
  ["bridge-or-containment", /\bbridge[ _-]?c\b/i, "bridge C"],
  ["xss-term", /\bxss\b|cross-site scripting/i, "XSS"],
  ["grant-revoke", /\brevoke\s+(insert|execute|select|all)\b/i, "revoke insert"],
  ["poc-term", /proof[- ]of[- ]concept|\bpoisoned (payload|fixture|row)/i, "proof of concept"],
];
const PUBLIC_DENY = [...SECRET, ...SENSITIVE];
const SELF = "tools/publish-guard.mjs";
const ALLOW_FILE = "tools/publish-guard.allow"; // exact paths where the by-design public project host may appear

const die = (m) => { console.error(`publish-guard: CANNOT RUN (treated as FAIL): ${m}`); process.exit(2); };
const git = (a) => { try { return execFileSync("git", a, { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { die(`git ${a[0]} failed`); } };

// 1. self-test: every rule must fire on its own sample, or the rule set is broken -> fail closed.
for (const [id, re, sample] of PUBLIC_DENY) if (!re.test(sample)) die(`rule ${id} did not match its own sample`);
if (PUBLIC_DENY.length < 8) die("rule set unexpectedly small");

const args = process.argv.slice(2);
const mode = args.includes("--mode") ? args[args.indexOf("--mode") + 1] : "public";
if (!["public", "private"].includes(mode)) die(`unknown mode ${mode}`);
const rules = mode === "private" ? SECRET : PUBLIC_DENY;
let allow = new Set();
if (existsSync(ALLOW_FILE)) allow = new Set(readFileSync(ALLOW_FILE, "utf8").split("\n").map((s) => s.trim()).filter((s) => s && !s.startsWith("#")));

/** @type {{file:string,line:number,text:string}[]} */
const units = [];
let inputs = 0;
if (args.includes("--staged") || args.includes("--range")) {
  const dargs = args.includes("--staged") ? ["diff", "--cached", "-U0", "--no-color"] : ["diff", args[args.indexOf("--range") + 1], "-U0", "--no-color"];
  const out = git(dargs);
  let file = "", ln = 0;
  for (const l of out.split("\n")) {
    if (l.startsWith("+++ ")) { file = l.slice(4).replace(/^b\//, ""); if (l === "+++ /dev/null") file = ""; inputs++; continue; }
    const h = l.match(/^@@ -\d+(?:,\d+)? \+(\d+)/); if (h) { ln = +h[1]; continue; }
    if (l.startsWith("Binary files")) {
      // Binary changes fail closed, except generated PNG icons under public/: their bytes (including metadata chunks) are scanned like text.
      const m = l.match(/^Binary files .* and b\/(public\/[\w.-]+\.png) differ$/);
      if (!m || !existsSync(m[1])) die("binary change in diff; review by hand");
      readFileSync(m[1], "latin1").split("\n").forEach((t, i) => units.push({ file: m[1], line: i + 1, text: t }));
      inputs++; continue;
    }
    if (l.startsWith("+") && !l.startsWith("+++")) { if (file) units.push({ file, line: ln, text: l.slice(1) }); ln++; }
  }
} else {
  const files = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--mode");
  for (const f of files) {
    if (!existsSync(f)) die(`missing input ${f}`);
    inputs++;
    readFileSync(f, "latin1").split("\n").forEach((t, i) => units.push({ file: f, line: i + 1, text: t }));
  }
}
if (inputs === 0) die("no input files to scan (an empty scan is not a pass)");

let bad = 0;
for (const u of units) for (const [id, re] of rules) {
  if (!re.test(u.text)) continue;
  if (id === "project-host" && allow.has(u.file)) continue;
  if (u.file === SELF) continue; // the rule list and its synthetic samples necessarily contain the patterns; edits to this file are reviewed by eye
  bad++; console.error(`publish-guard: ${id} in ${u.file}:${u.line}`);
}
if (bad) { console.error(`publish-guard: ${bad} finding(s) in ${mode} mode. Not safe to publish.`); process.exit(1); }
console.log(`publish-guard: ok (${mode}; ${inputs} input(s), ${units.length} line(s), ${rules.length} rules)`);
