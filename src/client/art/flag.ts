/**
 * src/client/art/flag.ts
 * ----------------------
 * Conversion Phase 1: the art-seam feature flag. Pure (no DOM, no globals), so it is unit-tested
 * headlessly (`sims/artseam.ts`).
 *
 *   ?art=seam      route sprite / tile drawing through the SeamArtProvider (a pass-through in Phase 1)
 *   ?art=legacy    force the original path, overriding a stored value (also `off`, `0`)
 *   localStorage["varath-art"] = "seam"   the same, remembered on this device
 *
 * Default is "legacy" (the original code path, unchanged). Anything unrecognised is "legacy": a typo can
 * never switch a player onto the new path. The query string wins over storage so `?art=legacy` is always
 * an escape hatch. Nothing in a save, the core or the server reads this.
 */

export type ArtMode = "legacy" | "seam";
export const ART_KEY = "varath-art";
export const ART_PARAM = "art";

function parse(v: string | null | undefined): ArtMode | null {
  if (v == null) return null;
  const s = v.trim().toLowerCase();
  if (s === "seam") return "seam";
  if (s === "legacy" || s === "off" || s === "0" || s === "") return "legacy";
  return "legacy"; // unknown value: fail closed to the original path
}

/** Resolve the mode from a query string (`location.search`) and a stored value. Never throws. */
export function resolveArtMode(search: string | null | undefined, stored: string | null | undefined): ArtMode {
  let q: string | null = null;
  try { q = new URLSearchParams(search ?? "").get(ART_PARAM); } catch { /* malformed: ignore */ }
  const fromQuery = parse(q);
  if (fromQuery !== null) return fromQuery;
  return parse(stored) ?? "legacy";
}
