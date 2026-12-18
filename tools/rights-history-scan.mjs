#!/usr/bin/env node
/**
 * rights-history-scan.mjs — read-only scan of the FULL git history for
 * (1) secret-like strings and (2) caller-supplied "private terms".
 *
 * It NEVER prints matched text. Output is counts, commit short-shas and file
 * paths only. Nothing is written to the repository.
 *
 *   RIGHTS_GIT_DIR=<bare clone or .git>   (default: ./.git; shallow clones give a partial answer)
 *   RIGHTS_TERMS_FILE=<file>              (optional; one case-insensitive regex per line,
 *                                          "#" comments allowed. Keep this file OUTSIDE the repo:
 *                                          the terms themselves are private.)
 *   RIGHTS_HEAD_REF=<ref>                 (default: main; used to classify present-in-tree vs history-only)
 *   node tools/rights-history-scan.mjs [--json] [--paths]
 *
 * Classes: A = present in the HEAD_REF tree; B = removed from the tree but still
 * in history (still exposed while history is public); C = never present.
 * Term/secret hits are counted on ADDED lines and on commit messages/paths.
 * Image/binary patches are skipped (git emits no text for them).
 */
import { spawn, execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { createInterface } from "node:readline";

const gitDir = process.env.RIGHTS_GIT_DIR || ".git";
const headRef = process.env.RIGHTS_HEAD_REF || "main";
const termsFile = process.env.RIGHTS_TERMS_FILE;
const asJson = process.argv.includes("--json");
const showPaths = process.argv.includes("--paths");
const git = (...a) => execFileSync("git", ["--git-dir", gitDir, ...a], { encoding: "utf8", maxBuffer: 1 << 28 });

const shallow = git("rev-parse", "--is-shallow-repository").trim() === "true";
const commitTotal = Number(git("rev-list", "--all", "--count").trim());

/** Secret-like patterns. Names are what get reported; the text never is. */
const SECRET = {
  jwt: /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
  sb_key: /\bsb_(publishable|secret)_[A-Za-z0-9_-]{16,}/,
  sb_pat: /\bsbp_[a-f0-9]{30,}/,
  stripe: /\b(sk|rk)_(live|test)_[A-Za-z0-9]{16,}/,
  stripe_pk: /\bpk_(live|test)_[A-Za-z0-9]{16,}/,
  stripe_whsec: /\bwhsec_[A-Za-z0-9]{16,}/,
  github: /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}/,
  aws: /\bAKIA[0-9A-Z]{16}\b/,
  google_api: /\bAIza[0-9A-Za-z_-]{35}\b/,
  slack: /\bxox[abprs]-[A-Za-z0-9-]{10,}/,
  resend: /\bre_[A-Za-z0-9]{20,}/,
  anthropic_openai: /\bsk-(ant-)?[A-Za-z0-9_-]{30,}/,
  private_key: /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  assigned_secret: /(api[_-]?key|secret|token|passwd|password|service[_-]?role)["']?\s*[:=]\s*["'][A-Za-z0-9_\-./+=]{16,}["']/i,
  db_url_with_creds: /\b(postgres(ql)?|mysql|mongodb(\+srv)?):\/\/[^\s:@/]+:[^\s@/]+@/i,
};
const PII = {
  email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}\b/i,
  phone: /(?<![\d.])(\+?1[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}(?![\d.])/,
};

const terms = [];
if (termsFile && existsSync(termsFile)) {
  for (const raw of readFileSync(termsFile, "utf8").split("\n")) {
    const l = raw.trim();
    if (!l || l.startsWith("#")) continue;
    terms.push({ id: `T${String(terms.length + 1).padStart(2, "0")}`, re: new RegExp(l, "i") });
  }
}

const hits = {}; // id -> {commits:Set, files:Map(path->Set(commit))}
const bump = (id, commit, file) => {
  const h = (hits[id] ||= { commits: new Set(), files: new Map() });
  h.commits.add(commit);
  if (file) {
    if (!h.files.has(file)) h.files.set(file, new Set());
    h.files.get(file).add(commit);
  }
};
const jwtRoles = {};

const p = spawn("git", ["--git-dir", gitDir, "log", "--all", "-p", "-M", "--no-color", "--format=@@C %H"], { stdio: ["ignore", "pipe", "inherit"] });
const rl = createInterface({ input: p.stdout, crlfDelay: Infinity });
let commit = "", file = "", inMsg = false;
for await (const line of rl) {
  if (line.startsWith("@@C ")) { commit = line.slice(4, 11); file = ""; inMsg = true; continue; }
  if (line.startsWith("diff --git ")) {
    inMsg = false;
    file = line.split(" b/").slice(-1)[0];
    for (const t of terms) if (t.re.test(file)) bump(t.id + ":path", commit, file);
    continue;
  }
  const isAdd = line.startsWith("+") && !line.startsWith("+++");
  if (!isAdd && !inMsg) continue;
  const text = inMsg ? line : line.slice(1);
  if (text.length > 20000) continue;
  for (const [k, re] of Object.entries(SECRET)) if (re.test(text)) {
    bump("secret:" + k, commit, file);
    if (k === "jwt") {
      const m = text.match(SECRET.jwt);
      try { const role = JSON.parse(Buffer.from(m[0].split(".")[1], "base64url").toString()).role || "none"; jwtRoles[role] = (jwtRoles[role] || 0) + 1; } catch { jwtRoles.undecodable = (jwtRoles.undecodable || 0) + 1; }
    }
  }
  for (const [k, re] of Object.entries(PII)) if (re.test(text)) bump("pii:" + k, commit, file);
  for (const t of terms) if (t.re.test(text)) bump(t.id, commit, file);
}

// Classify against the HEAD tree (A present now / B history only).
let headFiles = new Set();
try { headFiles = new Set(git("ls-tree", "-r", "--name-only", headRef).split("\n").filter(Boolean)); } catch { /* ref missing */ }
const out = { generated: "read-only", gitDir: "(not recorded)", headRef, shallow, historyComplete: !shallow, commitsScanned: commitTotal, termsLoaded: terms.length, jwtRolesDecoded: jwtRoles, results: {} };
for (const [id, h] of Object.entries(hits)) {
  const files = [...h.files.keys()];
  const inTree = files.filter((f) => headFiles.has(f));
  out.results[id] = { commits: h.commits.size, files: files.length, filesStillInHeadTree: inTree.length, historyOnlyFiles: files.length - inTree.length, ...(showPaths ? { paths: files.slice(0, 40), commitsSample: [...h.commits].slice(0, 5) } : {}) };
}
for (const t of terms) out.results[t.id] ||= { commits: 0, files: 0, class: "C (never present)" };
if (asJson) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`commits scanned: ${commitTotal}  shallow: ${shallow}  terms: ${terms.length}`);
  for (const [id, r] of Object.entries(out.results).sort()) console.log(id.padEnd(22), JSON.stringify(r));
  if (Object.keys(jwtRoles).length) console.log("jwt roles decoded (counts):", JSON.stringify(jwtRoles));
}
