# Varath RPG (working title) — *The Wolf in the Barrow*

A first-person open-world RPG in the browser, set in Varath. Three.js +
TypeScript + Vite. Every model, texture and sound is generated at boot: no
asset files.

> This folder lives inside Varath World only because no repo existed for it.
> It is **its own app** (own `package.json`, own build) and should move to its
> own repo. It reads canon from `../src/content`, which is the point: one
> source of truth for every Varath game.

## Run it

```bash
cd rpg
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build into rpg/dist
```

Desktop browser, mouse and keyboard. Press **Tab** in game for the controls.

## What is in the slice

- The Knuckle Hills south-east of Ironvale (~1 km²): Redmouth on the Redrun,
  Greyoak's edge, the warm ash, Hollin's Farm, the watchtower, the Kill-Cairn.
- The Hollow Barrows, built from Varath World's own canon floor plan, with the
  canon wolf/moon/crown lever puzzle, the Grave-Sentinel and the Barrow-King.
- Main quest *The Wolf in the Barrow* (canon: Maerwen and the first Pale
  tablet), three side quests, Lodge bounty contracts.
- Real-time combat (light/power attacks, block, bash, sneak attacks, bows,
  rites), use-based skills, levels, perks, loot from canon drop tables,
  lockpicking, shops, smithing, stealth, day/night, fast travel, saves.

## Layout

```
src/
  canon.ts          reads ../../src/content (items, monsters, lore, spells) and adapts it
  util.ts           seeded RNG, simplex noise, maths
  world/            layout (sites, roads, heights), terrain, collision, overworld, dungeon
  render/           procedural textures, models, sky and the day/night clock
  game/             game loop, player, actors + AI, combat, inventory, stats, content, audio
  ui/               HUD and every menu (plain DOM)
```

Canon rules: content that canon defines (items, monsters, drops, lore, spells,
the barrow) is **read, never copied or edited here**. Real-time tuning lives in
one place — `realtimeStats` in `game/actors.ts` and the damage formulas in
`game/game.ts`.
