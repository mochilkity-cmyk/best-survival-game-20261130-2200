// Emberwood — staged screenshot scenes behind ?shot=day|night|build|dawn.
// Each scene plays the real rules forward from a fresh seeded world for a
// fixed number of steps, steered by a simple autopilot (walk to the nearest
// thing it needs, swing the axe, build when it can afford it, stand by the
// fire at night), so every frame is what a short real game looks like and the
// same seed always gives the same frame. Nothing here is faked: the shots
// only drive the inputs a player could.

import { BUILD, DAY, PLAYER, RECIPES, STEP, WORLD } from './config.js';
import { canAfford, phaseOf, resetWorld, stepWorld, tryBuild } from './world.js';

const SAMPLE = STEP;
const SHOT_SEED = 20261130;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The nearest node of the given kinds that still has something to give. */
function nearestUseful(state, kinds) {
  let best = null;
  let bestD = Infinity;
  for (const n of state.nodes) {
    if (!kinds.includes(n.kind)) continue;
    if (n.kind === 'tree' && n.hits <= 0) continue;
    if (n.kind === 'rock' && n.hits <= 0) continue;
    if (n.kind === 'bush' && n.berries <= 0) continue;
    const d = dist(state.player.x, state.player.y, n.x, n.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

/** The nearest wolf, if any. */
function nearestWolf(state) {
  let best = null;
  let bestD = Infinity;
  for (const w of state.wolves) {
    const d = dist(state.player.x, state.player.y, w.x, w.y);
    if (d < bestD) { bestD = d; best = w; }
  }
  return best;
}

/**
 * One tick of the autopilot. `goal` picks what it is working toward:
 *  - 'gather': wood first, then stone, then berries, then build a campfire.
 *  - 'build': like gather, but keeps building traps and a shelter too.
 *  - 'defend': at night, stand by the fire and swing at the nearest wolf.
 *  - 'watch': at night, stand by the fire and let the wolves circle it —
 *    the frame that shows the threat without the fight ending first.
 * Returns the input object stepWorld expects.
 */
function autopilot(state, goal) {
  const p = state.player;
  const input = { mx: 0, my: 0, swing: false, build: null, eat: false };
  const fire = state.structures.find((s) => s.kind === 'campfire');
  if (goal === 'watch') {
    if (fire) {
      const d = dist(p.x, p.y, fire.x, fire.y);
      if (d > 60) {
        input.mx = (fire.x - p.x) / d;
        input.my = (fire.y - p.y) / d;
      }
    }
    return input;
  }
  const wolf = nearestWolf(state);
  if (wolf && dist(p.x, p.y, wolf.x, wolf.y) < PLAYER.reach + 40) {
    input.swing = true;
    return input;
  }
  if (state.phase === 'night' || goal === 'defend') {
    if (fire) {
      const d = dist(p.x, p.y, fire.x, fire.y);
      if (d > 70) {
        input.mx = (fire.x - p.x) / d;
        input.my = (fire.y - p.y) / d;
        return input;
      }
      if (wolf) {
        const wd = dist(p.x, p.y, wolf.x, wolf.y);
        if (wd < 220) {
          input.mx = (wolf.x - p.x) / wd;
          input.my = (wolf.y - p.y) / wd;
        }
      }
      return input;
    }
  }
  // Eat when hungry and food is on hand; cook beside the fire when possible.
  if (p.hunger < 55 && (state.inv.meal > 0 || state.inv.berry > 0)) input.eat = true;
  // Build in priority order once the wallet allows it. The shelter and the
  // traps go up beside the campfire, so the base reads as one little camp.
  if (!fire && canAfford(state, RECIPES.campfire)) {
    input.build = 'campfire';
    return input;
  }
  if (goal === 'build') {
    if (!state.structures.some((s) => s.kind === 'shelter') && canAfford(state, RECIPES.shelter)) {
      input.build = 'shelter';
      return input;
    }
    const traps = state.structures.filter((s) => s.kind === 'trap').length;
    if (traps < 2 && canAfford(state, RECIPES.trap)) {
      input.build = 'trap';
      return input;
    }
    if (state.inv.torch === 0 && canAfford(state, RECIPES.torch)) {
      input.build = 'torch';
      return input;
    }
  }
  // Otherwise walk to the nearest thing still needed.
  let target = null;
  if (state.inv.wood < 12) target = nearestUseful(state, ['tree']);
  if (!target && state.inv.stone < 6) target = nearestUseful(state, ['rock']);
  if (!target && state.inv.berry < 4) target = nearestUseful(state, ['bush']);
  if (!target) target = nearestUseful(state, ['tree', 'rock', 'bush']);
  if (!target) return input;
  const d = dist(p.x, p.y, target.x, target.y);
  const reach = target.kind === 'bush' ? PLAYER.reach + 10 : PLAYER.reach - 6;
  if (d > reach) {
    input.mx = (target.x - p.x) / d;
    input.my = (target.y - p.y) / d;
  } else {
    input.swing = true;
  }
  return input;
}

/** Walk the player back to the campfire and stand beside it, for the frame. */
function returnToBase(state, seconds) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (state.screen !== 'play') break;
    stepWorld(state, SAMPLE, autopilot(state, 'watch'));
  }
}

/** Run the real rules for `seconds`, steered by the autopilot. */
function playFor(state, seconds, goal) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (state.screen !== 'play') break;
    stepWorld(state, SAMPLE, autopilot(state, goal));
  }
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * Scenes: day (cover — a built campfire in daylight), night (wolves at the
 * fire), build (mid-chop beside a trap), dawn (morning after the first night).
 */
export function stageShot(name, state) {
  resetWorld(state, SHOT_SEED);
  state.screen = 'play';
  if (name === 'night') {
    // Gather and build through day one, then stand at the fire while the
    // pack closes in — the wolves circle the light instead of being fought.
    playFor(state, DAY.daySeconds + DAY.duskSeconds + 3, 'gather');
    playFor(state, 9, 'watch');
    return 'play';
  }
  if (name === 'build') {
    playFor(state, 26, 'build');
    // Walk to a fresh tree and start the chop so the frame catches the swing.
    const tree = nearestUseful(state, ['tree']);
    if (tree) {
      for (let i = 0; i < 240 && state.screen === 'play'; i += 1) {
        const d = dist(state.player.x, state.player.y, tree.x, tree.y);
        const input = { mx: 0, my: 0, swing: false, build: null, eat: false };
        if (d > PLAYER.reach - 8) {
          input.mx = (tree.x - state.player.x) / d;
          input.my = (tree.y - state.player.y) / d;
        } else {
          input.swing = true;
        }
        stepWorld(state, SAMPLE, input);
        if (tree.hits < tree.maxHits) break;
      }
    }
    return 'play';
  }
  if (name === 'dawn') {
    // Survive night one, then catch the dawn light on the little base.
    playFor(state, DAY.daySeconds + DAY.duskSeconds + DAY.nightSeconds + 4, 'defend');
    playFor(state, 6, 'build');
    returnToBase(state, 5);
    return 'play';
  }
  // day (default, the cover): a full morning of gathering and building,
  // ending back at the campfire with the whole little base in frame.
  playFor(state, 40, 'build');
  returnToBase(state, 6);
  return 'play';
}

/** What the ?shot= URL asked for, or null for a normal game. */
export function shotFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  return shot ? shot : null;
}
