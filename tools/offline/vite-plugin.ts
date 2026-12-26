/**
 * tools/offline/vite-plugin.ts  (registry C1.15)
 * After the bundle is written, lists every emitted file, writes dist/precache-manifest.json and fills
 * tools/offline/sw.template.js into dist/sw.js. The cache name is a hash of the file names and their
 * contents, so any change to the build produces a new cache (and the old one is removed on activate).
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import type { Plugin } from "vite";

export const NOT_PRECACHED = new Set(["sw.js", "precache-manifest.json"]);

export function listFiles(dir: string, root = dir): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listFiles(p, root));
    else out.push(relative(root, p).split(sep).join("/"));
  }
  return out.sort();
}

export function offlinePlugin(saveVersion: number): Plugin {
  let outDir = "dist";
  let root = process.cwd();
  return {
    name: "vw-offline-shell",
    apply: "build",
    configResolved(c) { outDir = join(c.root, c.build.outDir); root = c.root; },
    closeBundle() {
      const files = listFiles(outDir).filter((f) => !NOT_PRECACHED.has(f));
      const h = createHash("sha256");
      for (const f of files) { h.update(f); h.update(readFileSync(join(outDir, f))); }
      const version = h.digest("hex").slice(0, 12);
      // The document is listed as "./" too, so the start URL itself is in the cache.
      const urls = ["./", ...files.map((f) => "./" + f)];
      const bytes = files.reduce((n, f) => n + statSync(join(outDir, f)).size, 0);
      writeFileSync(join(outDir, "precache-manifest.json"), JSON.stringify({ version, saveVersion, files: urls, bytes }, null, 1));
      const tpl = readFileSync(join(root, "tools", "offline", "sw.template.js"), "utf8");
      writeFileSync(join(outDir, "sw.js"), tpl.replace("__VERSION__", version).replace("__PRECACHE__", JSON.stringify(urls)).replace("__SAVE_VERSION__", String(saveVersion)));
    },
  };
}
