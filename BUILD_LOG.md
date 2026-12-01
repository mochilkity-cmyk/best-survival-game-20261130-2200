# BUILD_LOG — best-survival-game-20261130-2200 ("Emberwood")

Built 2026-12-01 05:05–05:35 WIB (session started after the 2026-11-30T22:00:00Z opening).
Deadline Wed 2 Dec 2026 05:00 WIB. Build-only: no git init, no repo, no push, no bundle, no kit check, no submit — parent does those after verifying.

## What was built

Entry at `~/workspace/makefun/entries/best-survival-game-20261130-2200/`:

- `main.ts` — Node 22, stdlib only. Copies `game/` + `screenshots/` to `/output`, writes `dossier.json` via `vendor/makefun-game.ts`.
- `vendor/makefun-game.ts` — kit copy, byte-identical (sha256 verified).
- `game/index.html`, `game/src/main.js` — boot + fixed 1/60 s loop, 5 screens (title, play, paused, game over, victory).
- `game/src/world.js` — rules: world gen, day/night cycle (110 s), gather (chop/mine/pick), craft/build (campfire, spike trap, lean-to, torch), eat/cook, hunger/starvation, shelter healing, wolves with circling + lunges, weather (rain, fireflies), particles/popups/toasts.
- `game/src/render.js` — all canvas art: ground, pond, pines, bushes, boulders, campfire glow, night lighting with light holes, rain, fireflies, HUD (health/hunger, day dial, inventory, build costs, objective).
- `game/src/input.js` — keyboard (WASD/arrows, Space/click axe, 1–4 build, Q eat/cook, P pause, M mute, R restart) + mouse.
- `game/src/audio.js` — WebAudio synthesized SFX, no audio files.
- `game/src/shots.js` — staged screenshot scenes with a real autopilot playing the real rules forward from a seeded world.
- `game/src/config.js`, `game/src/random.js` — tuning + seeded RNG (mulberry32).
- `screenshots/1-day.jpg` (cover), `2-night.jpg`, `3-build.jpg`, `4-dawn.jpg` — real renders in headless Chromium, 1280×720 JPEG q85 (47, 39, 55, 48 KiB).
- `LICENSE` (MIT + SPDX line), `README.md` (3 live make.fun badges, no shields.io), `.makefun/owner.json` (`{"wallet": "8pFyEMQmk8y4zAiuefwnKFEcwFbPPHu6KatX9cZZZ2tY"}`), `serve.ts` (dev server only), `shots.json`.

## Game concept

**Emberwood** — a top-down 2D survival game. You are Wren, the last ember-keeper of a whispering wood. Gather wood, stone and emberberries by day; spend them on a campfire (light + cooking), spike traps, a lean-to (heals) and torches; eat or cook to hold hunger up. At night, packs of gloomhounds circle the firelight and lunge through it — fire delays them, it never makes the night safe. Survive until the dawn of day 5 to win. Win/lose screens with stats; pause and mute included.

## Bugs found and fixed during testing

1. **Night lighting erased the world.** `drawNight` used `destination-out` on the main canvas, which would punch holes through the world, not just the darkness. Fixed: paint the night on an offscreen layer, cut the light holes there, then drawImage it.
2. **"×××" glitch text on trees/rocks.** Damaged/depleted nodes drew `'×'.repeat(...)` above them, which read as a rendering bug once many nodes were depleted. Fixed: depleted trees render as stumps, depleted rocks as rubble; partial damage shows as a small scar/crack, no text.
3. **Axe read as a floating white ball.** The axe head was a plain circle at the end of a thin handle. Fixed: thicker haft + wedge blade.
4. **Traps did nothing; campfires secretly hurt wolves.** The trap check in `stepWolves` was inverted (`s.kind !== 'trap'`), so campfires dealt trap damage and real traps were inert. Fixed the condition.
5. **Bite knockback was zero at point-blank range.** A wolf standing exactly on the player had no push direction, so it bit every 1.1 s forever. Fixed: fall back to pushing away from the campfire when the direction is degenerate.
6. **Nights were trivially safe.** Wolves only circled the fire repel radius and never closed in, so the autopilot won 5/5 seeds with 100 HP and 0 kills. Fixed: each wolf has a nerve timer (4–8 s of circling) then lunges through the firelight at 1.3× speed; food also tightened (bush regrow 45→120 s, bushes 16→12, hunger drain 0.55→0.65/s).
7. **Cover didn't show the campfire.** The player ended far from base after 40 s of gathering. Fixed: `returnToBase` walks the player back to the fire at the end of the day/dawn scenes; shelter/traps now build on a ring around the campfire so the base reads as one camp.
8. **Night shot had no wolves.** The defend autopilot killed both wolves before the frame. Fixed: a `watch` goal that stands at the fire and lets the pack circle/lunge in.
9. **Screenshots came out 1280×577.** Headless Chrome's default viewport is shorter than the window. Fixed: `Emulation.setDeviceMetricsOverride` 1280×720 before capture.

## Validation (all local; no server-side grade exists yet)

- **Gate self-check (`/tmp/gate-check-survival.mjs`, saved in goal hidden_files): 19 passed, 0 failed** — game/ 10 entries / 71,096 bytes, no symlinks, index.html 888 bytes; no http/fetch/bare/dynamic references in any reachable script; 4 screenshots, each ≤256 KiB, all 1280×720 JPEG; dossier 327,010 bytes (≤1.5 MiB), text 71,754 bytes, 4 images; vendor byte-identical; owner.json wallet correct; README carries 3 live badges; no secrets in source.
- **Determinism: two `main.ts` runs byte-identical** (`diff -r /tmp/out1 /tmp/out2`, no differences).
- **Live play-test (CDP, real keyboard events): PASS** — title → Enter → play; hunger ticks down (100→88 over the test); steered walking + Space gathers wood (6) and stone (4); Digit1 builds a campfire (wood 6→1, stone 4→1, structures [campfire]); zero console errors, zero exceptions.
- **Headless 5-day balance sim (real rules + autopilot, 5 seeds): 5/5 wins**, hp 100, kills 0–2, pelts 0–2 — winnable by a strong player, and nights are lethal if ignored: a passive player dies ~22 s into night 1; an active player (swinging) kills both wolves and takes 9 damage.
- **Screenshot staging is deterministic**: re-running the shot driver reproduces identical game states.
- **Title screen verified** by a screenshot: dusk sky, pines, how-to panel, no errors.

## Remaining blockers (for the parent)

1. **Transcript gate — biggest risk.** No transcript bundle exists for this build; none was fabricated. Parent must bundle the real recorded sessions before `check`/`submit` can pass (≥30% authored lines, ≥5 assistant turns, run record required, Muse `--muse-usage` rows where applicable). This build session started after the competition opened (2026-11-30T22:00:00Z), so the window rule is satisfied.
2. **No GitHub repo yet** — this directory is not a git repo. Parent must create the public repo (after the 2026-11-30T22:00:00Z opening), commit, set GitHub About website + `makefun` topic. README badges assume owner `mochilkity-cmyk` / repo `best-survival-game-20261130-2200` — update if the real repo name differs, or `repo_readme` fails.
3. **Not tested:** the server-side gate and the AI judge — there is no local grade for this bounty; gate + judge outcomes only surface after a real submission.
4. The win screen (day 5 dawn) was validated in the headless sim (screen=win on 5/5 seeds) but not reached in live browser play — reaching day 5 takes ~9 minutes of real play; the victory code path shares the panel renderer with the verified title/game-over screens.
