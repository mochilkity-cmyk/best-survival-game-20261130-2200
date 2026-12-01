// Emberwood — the world and its rules. World generation, the day/night cycle,
// gathering, crafting, building, wolves, hunger and health, weather, particles
// and floating text all live here. Rendering only reads this state; it never
// changes it. `step(dt, input)` is the one function that moves the game.

import { BUILD, DAY, FOOD, GATHER, PLAYER, RECIPES, WEATHER, WOLF, WORLD, WORLD_GEN } from './config.js';
import { mulberry32, randInt, randRange } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export const EVENT_OVER = 1;
export const EVENT_WIN = 2;

const KIND_TREE = 'tree';
const KIND_BUSH = 'bush';
const KIND_ROCK = 'rock';
const KIND_FLOWER = 'flower';
const KIND_TUFT = 'tuft';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A fresh, empty state object; `reset(seed)` fills it in. */
export function createWorld() {
  return {
    seed: 1,
    rng: mulberry32(1),
    time: 0, // seconds since the run started
    day: 1,
    dayTime: 0, // seconds into the current day/night cycle
    phase: 'day', // day | dusk | night | dawn
    phaseT: 0, // 0..1 progress inside the phase
    screen: SCREEN_TITLE,
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2, facing: 1,
      health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
      swing: 0, swingArc: 0, hurtFlash: 0, moving: false,
    },
    // Inventory: what the player carries. Pelts are trophies from slain wolves.
    inv: { wood: 0, stone: 0, berry: 0, meal: 0, torch: 0, pelt: 0 },
    nodes: [], // trees, bushes, rocks, flowers, tufts
    structures: [], // campfires, traps, shelters the player built
    wolves: [],
    particles: [],
    popups: [], // floating "+3 wood" texts
    toasts: [], // short messages at the top of the screen
    rain: false,
    rainAmount: 0, // 0..1, eases in and out so rain never pops
    wolvesSpawnedTonight: 0,
    wolvesKilled: 0,
    gathered: 0,
    built: 0,
    kills: 0,
    over: false,
    won: false,
    stats: { gathered: 0, built: 0, kills: 0, days: 0 },
    message: '',
    messageT: 0,
  };
}

/** Scatter the world's trees, bushes, rocks and flowers around the pond. */
function generateNodes(state) {
  const rng = state.rng;
  const pond = WORLD_GEN.pond;
  const nodes = [];
  const farFromPond = (x, y, pad) =>
    dist(x, y, pond.x, pond.y) > Math.max(pond.rx, pond.ry) + pad;
  const farFromSpawn = (x, y) => dist(x, y, WORLD.width / 2, WORLD.height / 2) > 130;
  function spot(pad) {
    for (let tries = 0; tries < 40; tries += 1) {
      const x = randRange(rng, 70, WORLD.width - 70);
      const y = randRange(rng, 70, WORLD.height - 70);
      if (farFromPond(x, y, pad) && farFromSpawn(x, y)) return { x, y };
    }
    return { x: 200, y: 200 };
  }
  for (let i = 0; i < WORLD_GEN.trees; i += 1) {
    const p = spot(30);
    nodes.push({ kind: KIND_TREE, x: p.x, y: p.y, hits: GATHER.treeHits, maxHits: GATHER.treeHits, sway: rng() * Math.PI * 2, size: randRange(rng, 0.85, 1.2) });
  }
  for (let i = 0; i < WORLD_GEN.bushes; i += 1) {
    const p = spot(20);
    nodes.push({ kind: KIND_BUSH, x: p.x, y: p.y, berries: GATHER.bushBerries, regrow: 0, size: randRange(rng, 0.9, 1.15) });
  }
  for (let i = 0; i < WORLD_GEN.rocks; i += 1) {
    const p = spot(20);
    nodes.push({ kind: KIND_ROCK, x: p.x, y: p.y, hits: GATHER.rockHits, maxHits: GATHER.rockHits, size: randRange(rng, 0.8, 1.25) });
  }
  for (let i = 0; i < WORLD_GEN.flowers; i += 1) {
    const p = spot(0);
    nodes.push({ kind: KIND_FLOWER, x: p.x, y: p.y, hue: randInt(rng, 0, 2), size: randRange(rng, 0.8, 1.2) });
  }
  for (let i = 0; i < WORLD_GEN.grassTufts; i += 1) {
    const p = spot(0);
    nodes.push({ kind: KIND_TUFT, x: p.x, y: p.y, size: randRange(rng, 0.7, 1.3) });
  }
  return nodes;
}

/** (Re)start the run with a fixed seed. A seed of 0 means "roll one". */
export function resetWorld(state, seed) {
  const fresh = createWorld();
  Object.assign(state, fresh);
  state.seed = seed === 0 ? (Math.random() * 0xffffffff) >>> 0 : seed >>> 0;
  state.rng = mulberry32(state.seed);
  state.nodes = generateNodes(state);
  state.screen = SCREEN_TITLE;
  return state;
}

/** Which part of the cycle we are in, and how far through it. */
export function phaseOf(dayTime) {
  if (dayTime < DAY.daySeconds) return { phase: 'day', t: dayTime / DAY.daySeconds };
  if (dayTime < DAY.daySeconds + DAY.duskSeconds) return { phase: 'dusk', t: (dayTime - DAY.daySeconds) / DAY.duskSeconds };
  if (dayTime < DAY.daySeconds + DAY.duskSeconds + DAY.nightSeconds) return { phase: 'night', t: (dayTime - DAY.daySeconds - DAY.duskSeconds) / DAY.nightSeconds };
  return { phase: 'dawn', t: (dayTime - DAY.daySeconds - DAY.duskSeconds - DAY.nightSeconds) / DAY.dawnSeconds };
}

/** Daylight level 0..1: 1 at noon, ~0.12 at midnight. Drives the renderer's sky. */
export function daylight(state) {
  if (state.phase === 'day') return 1 - 0.25 * Math.sin(state.phaseT * Math.PI);
  if (state.phase === 'dusk') return 0.75 - 0.6 * state.phaseT;
  if (state.phase === 'night') return 0.12;
  return 0.15 + 0.85 * state.phaseT;
}

export function nearFire(state) {
  for (const s of state.structures) {
    if (s.kind === 'campfire' && dist(state.player.x, state.player.y, s.x, s.y) < BUILD.campfireCookRadius) return s;
  }
  return null;
}
function nearShelter(state) {
  for (const s of state.structures) {
    if (s.kind === 'shelter' && dist(state.player.x, state.player.y, s.x, s.y) < BUILD.shelterRadius) return s;
  }
  return null;
}

export function canAfford(state, recipe) {
  return state.inv.wood >= recipe.wood && state.inv.stone >= recipe.stone;
}

function toast(state, text) {
  state.toasts.push({ text, t: 0, life: 3.2 });
  if (state.toasts.length > 3) state.toasts.shift();
}
function popup(state, x, y, text, color) {
  state.popups.push({ x, y, text, color: color || '#ffe9a8', t: 0, life: 1.1 });
}
function burst(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = state.rng() * Math.PI * 2;
    const v = randRange(state.rng, speed * 0.4, speed);
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, t: 0, life: randRange(state.rng, 0.35, 0.8), color, size: randRange(state.rng, 2, 4.5) });
  }
}

/** The nearest gatherable node within `reach` of the player, if any. */
function nearestNode(state, kinds) {
  let best = null;
  let bestD = Infinity;
  for (const n of state.nodes) {
    if (!kinds.includes(n.kind)) continue;
    if (n.kind === KIND_TREE && n.hits <= 0) continue;
    if (n.kind === KIND_ROCK && n.hits <= 0) continue;
    if (n.kind === KIND_BUSH && n.berries <= 0) continue;
    const d = dist(state.player.x, state.player.y, n.x, n.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return bestD < PLAYER.reach + 26 ? best : null;
}

/** One axe swing: hits a wolf first, else chops / mines / picks the node in front. */
function swingAxe(state) {
  const p = state.player;
  p.swing = PLAYER.swingSeconds;
  p.swingArc = 0.0001;
  // Wolves first: the swing is the player's only defence.
  let wolf = null;
  let wolfD = Infinity;
  for (const w of state.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d < wolfD) { wolfD = d; wolf = w; }
  }
  if (wolf && wolfD < PLAYER.reach + WOLF.radius) {
    wolf.health -= PLAYER.damage;
    wolf.flash = 0.15;
    wolf.x += ((wolf.x - p.x) / (wolfD || 1)) * 14;
    wolf.y += ((wolf.y - p.y) / (wolfD || 1)) * 14;
    burst(state, wolf.x, wolf.y, '#ffb347', 8, 90);
    popup(state, wolf.x, wolf.y - 20, `-${PLAYER.damage}`, '#ff9d5c');
    if (wolf.health <= 0) {
      state.inv.pelt += WOLF.peltDrop;
      state.kills += 1;
      state.stats.kills += 1;
      popup(state, wolf.x, wolf.y - 34, `+${WOLF.peltDrop} pelt`, '#d8b4fe');
      toast(state, 'Gloomhound driven off — +1 pelt');
    }
    return 'hit';
  }
  const node = nearestNode(state, [KIND_TREE, KIND_ROCK, KIND_BUSH]);
  if (!node) return 'miss';
  if (node.kind === KIND_TREE) {
    node.hits -= 1;
    burst(state, node.x, node.y - 10, '#7ec850', 7, 70);
    if (node.hits <= 0) {
      state.inv.wood += GATHER.treeWood;
      state.gathered += 1;
      state.stats.gathered += 1;
      popup(state, node.x, node.y - 34, `+${GATHER.treeWood} wood`, '#ffd166');
      toast(state, `Chopped a pine — +${GATHER.treeWood} wood`);
    } else {
      popup(state, node.x, node.y - 30, 'chop', '#cfe8b0');
    }
    return 'chop';
  }
  if (node.kind === KIND_ROCK) {
    node.hits -= 1;
    burst(state, node.x, node.y - 6, '#b8c4cc', 6, 70);
    if (node.hits <= 0) {
      state.inv.stone += GATHER.rockStone;
      state.gathered += 1;
      state.stats.gathered += 1;
      popup(state, node.x, node.y - 30, `+${GATHER.rockStone} stone`, '#dfe9f2');
      toast(state, `Cracked a boulder — +${GATHER.rockStone} stone`);
    } else {
      popup(state, node.x, node.y - 26, 'crack', '#dfe9f2');
    }
    return 'mine';
  }
  // Bush: berries come off in one pick.
  state.inv.berry += node.berries;
  popup(state, node.x, node.y - 28, `+${node.berries} berries`, '#ff7b9c');
  toast(state, `Picked ${node.berries} emberberries`);
  node.berries = 0;
  node.regrow = GATHER.bushRegrowSeconds;
  state.gathered += 1;
  state.stats.gathered += 1;
  return 'pick';
}

/** Build `kind` at the player's feet, paying its recipe. Returns true on success. */
export function tryBuild(state, kind) {
  const recipe = RECIPES[kind];
  if (!recipe || !canAfford(state, recipe)) {
    if (recipe) toast(state, `Need ${recipe.wood} wood${recipe.stone ? ` + ${recipe.stone} stone` : ''} for a ${recipe.label}`);
    return false;
  }
  const p = state.player;
  const offset = kind === 'torch' ? 0 : 44;
  let x = clamp(p.x + p.facing * offset, 50, WORLD.width - 50);
  let y = clamp(p.y + 26, 50, WORLD.height - 50);
  if (kind === 'torch') {
    state.inv.torch += 1;
    state.built += 1;
    state.stats.built += 1;
    toast(state, 'Torch lit — wolves keep their distance');
    burst(state, p.x, p.y - 10, '#ffb347', 10, 60);
    return true;
  }
  // A camp is one place: shelter and traps go up on a ring around the fire,
  // so the base reads as a camp instead of scattered planks.
  const fire = state.structures.find((s) => s.kind === 'campfire');
  if (fire) {
    const placed = state.structures.filter((s) => s.kind !== 'campfire').length;
    const angle = placed * 2.1 + 0.6;
    x = clamp(fire.x + Math.cos(angle) * 95, 50, WORLD.width - 50);
    y = clamp(fire.y + Math.sin(angle) * 70, 50, WORLD.height - 50);
  }
  state.inv.wood -= recipe.wood;
  state.inv.stone -= recipe.stone;
  state.structures.push({ kind, x, y, t: 0, hp: kind === 'trap' ? 3 : Infinity });
  state.built += 1;
  state.stats.built += 1;
  burst(state, x, y, '#ffd166', 12, 80);
  if (kind === 'campfire') toast(state, 'Campfire built — its light holds the night back. Press Q near it to cook.');
  else if (kind === 'trap') toast(state, 'Spike trap set — wolves will regret it');
  else toast(state, 'Lean-to raised — rest beside it to heal');
  return true;
}

/** Eat a berry, or cook one into a meal beside a campfire. */
export function tryEatOrCook(state) {
  const fire = nearFire(state);
  if (fire && state.inv.berry > 0) {
    state.inv.berry -= 1;
    state.inv.meal += 1;
    popup(state, state.player.x, state.player.y - 30, '+1 cooked meal', '#ffb347');
    toast(state, 'Cooked an emberberry meal (+38 hunger)');
    return 'cook';
  }
  if (state.inv.meal > 0) {
    state.inv.meal -= 1;
    state.player.hunger = clamp(state.player.hunger + FOOD.mealHunger, 0, PLAYER.maxHunger);
    state.player.health = clamp(state.player.health + FOOD.mealHealth, 0, PLAYER.maxHealth);
    popup(state, state.player.x, state.player.y - 30, `+${FOOD.mealHunger} hunger`, '#ffd166');
    return 'eat-meal';
  }
  if (state.inv.berry > 0) {
    state.inv.berry -= 1;
    state.player.hunger = clamp(state.player.hunger + FOOD.berryHunger, 0, PLAYER.maxHunger);
    popup(state, state.player.x, state.player.y - 30, `+${FOOD.berryHunger} hunger`, '#ff7b9c');
    return 'eat-berry';
  }
  toast(state, 'Nothing to eat — pick emberberries from the bushes');
  return 'none';
}

/** Spawn tonight's pack at the world's dark edges. */
function spawnWolves(state) {
  const count = WOLF.packBase + (state.day - 1) * WOLF.packPerDay;
  state.wolvesSpawnedTonight = count;
  for (let i = 0; i < count; i += 1) {
    const angle = state.rng() * Math.PI * 2;
    const cx = WORLD.width / 2 + Math.cos(angle) * (WORLD.width / 2 - 60);
    const cy = WORLD.height / 2 + Math.sin(angle) * (WORLD.height / 2 - 60);
    state.wolves.push({
      x: clamp(cx, 40, WORLD.width - 40), y: clamp(cy, 40, WORLD.height - 40),
      health: WOLF.health, flash: 0, bite: 0, speed: WOLF.speed * randRange(state.rng, 0.9, 1.1),
      phase: state.rng() * Math.PI * 2, trapped: 0,
      // Nerve: seconds of circling before the wolf works up the courage to
      // lunge straight through the firelight at the player.
      nerve: randRange(state.rng, 4, 8), lunging: 0,
    });
  }
  toast(state, `Night ${state.day} — ${count} gloomhounds stir in the dark`);
}

function stepWolves(state, dt) {
  const p = state.player;
  for (const w of state.wolves) {
    if (w.flash > 0) w.flash -= dt;
    if (w.bite > 0) w.bite -= dt;
    if (w.trapped > 0) { w.trapped -= dt; continue; }
    const d = dist(w.x, w.y, p.x, p.y);
    // A wolf that has circled long enough works up its nerve and lunges
    // straight through the firelight — fire delays the pack, it never
    // makes the night safe on its own.
    if (w.lunging > 0) {
      w.lunging -= dt;
      if (w.lunging <= 0) w.nerve = randRange(state.rng, 4, 8);
    } else {
      w.nerve -= dt;
      if (w.nerve <= 0) w.lunging = 2.5;
    }
    const lunging = w.lunging > 0;
    // A lit campfire repels wolves: they circle it instead of charging through.
    let repel = null;
    if (!lunging) {
      for (const s of state.structures) {
        if (s.kind !== 'campfire') continue;
        const fd = dist(w.x, w.y, s.x, s.y);
        if (fd < BUILD.fireRepelRadius) { repel = s; break; }
      }
    }
    let tx = p.x;
    let ty = p.y;
    if (repel) {
      const away = Math.atan2(w.y - repel.y, w.x - repel.x);
      tx = w.x + Math.cos(away) * 60;
      ty = w.y + Math.sin(away) * 60;
    } else if (state.inv.torch > 0 && d < 150) {
      // A carried torch makes the player a harder target: wolves hesitate.
      const away = Math.atan2(w.y - p.y, w.x - p.x);
      tx = w.x + Math.cos(away) * 40;
      ty = w.y + Math.sin(away) * 40;
    }
    const dd = dist(w.x, w.y, tx, ty) || 1;
    const step = Math.min(w.speed * (lunging ? 1.3 : 1) * dt, dd);
    w.x += ((tx - w.x) / dd) * step;
    w.y += ((ty - w.y) / dd) * step;
    w.x = clamp(w.x, 20, WORLD.width - 20);
    w.y = clamp(w.y, 20, WORLD.height - 20);
    // Spike traps bite back.
    for (const s of state.structures) {
      if (s.kind === 'trap' && s.hp > 0 && dist(w.x, w.y, s.x, s.y) < BUILD.trapRadius) {
        w.health -= BUILD.trapDamage;
        w.flash = 0.15;
        s.hp -= 1;
        burst(state, w.x, w.y, '#ff6b6b', 8, 90);
        popup(state, w.x, w.y - 20, `-${BUILD.trapDamage}`, '#ff6b6b');
        if (s.hp <= 0) toast(state, 'A spike trap broke under a wolf');
        if (w.health <= 0) {
          state.inv.pelt += WOLF.peltDrop;
          state.kills += 1;
          state.stats.kills += 1;
          toast(state, 'A trap caught a gloomhound — +1 pelt');
        }
        break;
      }
    }
    // Bite when close enough.
    if (dist(w.x, w.y, p.x, p.y) < WOLF.biteRange + PLAYER.radius && w.bite <= 0) {
      w.bite = WOLF.biteCooldown;
      p.health -= WOLF.biteDamage;
      p.hurtFlash = 0.4;
      burst(state, p.x, p.y, '#ff6b6b', 10, 110);
      popup(state, p.x, p.y - 30, `-${WOLF.biteDamage}`, '#ff6b6b');
      // The bite throws the wolf back out of the firelight — it has to close
      // in again before it can bite twice, so a fight reads as a fight.
      // (A wolf standing exactly on the player has no push direction, so it
      // is shoved away from the fire instead.)
      let bd = dist(w.x, w.y, p.x, p.y);
      let pushX = (w.x - p.x) / (bd || 1);
      let pushY = (w.y - p.y) / (bd || 1);
      if (bd < 5) {
        const fire = state.structures.find((s) => s.kind === 'campfire');
        if (fire) {
          const fd = dist(w.x, w.y, fire.x, fire.y) || 1;
          pushX = (w.x - fire.x) / fd;
          pushY = (w.y - fire.y) / fd;
        } else {
          pushX = 0.7;
          pushY = 0.7;
        }
      }
      w.x = clamp(w.x + pushX * 48, 20, WORLD.width - 20);
      w.y = clamp(w.y + pushY * 48, 20, WORLD.height - 20);
      if (p.health <= 0) {
        p.health = 0;
        state.screen = SCREEN_OVER;
        state.over = true;
      }
    }
  }
  state.wolves = state.wolves.filter((w) => w.health > 0);
}

/** Advance the world by `dt` seconds. `input` is {mx, my, swing, build, eat} — see input.js. */
export function stepWorld(state, dt, input) {
  if (state.screen !== SCREEN_PLAY) return 0;
  state.time += dt;
  state.dayTime += dt;
  if (state.dayTime >= DAY.cycleSeconds) {
    state.dayTime -= DAY.cycleSeconds;
    state.day += 1;
    state.stats.days = state.day - 1;
    if (state.day > DAY.daysToWin) {
      state.screen = SCREEN_WIN;
      state.won = true;
      return EVENT_WIN;
    }
    toast(state, `Day ${state.day} — the wood wakes up again`);
  }
  const ph = phaseOf(state.dayTime);
  const wasNight = state.phase === 'night';
  state.phase = ph.phase;
  state.phaseT = ph.t;
  if (state.phase === 'night' && !wasNight) spawnWolves(state);
  if (state.phase === 'dawn') {
    // Dawn sends the pack fleeing back into the dark.
    if (state.wolves.length > 0) toast(state, 'Dawn breaks — the gloomhounds melt away');
    state.wolves = [];
  }

  // Weather: rain drifts in and out on its own schedule.
  if (state.rain) {
    if (state.rng() < WEATHER.rainStopPerSecond * dt) state.rain = false;
  } else if (state.rng() < WEATHER.rainStartPerSecond * dt) {
    state.rain = true;
    toast(state, 'Rain moves in — the fire burns a little lower');
  }
  state.rainAmount = clamp(state.rainAmount + (state.rain ? dt * 0.5 : -dt * 0.5), 0, 1);

  // Movement.
  const p = state.player;
  const len = Math.hypot(input.mx, input.my) || 1;
  const nx = input.mx / len;
  const ny = input.my / len;
  p.moving = input.mx !== 0 || input.my !== 0;
  if (p.moving) {
    p.x = clamp(p.x + nx * PLAYER.speed * dt, 24, WORLD.width - 24);
    p.y = clamp(p.y + ny * PLAYER.speed * dt, 24, WORLD.height - 24);
    if (Math.abs(input.mx) > 0.1) p.facing = input.mx > 0 ? 1 : -1;
  }
  if (p.swing > 0) p.swing -= dt;
  if (p.swingArc > 0) p.swingArc += dt * 6;
  if (p.hurtFlash > 0) p.hurtFlash -= dt;
  if (input.swing && p.swing <= 0) swingAxe(state);
  if (input.build) tryBuild(state, input.build);
  if (input.eat) tryEatOrCook(state);

  // Hunger, starvation, shelter rest.
  p.hunger = clamp(p.hunger - PLAYER.hungerDrain * dt, 0, PLAYER.maxHunger);
  if (p.hunger <= 0) {
    p.health -= PLAYER.starveDrain * dt;
    if (p.health <= 0) {
      p.health = 0;
      state.screen = SCREEN_OVER;
      state.over = true;
      return EVENT_OVER;
    }
  }
  if (nearShelter(state) && p.health < PLAYER.maxHealth) {
    p.health = clamp(p.health + PLAYER.shelterHeal * dt, 0, PLAYER.maxHealth);
  }

  // Bushes regrow their berries.
  for (const n of state.nodes) {
    if (n.kind === KIND_BUSH && n.berries === 0) {
      n.regrow -= dt;
      if (n.regrow <= 0) n.berries = GATHER.bushBerries;
    }
  }
  // Campfires flicker and burn down slowly in the rain.
  for (const s of state.structures) {
    s.t += dt;
    if (s.kind === 'campfire') s.flicker = 0.75 + state.rng() * 0.5;
  }
  state.structures = state.structures.filter((s) => !(s.kind === 'trap' && s.hp <= 0));

  stepWolves(state, dt);

  // Particles and popups age out.
  for (const pt of state.particles) {
    pt.t += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 60 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.t < pt.life);
  for (const pp of state.popups) pp.t += dt;
  state.popups = state.popups.filter((pp) => pp.t < pp.life);
  for (const t of state.toasts) t.t += dt;
  state.toasts = state.toasts.filter((t) => t.t < t.life);

  if (state.over) return EVENT_OVER;
  if (state.won) return EVENT_WIN;
  return 0;
}

/** What the HUD's objective line says right now. */
export function objectiveText(state) {
  if (state.day === 1 && state.built === 0 && state.phase === 'day') {
    return 'Gather wood + stone, then press 1 to build a campfire before night';
  }
  if (state.phase === 'night') return 'Night — stay by the fire, axe ready';
  if (state.day < DAY.daysToWin) return `Survive until dawn of day ${DAY.daysToWin} — day ${state.day} of ${DAY.daysToWin}`;
  return 'One more dawn and the wood is yours';
}
