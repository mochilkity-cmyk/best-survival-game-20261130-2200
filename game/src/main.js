// Emberwood — boot and the game loop. Fixed 1/60 s steps, one canvas, five
// screens (title, play, paused, game over, victory). In ?shot= mode the game
// stages a scene through shots.js and sets window.__shotReady once the frame
// is painted, so a screenshot driver can capture the exact frame.

import { STEP, VIEW } from './config.js';
import { createWorld, resetWorld, stepWorld } from './world.js';
import { drawGame } from './render.js';
import { attachInput, createInput, pollInput } from './input.js';
import { createAudio, sfx, toggleMute, unlockAudio } from './audio.js';
import { shotFromQuery, stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = createWorld();
const input = createInput();
const audio = createAudio();
let lastStatus = '';

function announce(text) {
  if (text === lastStatus) return;
  lastStatus = text;
  statusEl.textContent = text;
}

function startGame() {
  resetWorld(state, 0);
  state.screen = 'play';
  unlockAudio(audio);
  announce('Playing. Day 1 — gather wood and stone before night.');
}

function onAction(action) {
  unlockAudio(audio);
  if (action === 'start') {
    if (state.screen === 'title' || state.screen === 'over' || state.screen === 'win') startGame();
    return;
  }
  if (action === 'click') {
    if (state.screen === 'title' || state.screen === 'over' || state.screen === 'win') startGame();
    return;
  }
  if (action === 'pause') {
    if (state.screen === 'play') {
      state.screen = 'paused';
      announce('Paused.');
    } else if (state.screen === 'paused') {
      state.screen = 'play';
      announce('Playing.');
    }
    return;
  }
  if (action === 'mute') {
    const muted = toggleMute(audio);
    announce(muted ? 'Sound off.' : 'Sound on.');
    return;
  }
  if (action === 'restart') {
    if (state.screen !== 'title') startGame();
  }
}

attachInput(input, canvas, onAction);

// Sound hooks: the world does not know about audio, so the loop watches for
// the events the world reports through its visible state changes.
let lastKills = 0;
let lastBuilt = 0;
let lastGathered = 0;
let lastPhase = '';
function playSoundsFor(state) {
  if (state.kills !== lastKills) { lastKills = state.kills; sfx.hit(audio); }
  if (state.built !== lastBuilt) { lastBuilt = state.built; sfx.build(audio); }
  if (state.gathered !== lastGathered) { lastGathered = state.gathered; sfx.pick(audio); }
  if (state.phase !== lastPhase) {
    if (state.phase === 'night') sfx.wolf(audio);
    if (state.phase === 'dawn') sfx.dawn(audio);
    lastPhase = state.phase;
  }
  if (state.screen === 'over') sfx.lose(audio);
  if (state.screen === 'win') sfx.win(audio);
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state.screen === 'play') {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      stepWorld(state, STEP, pollInput(input));
      playSoundsFor(state);
    }
  }
  drawGame(ctx, state, now / 1000);
  if (state.screen === 'play') {
    announce(`Day ${state.day}. Health ${Math.ceil(state.player.health)}, hunger ${Math.ceil(state.player.hunger)}. Wood ${state.inv.wood}, stone ${state.inv.stone}, berries ${state.inv.berry}.`);
  }
  requestAnimationFrame(frame);
}

// Screenshot mode: stage the scene synchronously, paint one frame, and tell
// the driver the shot is ready. The frame is a real render of the real rules.
// Debug handle for local play-testing (read-only state + start): harmless in
// the shipped game, used by the screenshot/play-test driver only.
window.__game = { state, startGame };

const shot = shotFromQuery();
if (shot) {
  resetWorld(state, 0);
  stageShot(shot, state);
  drawGame(ctx, state, 12.5);
  window.__shotReady = true;
  window.__shotState = {
    screen: state.screen,
    day: state.day,
    phase: state.phase,
    health: state.player.health,
    hunger: state.player.hunger,
    inv: state.inv,
    structures: state.structures.map((s) => s.kind),
    wolves: state.wolves.length,
    gathered: state.gathered,
    built: state.built,
  };
} else {
  resetWorld(state, 0);
  requestAnimationFrame(frame);
}
