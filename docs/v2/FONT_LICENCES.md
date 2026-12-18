---
title: FONT_LICENCES (font licence record)
type: note
status: draft
created: 2026-12-18
updated: 2026-12-18
---
# Font licence record

**Status: DRAFT record. Not legal advice and not owner-approved.** It records facts and where each came from. Evidence classes: **verified** (read from this repo, or fetched this session and named), **reported** (general knowledge of a platform or licence, not re-read this session), **not verified** (could not be reached or checked).

## 1. What production loads (verified)

`index.html` (lines 31-37) preconnects to `fonts.googleapis.com` and `fonts.gstatic.com` and loads one stylesheet:

`https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700&family=EB+Garamond:ital,wght@0,400;0,500;1,400&display=swap`

| Family | Weights requested | Used for | Referenced in |
|---|---|---|---|
| Cinzel | 500, 600, 700 | headings, numerals, labels | `src/style.css` (118 lines), canvas text in `src/client/render.ts`, `loop.ts`, `duelUI.ts`, `minimap.ts` |
| EB Garamond | 400, 500, italic 400 | body text | `src/style.css` (92 lines), canvas text in `render.ts` |

* No `@font-face` rule and no font file exists in the repo, and none has ever been committed (full history, verified by path listing).
* `lab.html` loads no web fonts. The `rpg/` prototype has its own Google Fonts link (Cinzel 500/700; EB Garamond 400/600/italic 400) and is not part of the production build.
* CSS fallbacks are mostly bare `serif` (one rule names Georgia).
* **Three repository docs say "system fonts only" (`REUSE.md`, `docs/v2/PHASE_0_5_VISUAL.md`, `docs/v2/ivpf/G14_READINESS.md`). That is wrong for production** and should be corrected by the owner's doc-owner (not changed by this record).

## 2. Licence records

Source: the `google/fonts` repository, files `ofl/cinzel/OFL.txt`, `ofl/ebgaramond/OFL.txt` and the matching `METADATA.pb`, fetched from raw.githubusercontent.com on 2026-12-18 (verified for that fetch; the repository's content can change later). SHA-256 prefixes of the fetched licence files: Cinzel `f2b3029aba64c378`, EB Garamond `0985066662eb755e`.

| | Cinzel | EB Garamond |
|---|---|---|
| Licence | SIL Open Font License 1.1 (OFL-1.1) | SIL Open Font License 1.1 (OFL-1.1) |
| Copyright line | "Copyright 2020 The Cinzel Project Authors (https://github.com/NDISCOVER/Cinzel)" | "Copyright 2017 The EB Garamond Project Authors (https://github.com/octaviopardo/EBGaramond12)" |
| Designer(s) per Google metadata | Natanael Gama | Georg Duffner, Octavio Pardo |
| Reserved Font Name declared | None in the copyright line (no "with Reserved Font Name" text) | None in the copyright line |
| Google Fonts upstream source | `github.com/googlefonts/Cinzel` | `github.com/octaviopardo/EBGaramond12` |
| Format served | variable font, weight axis 400-900 (Latin, Latin-ext) | variable fonts, weight axis 400-800 (several scripts) |

The Google Fonts web pages (fonts.google.com) and the OFL FAQ were **not reachable from this session (not verified)**; the licence is taken from the `google/fonts` repository files above.

## 3. What the OFL requires (reported summary of the licence text fetched above; not legal advice)

The licence text itself was fetched and is verified. The reading below is a plain-language summary and is not a legal opinion.

* **Permitted:** use, study, copy, merge, embed, modify, redistribute and (bundled with software) sell, commercial use included.
* **Conditions that attach to copying or redistributing the font files:** (1) the font may not be sold on its own; (2) the copyright notice and the OFL text must accompany every copy; (3) a Modified Version may not use a Reserved Font Name (none declared here); (4) the authors' names may not be used to promote a derivative without permission; (5) the fonts and any derivatives stay under the OFL (the game that merely uses them does not).
* **Linking (current setup):** the game does not host or ship the font files; the visitor's browser fetches them from Google. On the plain reading, the project is not redistributing the Font Software, so no notice file is *required* by the OFL. Recording the fonts (this file, and an entry in a future credits/notices file) is good practice and is what IVPF G16 expects.
* **Self-hosting:** shipping the `.woff2`/`.ttf` files in `dist/` is redistribution. Then the copyright line and the OFL text must ship with them (for example `OFL.txt` next to the files plus an entry in the notices file). Format conversion and subsetting of an OFL font is commonly done; whether a subset counts as a "Modified Version" matters only for Reserved Font Names, and none is declared (reported; consult the OFL FAQ before relying on this).
* The OFL does not restrict the game's own licence; it binds only the font files.

## 4. Privacy and network posture (reported; the Google Fonts privacy pages were not reachable, not verified)

* Every page load causes the visitor's browser to request the stylesheet from `fonts.googleapis.com` and font files from `fonts.gstatic.com`. As with any third-party request, the visitor's IP address, user agent and (depending on referrer policy) the page URL are visible to Google (reported). This is an extra third-party network request and a data flow to a third country for EU/UK visitors; it is relevant to any "no third-party requests" or consent posture. A 2022 German court decision treating this as a GDPR problem is reported from general knowledge and not re-checked here.
* `docs/v2/NETWORK_INVENTORY.md` does not list the two Google hosts at the time of writing (verified by search). It should, until the dependency is removed.
* Design option (no action taken): self-host both families (variable `.woff2`, Latin subset), add `@font-face` with `font-display: swap`, delete the two `<link>` tags, ship `OFL.txt` + notices. Trade-offs: removes the third-party request and the IP disclosure, makes first paint independent of Google, makes the font-load behaviour deterministic for tests and screenshots; adds roughly tens of KB of font payload to `dist/` (size not measured) and a notices obligation (section 3). The alternative design option is system serif stacks only, which would make the "system fonts only" docs true but loses the current look.

## 5. Offline and PWA implications (verified from the repo, plus reported browser behaviour)

* `public/manifest.webmanifest` exists (installable); there is **no service worker** (search of `src/`, `index.html`, `vite.config.ts`, `public/`), so the game is not offline-capable today and the fonts are not cached by the app. The browser's HTTP cache may keep them between visits (reported).
* Offline or when Google is blocked, `display=swap` shows the fallback serif; HTML text re-renders when fonts arrive, but **canvas text** (`render.ts`) uses whatever face is available at draw time, so labels can render in the fallback until the next redraw (reported browser behaviour; not tested here). Screenshots and automated visual tests that need fonts depend on network access to Google unless fonts are self-hosted.
* If a service worker or offline mode is ever added, cross-origin font files would need explicit runtime caching (opaque responses) or, more simply, self-hosting.

## 6. Open items (owner / lead)

1. Decide keep-linking vs self-host vs system fonts (design option, no change made here).
2. Add both families, with the copyright lines in section 2, to the future credits/notices file (IVPF G16).
3. Correct the three "system fonts only" statements; add the Google hosts to `NETWORK_INVENTORY.md`.
4. Re-verify the licence files from fonts.google.com or the upstream repositories once that host is reachable.
