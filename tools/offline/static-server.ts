/**
 * tools/offline/static-server.ts
 * A tiny static file server on 127.0.0.1 for the offline harnesses (no dependency, loopback only).
 * It counts every request it answers, so a test can prove a cold start touched the server 0 times,
 * and its root directory can be swapped to simulate "version 2 deployed".
 */
import { createServer, type Server } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import type { AddressInfo } from "node:net";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png",
  ".woff2": "font/woff2", ".txt": "text/plain",
};

export interface StaticServer {
  url: string;
  port: number;
  /** Paths answered since the last reset. */
  hits: string[];
  resetHits(): void;
  setRoot(dir: string): void;
  close(): Promise<void>;
}

export async function startStatic(root: string, opts: { extraHeaders?: Record<string, string> } = {}): Promise<StaticServer> {
  let dir = root;
  const hits: string[] = [];
  const srv: Server = createServer((req, res) => {
    const u = new URL(req.url ?? "/", "http://x");
    hits.push(u.pathname);
    let p = normalize(join(dir, decodeURIComponent(u.pathname)));
    if (!p.startsWith(normalize(dir))) { res.writeHead(403).end(); return; }
    if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html");
    if (!existsSync(p)) { res.writeHead(404).end("not found"); return; }
    res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream", "cache-control": "no-store", ...(opts.extraHeaders ?? {}) });
    res.end(readFileSync(p));
  });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
  const port = (srv.address() as AddressInfo).port;
  return {
    url: `http://127.0.0.1:${port}`, port, hits,
    resetHits: () => { hits.length = 0; },
    setRoot: (d) => { dir = d; },
    close: () => new Promise((r) => srv.close(() => r())),
  };
}
