/**
 * src/client/art/provider.ts
 * --------------------------
 * Conversion Phase 1: the ArtProvider seam. The production renderer (render.ts) calls the active provider
 * at three thin hook points (objects/creatures/NPCs, the player, terrain chunk blits). Each hook hands the
 * provider the ORIGINAL drawing function (`legacy`) so a provider can always fall back to it.
 *
 *  - LegacyArtProvider (default): calls `legacy` and nothing else. Byte-for-byte the pre-seam behaviour.
 *  - SeamArtProvider (`?art=seam`): in Phase 1 a CLEARLY-LABELLED PASS-THROUGH. It counts calls (so tests
 *    can prove the seam is exercised) and then calls `legacy`. It draws nothing of its own. Phase 2 is where
 *    a provider may return its own art; until the owner authorises it, flag-on must render identically.
 *
 * Rollback: flag off (or `?art=legacy`) restores the original path with no state to unwind; `setArtMode`
 * switches at runtime. The provider is read once per frame by drawWorld, never cached across frames.
 */

import type { Appearance, Vec2, WorldObjectDef } from "../../core/types.ts";
import type { MonsterAttack, MountDress } from "../render.ts";
import type { GearLook } from "../gearLook.ts";
import type { Camera } from "../render.ts";
import { readPref } from "../storage.ts";
import { ART_KEY, resolveArtMode, type ArtMode } from "./flag.ts";

export type ArtFacing = "up" | "down" | "left" | "right";

/** Everything drawObject needs. One scratch instance is reused per frame by the renderer: no allocation. */
export interface ObjectDrawReq {
  g: CanvasRenderingContext2D;
  def: WorldObjectDef;
  available: boolean;
  px: number; py: number; now: number;
  moving: boolean;
  attack: MonsterAttack | undefined;
  flip: boolean; superior: boolean;
  facing: ArtFacing;
  respawnAt: number;
}

export interface PlayerDrawReq {
  g: CanvasRenderingContext2D;
  pos: Vec2; cam: Camera; now: number;
  look: Appearance | undefined;
  moving: boolean;
  action: import("../avatar.ts").AvatarAnim["action"] | undefined;
  gear: GearLook;
  facing: ArtFacing;
  mount: MountDress | undefined;
}

export interface TerrainBlitReq {
  g: CanvasRenderingContext2D;
  chunk: HTMLCanvasElement;
  sx: number; sy: number; sw: number; sh: number;
  dx: number; dy: number; dw: number; dh: number;
}

export interface ArtProvider {
  readonly id: ArtMode;
  drawObject(req: ObjectDrawReq, legacy: (r: ObjectDrawReq) => void): void;
  drawPlayer(req: PlayerDrawReq, legacy: (r: PlayerDrawReq) => void): void;
  blitTerrainChunk(req: TerrainBlitReq): void;
}

/** The original path. Delegates to the exact pre-seam code; adds nothing. */
export const LegacyArtProvider: ArtProvider = {
  id: "legacy",
  drawObject(req, legacy) { legacy(req); },
  drawPlayer(req, legacy) { legacy(req); },
  blitTerrainChunk(r) { r.g.drawImage(r.chunk, r.sx, r.sy, r.sw, r.sh, r.dx, r.dy, r.dw, r.dh); },
};

/** Per-hook call counters for the seam provider (tests and the equivalence tool read these). */
export const seamStats = { object: 0, player: 0, terrain: 0 };

/** PHASE 1 PASS-THROUGH: counts, then runs the original. Draws no art of its own. */
export const SeamArtProvider: ArtProvider = {
  id: "seam",
  drawObject(req, legacy) { seamStats.object++; legacy(req); },
  drawPlayer(req, legacy) { seamStats.player++; legacy(req); },
  blitTerrainChunk(r) { seamStats.terrain++; r.g.drawImage(r.chunk, r.sx, r.sy, r.sw, r.sh, r.dx, r.dy, r.dw, r.dh); },
};

let mode: ArtMode | null = null;

function initialMode(): ArtMode {
  const search = typeof location !== "undefined" ? location.search : "";
  return resolveArtMode(search, readPref(ART_KEY));
}

/** The provider for this frame. Resolved lazily from the query string / storage, default legacy. */
export function activeArt(): ArtProvider {
  if (mode === null) mode = initialMode();
  return mode === "seam" ? SeamArtProvider : LegacyArtProvider;
}

export function getArtMode(): ArtMode {
  if (mode === null) mode = initialMode();
  return mode;
}

/** Runtime switch (rollback and tests). Does not persist; storage is the device's choice. */
export function setArtMode(m: ArtMode): void { mode = m; }

/** Forget the resolved mode so the next frame re-reads the query string / storage (tests). */
export function resetArtMode(): void { mode = null; }
