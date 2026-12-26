/**
 * tools/sw-harness.ts  (registry C0.4)
 * Guarded Chromium for service-worker tests. Everything goes through `launchGuarded` (net-guard,
 * D-060): non-loopback names do not resolve, every non-loopback request is recorded, and because
 * PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS is set BEFORE playwright loads, requests made by the
 * service worker itself are reported to the same context listeners, so a worker-originated off-origin
 * request is a violation like any other (exit code 3).
 * Run it inside a network namespace as docs/v2/AGENT_BRIEF.md says (unshare -rn with loopback up).
 */
process.env["PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS"] = "1";
const { chromium } = await import("playwright");
const { launchGuarded } = await import("./net-guard.ts");
import type { Browser, BrowserContext } from "playwright";

const CHROME = process.env["PW_CHROME"] ?? "/opt/pw-browsers/chromium";

export async function launchOfflineBrowser(vp = { width: 1100, height: 700 }): Promise<{ browser: Browser; context: BrowserContext }> {
  const browser = await launchGuarded(chromium, { executablePath: CHROME });
  const context = await browser.newContext({ viewport: vp, serviceWorkers: "allow" });
  return { browser, context };
}
