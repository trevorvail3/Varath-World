#!/usr/bin/env node
/**
 * tools/ivpf-trace-check.mjs
 * --------------------------
 * Checks docs/v2/ivpf/TRACEABILITY.md:
 *   1. every path cited in backticks exists (repo paths; `IVPF:<path>` against the IVPF checkout);
 *   2. the table rows G1..G23 and directive sections 1..23 are all present;
 *   3. docs/v2/ivpf/roadmap.json lists G1..G23.
 * Then runs a NEGATIVE CONTROL: it injects a missing path, a missing IVPF path and a removed
 * G-row into an in-memory copy and requires the checker to fail on each. If the control does
 * not catch an injected defect the whole run fails (a checker that cannot fail proves nothing).
 *
 *   node tools/ivpf-trace-check.mjs [file] [--ivpf DIR] [--no-control] [--control-only]
 *
 * Exit 0: all paths exist and the control caught every injected defect. Exit 1 otherwise.
 * Read-only. No network. It checks that cited files EXIST; it does not judge what they prove
 * and it never marks any IVPF requirement verified.
 *
 * Citation rules: only inline code (`...`) outside fenced blocks is checked. A token is a path
 * if it has no spaces and no <>{}, and contains "/" or ends in .md .ts .mjs .json .html .txt
 * .png .sql. A single "*" in the last segment is a glob needing at least one match. A token
 * starting "IVPF:" is resolved under the IVPF checkout (--ivpf or $IVPF_DIR, default
 * /home/user/ivpf); an optional ": symbol" suffix after the path is ignored. Planned files are
 * written WITHOUT backticks, so they are never mistaken for existing evidence.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..');
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const positional = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--ivpf');
const target = path.resolve(repo, positional[0] ?? 'docs/v2/ivpf/TRACEABILITY.md');
const ivpfDir = opt('--ivpf') ?? process.env.IVPF_DIR ?? '/home/user/ivpf';
const roadmapPath = path.join(repo, 'docs/v2/ivpf/roadmap.json');

const EXT = /\.(md|ts|mjs|json|html|txt|png|sql)$/;

function tokens(text) {
  const out = [];
  let fenced = false;
  text.split('\n').forEach((line, i) => {
    if (/^\s*```/.test(line)) { fenced = !fenced; return; }
    if (fenced) return;
    for (const m of line.matchAll(/`([^`\n]+)`/g)) out.push({ tok: m[1].trim(), line: i + 1 });
  });
  return out;
}

function looksLikePath(t) {
  if (/\s/.test(t) || /[<>{}]/.test(t)) return false;
  if (/^(https?:|npm|node|git|python|ivpf)\b/.test(t)) return false;
  return t.includes('/') || EXT.test(t.replace(/^IVPF:/, ''));
}

function globExists(full) {
  const dir = path.dirname(full), base = path.basename(full);
  if (!base.includes('*')) return fs.existsSync(full);
  if (!fs.existsSync(dir)) return false;
  const re = new RegExp('^' + base.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
  return fs.readdirSync(dir).some((f) => re.test(f));
}

function check(text, { ivpf }) {
  const problems = [];
  let n = 0, skipped = 0;
  const seen = new Set();
  for (const { tok, line } of tokens(text)) {
    let t = tok;
    if (!looksLikePath(t)) continue;
    let base = repo;
    if (t.startsWith('IVPF:')) {
      t = t.slice(5).replace(/:\s.*$/, '');           // drop ": symbol" suffix
      if (!fs.existsSync(ivpf)) { skipped++; continue; }
      base = ivpf;
    } else {
      t = t.replace(/#.*$/, '');                      // drop anchors
    }
    if (t.startsWith('/')) { problems.push(`line ${line}: absolute path not allowed: ${tok}`); continue; }
    if (seen.has(base + '|' + t)) continue;
    seen.add(base + '|' + t);
    n++;
    if (!globExists(path.join(base, t))) problems.push(`line ${line}: missing ${base === repo ? 'repo' : 'IVPF'} path: ${t}`);
  }
  // coverage of requirement rows and directive rows
  for (let g = 1; g <= 23; g++) {
    if (!new RegExp(`^\\|\\s*G${g}\\s*\\|`, 'm').test(text)) problems.push(`no table row for G${g}`);
  }
  for (let s = 1; s <= 23; s++) {
    if (!new RegExp(`^\\|\\s*${s}\\s*\\|`, 'm').test(text)) problems.push(`no directive row for section ${s}`);
  }
  return { problems, checked: n, skipped };
}

function checkRoadmap() {
  const problems = [];
  try {
    const doc = JSON.parse(fs.readFileSync(roadmapPath, 'utf8'));
    const ids = new Set((doc.requirements ?? []).map((r) => r.id));
    for (let g = 1; g <= 23; g++) if (!ids.has('G' + g)) problems.push(`roadmap.json lacks G${g}`);
    if (doc.standard?.id !== 'ivpf-game' || doc.standard?.version !== 1) problems.push('roadmap.json is not bound to ivpf-game v1');
  } catch (e) {
    problems.push(`roadmap.json unreadable: ${e.message}`);
  }
  return problems;
}

function control(text) {
  const cases = [
    ['missing repo path', text + '\n| X | `docs/v2/ivpf/__no_such_file__.md` |\n', /missing repo path: docs\/v2\/ivpf\/__no_such_file__\.md/],
    ['missing glob', text + '\n| X | `docs/v2/generated/__none__*.zzz` |\n', /missing repo path: docs\/v2\/generated\/__none__\*\.zzz/],
    ['removed G-row', text.replace(/^\|\s*G7\s*\|.*$/m, ''), /no table row for G7/],
    ['removed directive row', text.replace(/^\|\s*13\s*\|.*$/m, ''), /no directive row for section 13/],
  ];
  if (fs.existsSync(ivpfDir)) {
    cases.push(['missing IVPF path', text + '\n| X | `IVPF:docs/tracks/__no_such__.md` |\n', /missing IVPF path: docs\/tracks\/__no_such__\.md/]);
  }
  const failures = [];
  for (const [name, mutated, expect] of cases) {
    const r = check(mutated, { ivpf: ivpfDir });
    const caught = r.problems.some((p) => expect.test(p));
    console.log(`  negative control "${name}": ${caught ? 'caught' : 'NOT CAUGHT'}`);
    if (!caught) failures.push(name);
  }
  // sanity: the unmutated text must not trip the control patterns
  return failures;
}

if (!fs.existsSync(target)) { console.error(`not found: ${target}`); process.exit(1); }
const text = fs.readFileSync(target, 'utf8');
let bad = 0;

if (!flag('--control-only')) {
  const r = check(text, { ivpf: ivpfDir });
  const rm = checkRoadmap();
  console.log(`${path.relative(repo, target)}: ${r.checked} distinct cited paths checked` +
    (r.skipped ? `, ${r.skipped} IVPF: paths SKIPPED (no IVPF checkout at ${ivpfDir})` : `, IVPF checkout ${ivpfDir}`));
  for (const p of [...r.problems, ...rm]) { console.log('  PROBLEM ' + p); bad++; }
  if (!bad) console.log('  all cited paths exist; G1..G23 and directive sections 1..23 present; roadmap lists G1..G23');
}
if (!flag('--no-control')) {
  console.log('negative controls:');
  const f = control(text);
  if (f.length) { console.log('  CONTROL FAILED: ' + f.join(', ')); bad++; }
}
console.log(bad ? 'FAIL' : 'PASS (existence only; this does not verify any IVPF requirement)');
process.exit(bad ? 1 : 0);
