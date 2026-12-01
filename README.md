# Emberfall Isle II — Wildshore Survival

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/yorstann/survival-game-2/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/yorstann/survival-game-2/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

Shipwrecked at dawn on a wild island, Wren has six days and nights until
the rescue boat arrives — if the isle lets her live that long. Three
biomes share one island: a sunny meadow with a fishing pond, a dark
pinewood full of wolves, and the ember wastes where imps spit fire and
the Ashen Drake guards the beacon. Gather wood, stone, fibre, berries,
herbs and ember ore; craft axes, spears, rods and lanterns; cook meals
at the campfire; till farm plots and harvest pumpkins; trade fish and ore
with Old Maren at the south dock; and follow the seven-quest chain from
first light to the burning beacon.

## Play

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

- **Move** — WASD or arrow keys (Shift to sprint, costs stamina).
- **Gather / Fight** — click a tree, rock, bush — or a wolf. A spear hits
  hardest; a bow shoots from afar.
- **Fish** — equip the rod (craft it at a workbench), click the pond or sea.
- **Eat** — `E` eats the best food you carry. **Drink** — `F` from a
  waterskin, or `E` at the pond or sea.
- **Craft** — `C` opens the crafting panel (tools need a workbench nearby,
  food needs a campfire). `Q` switches to the Build tab.
- **Build** — `1` campfire, `2` shelter, `3` spear, `4` torch. Campfire
  light keeps wolves away; a shelter lets you sleep through the night.
- **Farm** — hoe the grass, plant seeds, water them (or wait for rain),
  harvest when they are ripe.
- **Trade** — `E` at Old Maren's hut on the south dock.
- **Win** — beat the Ashen Drake and light the beacon, or stay alive
  until dawn of day 7, when the rescue boat arrives.
- `H` help, `P` pause, `M` mute, `R` play again.

## What's in the game

- **3 biomes**: meadow, pinewood, ember wastes — plus beach, pond and dock.
- **5 enemy kinds**: ember wolf, ember imp (ranged fireballs), shore crab
  (armoured), night shade (fast, hunts in storms), and the Ashen Drake boss.
- **14 recipes** (tools, food, bandages, waterskins, arrows) and **7
  buildings** (campfire, workbench, shelter, palisade, torch post, farm
  plot, beacon).
- **Farming**: till, plant, water, harvest — pumpkins, wheat, berries.
- **Trader**: Old Maren buys fish, ore, hide and shells; sells seeds,
  meals, herbs, a lantern and a map to the Drake's lair.
- **7-quest chain** with a tracker, weather (clear, rain, storm, fog),
  day/night lighting with torch and lantern glow, particles (leaves,
  embers, rain, smoke, fireflies) and a live minimap.
- **Two ways to win**: light the beacon after the Drake falls, or survive
  to the rescue boat at dawn of day 7.

## Screenshots

The four screenshots in `screenshots/` are real renders of the game's own
code, staged by `game/src/shots.js` (`?shot=base|forest|night|feast&seed=11`).

## Entry

Built for the [make.fun best survival game bounty](https://make.fun/c/best-survival-game-20261130-2200)
(`best-survival-game-20261130-2200`). `main.ts` copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`. This is
the v2 entry: a richer, denser island than the v1 "Emberfall Isle", built
from scratch after its round-1 rank of 1,421 / 5,597.
