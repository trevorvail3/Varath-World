/** R interface. STUB: Style D's skin re-scoped. Contract: makeUi(cfg) -> { css, vars?, fontStack } where css targets `.lab-ui[data-style="<cfg.id>"]`. */
import type { StyleDef } from "../types.ts";
import { css as dCss, vars as dVars } from "./d-ui.ts";
import type { RCfg } from "./r-cfg.ts";
export function makeUi(cfg: RCfg): StyleDef["ui"] { return { css: dCss.split('data-style="d"').join(`data-style="${cfg.id}"`), vars: dVars, fontStack: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" }; }
