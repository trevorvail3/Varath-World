/**
 * tools/check-precache.ts  (registry C1.15 b)
 * Precache-manifest completeness: every file the build emitted must be listed in dist/sw.js's
 * PRECACHE (and in dist/precache-manifest.json), and every listed file must exist.
 *   npx tsx tools/check-precache.ts            # after `npm run build`
 *   npx tsx tools/check-precache.ts --negative # removes one chunk from the list in memory: MUST fail
 * Reports the cache size (sum of emitted bytes, and gzip estimate).
 */
import { readFileSync, existsSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { listFiles, NOT_PRECACHED } from "./offline/vite-plugin.ts";

const DIST = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const NEG = process.argv.includes("--negative");

export function verify(dist: string, dropOneChunk: boolean): string[] {
  const problems: string[] = [];
  const emitted = listFiles(dist).filter((f) => !NOT_PRECACHED.has(f));
  const sw = readFileSync(join(dist, "sw.js"), "utf8");
  const m = /const PRECACHE = (\[[^\n]*\]);/.exec(sw);
  if (!m) return ["dist/sw.js has no PRECACHE list"];
  let listed: string[] = JSON.parse(m[1]!);
  const manifest = JSON.parse(readFileSync(join(dist, "precache-manifest.json"), "utf8")) as { files: string[]; version: string };
  if (JSON.stringify(manifest.files) !== JSON.stringify(listed)) problems.push("precache-manifest.json and sw.js lists differ");
  if (!sw.includes(`const VERSION = "${manifest.version}"`)) problems.push("sw.js version does not match the manifest");
  if (dropOneChunk) {
    const victim = listed.find((u) => /^\.\/assets\/main-.*\.js$/.test(u));
    listed = listed.filter((u) => u !== victim);
  }
  const set = new Set(listed);
  for (const f of emitted) if (!set.has("./" + f)) problems.push(`emitted but not precached: ${f}`);
  for (const u of listed) if (u !== "./" && !existsSync(join(dist, u))) problems.push(`precached but not emitted: ${u}`);
  if (!set.has("./")) problems.push("start URL ./ is not precached");
  return problems;
}

if (!existsSync(join(DIST, "sw.js"))) { console.error("dist/sw.js missing: run npm run build first"); process.exit(2); }
const problems = verify(DIST, NEG);
const files = listFiles(DIST).filter((f) => !NOT_PRECACHED.has(f));
const raw = files.reduce((n, f) => n + statSync(join(DIST, f)).size, 0);
const gz = files.reduce((n, f) => n + gzipSync(readFileSync(join(DIST, f))).length, 0);
console.log(`files=${files.length} bytes=${raw} (~${(raw / 1048576).toFixed(2)} MiB) gzip-sum=${gz} (~${(gz / 1048576).toFixed(2)} MiB)`);
if (NEG) {
  if (problems.length === 0) { console.error("NEGATIVE CONTROL FAILED: a removed chunk went unnoticed"); process.exit(1); }
  console.log(`negative control OK: removing one chunk is detected (${problems[0]})`); process.exit(0);
}
if (problems.length) { for (const p of problems) console.error("FAIL " + p); process.exit(1); }
console.log("precache manifest complete: every emitted file is listed and present");
