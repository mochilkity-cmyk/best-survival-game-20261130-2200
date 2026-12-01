[![best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/mochilkity-cmyk/best-survival-game-20261130-2200/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/mochilkity-cmyk/best-survival-game-20261130-2200/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

# Emberwood — Survive Five Nights

An entry for [make.fun](https://make.fun) competition **best-survival-game-20261130-2200**
([bounty page](https://make.fun/c/best-survival-game-20261130-2200)).

A complete 2D survival game, played in a desktop browser from static files
with no network requests. You are Wren, the last ember-keeper of a whispering
wood. Gather by day, build before dark, and hold the fire through five nights
while the gloomhounds hunt.

## Controls

- **Move:** WASD or arrow keys
- **Swing the axe:** click or Space — chop pines, crack boulders, pick berries, fight wolves
- **Build:** `1` Campfire (5 wood + 3 stone) · `2` Spike trap (3 wood + 2 stone) · `3` Lean-to (8 wood) · `4` Torch (2 wood)
- **Eat / cook:** `Q` — eats a berry or a meal; beside a campfire it cooks a berry into a meal
- **Pause:** `P` or Esc · **Mute:** `M` · **Restart:** `R` · **Start:** Enter or click

## What is in the game

- **A full survival loop** — chop wood, mine stone, pick emberberries; spend
  them on a campfire, traps, a shelter and torches; eat or cook to keep hunger
  up; hunger at zero drains health
- **A day/night rhythm that changes what is safe** — days are for gathering,
  nights bring packs of gloomhounds that grow each day; dawn sends them fleeing
- **Fire as the central trade-off** — a lit campfire repels wolves and lets you
  cook, but every log in the fire is a log not spent on traps or a shelter
- **Threats you can read** — wolves circle the firelight, hesitate at a carried
  torch, and die to the axe or to spike traps; slain wolves leave pelts
- **Weather and mood** — rain drifts in and out, fireflies rise at night, the
  sky cools from gold to deep blue, and the campfire's light pools on the grass
- **A win and a loss** — survive until the dawn of day 5 to win; fall to hunger
  or to the pack and the wood claims you
- **Synthesized sound** — chops, pickups, growls, fire and dawn chimes, all made
  in code with WebAudio; no audio files, no downloads

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open
http://localhost:8080). Everything the game loads is a file under `game/` or a
`data:` URI — it plays fully offline.

## Files

- `game/index.html` — the page; `game/src/main.js` — boot and the fixed-step loop
- `game/src/world.js` — rules: world generation, day/night, gathering, crafting, wolves, hunger
- `game/src/render.js` — all canvas art, lighting, weather and the HUD
- `game/src/input.js` — keyboard + mouse · `game/src/audio.js` — synthesized sound
- `game/src/shots.js` — staged screenshot scenes (a real autopilot playing the real rules)
- `game/src/config.js` — tuning · `game/src/random.js` — seeded RNG
- `main.ts` — Node 22, stdlib only: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` with the vendored make.fun library. Two runs write
  byte-identical output.
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
