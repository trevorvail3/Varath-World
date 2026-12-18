/**
 * tools/check-bundle-boundary.ts
 * ------------------------------
 * Production bundle boundary: the game's main bundle (index.html and every chunk it loads) must contain no
 * `src/lab` code. The visual lab ships as a separate page (lab.html) only.
 *
 *   npx tsx tools/check-bundle-boundary.ts [distDir=dist] [--json out.json] [--inject]
 *   --inject  end-to-end negative control: plants a lab marker in the main chunk (in memory); MUST exit 1.
 *
 * Three independent layers:
 *   1. SOURCE: no file under src/ (outside src/lab) or server/ imports from src/lab.
 *   2. GRAPH:  index.html's script + modulepreload chunks are resolved; none is the lab chunk.
 *   3. MARKERS: string literals unique to src/lab (not found anywhere in src/{client,core,content}, main.ts)
 *      and present in the built lab chunk are searched for in every main-graph chunk: there must be 0 hits.
 *      Positive control: the markers must be found in the lab chunk (so the search can see them).
 *      Negative control: a marker is injected into an in-memory copy of the main chunk and the checker is
 *      re-run on it; it MUST report a violation, otherwise the checker itself is broken (exit 1).
 * Also prints the size of every chunk. Exit 1 on any failure.
 */
import { readFileSync, readdirSync, writeFileSync, existsSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const jsonIdx = args.indexOf("--json");
const INJECT = args.includes("--inject"); // negative control end to end: pollute the main chunk in memory, expect exit 1
const JSON_OUT = jsonIdx >= 0 ? args[jsonIdx + 1] : undefined;
const DIST = args.find((a, i) => !a.startsWith("--") && (jsonIdx < 0 || i !== jsonIdx + 1)) ?? "dist";

const walk = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [join(d, e.name)] : []));
const failures: string[] = [];
const fail = (m: string): void => { failures.push(m); };

// --- 1. Source layer. ---
const sourceImportsLab: string[] = [];
for (const root of ["src", "server"]) {
  if (!existsSync(root)) continue;
  for (const f of walk(root)) {
    if (resolve(f).startsWith(resolve("src/lab") + "/")) continue;
    const t = readFileSync(f, "utf8");
    if (/from\s+["'][^"']*\/lab\/[^"']*["']|import\(\s*["'][^"']*\/lab\/|from\s+["']\.\/lab\//.test(t)) sourceImportsLab.push(f);
  }
}
if (sourceImportsLab.length) fail(`non-lab source imports src/lab: ${sourceImportsLab.join(", ")}`);

// --- 2. Graph layer. ---
const html = readFileSync(join(DIST, "index.html"), "utf8");
const refs = [...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+\.js)"/g)].map((m) => m[1]!);
const chunkNames = readdirSync(join(DIST, "assets")).filter((n) => n.endsWith(".js"));
const labChunk = chunkNames.find((n) => n.startsWith("lab-"));
const mainChunk = refs.find((r) => r.includes("/main-"))?.replace("assets/", "");
if (!mainChunk) fail("index.html does not reference a main-*.js chunk");
if (!labChunk) fail("no lab-*.js chunk in dist (cannot run the positive control)");
// Follow static imports of every graph chunk.
const graph = new Set<string>(refs.map((r) => r.replace("assets/", "")));
const queue = [...graph];
while (queue.length) {
  const c = queue.pop()!;
  const t = readFileSync(join(DIST, "assets", c), "utf8");
  for (const m of t.matchAll(/(?:from|import)\s*["']\.\/([^"']+\.js)["']/g)) if (!graph.has(m[1]!)) { graph.add(m[1]!); queue.push(m[1]!); }
}
if (labChunk && graph.has(labChunk)) fail(`the lab chunk ${labChunk} is in the main page's load graph`);

// --- 3. Marker layer. ---
const prodText = ["src/client", "src/core", "src/content"].flatMap((d) => (existsSync(d) ? walk(d) : [])).concat(["src/main.ts"]).map((f) => readFileSync(f, "utf8")).join("\n");
const labFiles = walk("src/lab");
const lits = new Set<string>();
for (const f of labFiles) for (const m of readFileSync(f, "utf8").matchAll(/"([A-Za-z][^"\\\n]{17,80})"|`([A-Za-z][^`\\\n$]{17,80})`/g)) lits.add((m[1] ?? m[2])!);
const labText = labChunk ? readFileSync(join(DIST, "assets", labChunk), "utf8") : "";
const markers = [...lits].filter((l) => !prodText.includes(l) && labText.includes(l));
// Library-ish and CSS-ish strings are filtered by "unique to lab AND present in the built lab chunk".
if (markers.length < 20) fail(`positive control: only ${markers.length} lab-only markers found in the lab chunk (need >= 20)`);

function scan(text: string): string[] { return markers.filter((m) => text.includes(m)); }
const sizes: Record<string, { bytes: number; gzip: number }> = {};
const hits: Record<string, string[]> = {};
for (const c of graph) {
  const buf = readFileSync(join(DIST, "assets", c));
  sizes[c] = { bytes: buf.length, gzip: gzipSync(buf).length };
  hits[c] = scan(buf.toString("utf8") + (INJECT && c === mainChunk ? `\n;console.log(${JSON.stringify(markers[0])});` : ""));
  if (hits[c]!.length) fail(`main-graph chunk ${c} contains ${hits[c]!.length} lab-only markers, e.g. ${JSON.stringify(hits[c]![0])}`);
}
if (labChunk) {
  const buf = readFileSync(join(DIST, "assets", labChunk));
  sizes[labChunk] = { bytes: buf.length, gzip: gzipSync(buf).length };
}
// Also scan main CSS size for the report only.
for (const n of readdirSync(join(DIST, "assets")).filter((x) => x.endsWith(".css"))) sizes[n] = { bytes: statSync(join(DIST, "assets", n)).size, gzip: gzipSync(readFileSync(join(DIST, "assets", n))).length };

// --- Negative control: the checker must flag a main chunk with a lab marker injected. ---
let negativeControl = "skipped";
if (mainChunk && markers.length) {
  const polluted = readFileSync(join(DIST, "assets", mainChunk), "utf8") + `\n;console.log(${JSON.stringify(markers[0])});`;
  negativeControl = scan(polluted).length > 0 ? "PASS (injected marker detected)" : "FAIL (injected marker NOT detected)";
  if (!negativeControl.startsWith("PASS")) fail("negative control: an injected lab marker was not detected, the checker is broken");
}

const report = {
  dist: DIST, mainChunk, labChunk, graph: [...graph], sizes, labMarkersUsed: markers.length,
  sourceImportsLab, mainGraphHits: Object.fromEntries(Object.entries(hits).map(([k, v]) => [k, v.length])),
  negativeControl, ok: failures.length === 0, failures,
};
console.log(`bundle boundary (${DIST}): main=${mainChunk} lab=${labChunk}`);
for (const [c, s] of Object.entries(sizes)) console.log(`  ${c.padEnd(44)} ${String(s.bytes).padStart(9)} B  gzip ${String(s.gzip).padStart(8)} B`);
console.log(`  lab-only markers: ${markers.length}; hits in main graph: ${Object.values(hits).reduce((a, h) => a + h.length, 0)}; negative control: ${negativeControl}`);
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(report, null, 2));
if (failures.length) { for (const f of failures) console.log("  FAIL:", f); process.exit(1); }
console.log("  OK: no src/lab code in the main bundle");
