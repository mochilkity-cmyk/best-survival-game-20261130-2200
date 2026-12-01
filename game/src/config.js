// Emberwood — tuning constants. One place for every number the rules use,
// so balancing the game never means hunting through the world code.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 185,
  maxHealth: 100,
  maxHunger: 100,
  // Hunger drains this much per second; at 0 hunger, health drains instead.
  hungerDrain: 0.65,
  starveDrain: 2.2,
  // Axe swing: reach, damage, seconds between swings.
  reach: 62,
  damage: 14,
  swingSeconds: 0.38,
  // Health slowly returns while resting beside a shelter.
  shelterHeal: 2.5,
};

export const DAY = {
  // One full day/night cycle, in seconds. Day is for gathering, night is for danger.
  cycleSeconds: 110,
  daySeconds: 62,
  duskSeconds: 10,
  nightSeconds: 30,
  dawnSeconds: 8,
  daysToWin: 5,
};

export const GATHER = {
  treeHits: 3,
  treeWood: 3,
  rockHits: 3,
  rockStone: 2,
  bushBerries: 2,
  // Seconds a berry bush needs to grow new berries.
  bushRegrowSeconds: 120,
};

// What each build costs, and what it does. Costs are the game's central trade-off:
// every log spent on a wall is a log not spent on a fire or a torch.
export const RECIPES = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', hint: 'light + cook (Q)' },
  trap: { wood: 3, stone: 2, label: 'Spike trap', hint: 'hurts wolves' },
  shelter: { wood: 8, stone: 0, label: 'Lean-to', hint: 'heals nearby' },
  torch: { wood: 2, stone: 0, label: 'Torch', hint: 'carry light' },
};
export const BUILD = {
  campfireLight: 210,
  campfireCookRadius: 90,
  torchLight: 130,
  trapDamage: 25,
  trapRadius: 22,
  shelterRadius: 110,
  // Wolves will not willingly step inside this ring around a lit campfire.
  fireRepelRadius: 120,
};

export const WOLF = {
  radius: 15,
  health: 30,
  speed: 148,
  // How close a wolf gets before it bites, and how hard.
  biteRange: 34,
  biteDamage: 9,
  biteCooldown: 1.1,
  // Wolves arrive in a pack that grows as the days pass.
  packBase: 2,
  packPerDay: 1,
  // A slain wolf leaves a pelt behind.
  peltDrop: 1,
};

export const FOOD = {
  berryHunger: 12,
  mealHunger: 38,
  mealHealth: 6,
};

export const WEATHER = {
  // Chance per second that rain starts or stops while it is raining / dry.
  rainStartPerSecond: 0.012,
  rainStopPerSecond: 0.02,
};

export const WORLD_GEN = {
  trees: 46,
  bushes: 12,
  rocks: 20,
  flowers: 90,
  grassTufts: 260,
  pond: { x: 1850, y: 1150, rx: 210, ry: 130 },
};
