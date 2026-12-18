/** R icons. STUB: delegates to Style D (extended ids fall back). Contract: makeIcon(cfg) -> icon(id: AnyIcon) square 16x16 canvas (base set + ICON_IDS_EXT). */
import type { StyleDef, IconId } from "../types.ts";
import { ICON_FALLBACK } from "../types.ts";
import { icon as dIcon } from "./d-icons.ts";
import type { RCfg } from "./r-cfg.ts";
export function makeIcon(_cfg: RCfg): StyleDef["icon"] { return (id) => dIcon(((ICON_FALLBACK as Record<string, IconId>)[id] ?? id) as IconId); }
