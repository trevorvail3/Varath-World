import type { ChildProcess } from "node:child_process";
/** Stop a server spawned with `detached: true` together with everything it started (DEF-39: killing only the npx wrapper left `vite preview` alive and the tool never exited). */
export function stopServer(p: ChildProcess): void {
  try { if (p.pid) process.kill(-p.pid, "SIGTERM"); else p.kill("SIGTERM"); } catch { try { p.kill("SIGTERM"); } catch { /* already gone */ } }
}
