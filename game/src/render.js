// Emberwood — everything the player sees. Canvas 2D, all art drawn in code:
// the clearing, the pond, pines, berry bushes and boulders, the campfire's
// glow, the wolves' eyes in the dark, rain, fireflies, and the HUD in the
// same hand-drawn style as the world. No images are loaded anywhere.

import { BUILD, DAY, PLAYER, RECIPES, VIEW, WOLF, WORLD, WORLD_GEN } from './config.js';
import { daylight, objectiveText } from './world.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function camera(state) {
  const p = state.player;
  return {
    x: clamp(p.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(p.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}

/** Warm grass with a vignette of darker patches, drawn in world space. */
function drawGround(ctx, state, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#4d7a3a');
  g.addColorStop(1, '#3c6230');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Mown patches and soft shadows, placed by a hash so they never move.
  for (let i = 0; i < 90; i += 1) {
    const hx = ((i * 7919) % WORLD.width);
    const hy = ((i * 104729) % WORLD.height);
    const sx = hx - cam.x;
    const sy = hy - cam.y;
    if (sx < -60 || sx > VIEW.width + 60 || sy < -60 || sy > VIEW.height + 60) continue;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,220,0.05)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 34 + (i % 5) * 9, 20 + (i % 3) * 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The pond: still blue water with a pale rim and drifting glints.
  const pond = WORLD_GEN.pond;
  const px = pond.x - cam.x;
  const py = pond.y - cam.y;
  ctx.fillStyle = '#2f6f8f';
  ctx.beginPath();
  ctx.ellipse(px, py, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(140,210,235,0.35)';
  ctx.beginPath();
  ctx.ellipse(px - 30, py - 18, pond.rx * 0.55, pond.ry * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,245,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(px, py, pond.rx - 8, pond.ry - 8, 0, 0.3, 2.4);
  ctx.stroke();
}

function drawTree(ctx, n, sx, sy, t) {
  const sway = Math.sin(t * 0.9 + n.sway) * 2 * n.size;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(n.size, n.size);
  // A felled pine leaves only its stump behind.
  if (n.hits <= 0) {
    ctx.fillStyle = '#6b4423';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a97c50';
    ctx.beginPath();
    ctx.ellipse(0, -2, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  // Trunk, then three stacked triangles of pine.
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(-4, -6, 8, 16);
  ctx.fillStyle = '#2c5d2a';
  ctx.beginPath();
  ctx.moveTo(-20 + sway * 0.4, 2); ctx.lineTo(0 + sway, -34); ctx.lineTo(20 + sway * 0.4, 2); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#35702f';
  ctx.beginPath();
  ctx.moveTo(-16 + sway * 0.6, -14); ctx.lineTo(0 + sway, -46); ctx.lineTo(16 + sway * 0.6, -14); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3f8038';
  ctx.beginPath();
  ctx.moveTo(-12 + sway * 0.8, -28); ctx.lineTo(0 + sway, -56); ctx.lineTo(12 + sway * 0.8, -28); ctx.closePath();
  ctx.fill();
  // A half-chopped pine leans and thins, so the damage reads without text.
  if (n.hits < n.maxHits) {
    ctx.strokeStyle = 'rgba(255,209,102,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -10); ctx.lineTo(4, -16);
    ctx.moveTo(4, -8); ctx.lineTo(-3, -14);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBush(ctx, n, sx, sy, t) {
  const bob = Math.sin(t * 1.4 + n.x) * 1.5;
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.scale(n.size, n.size);
  ctx.fillStyle = '#2e6b2f';
  ctx.beginPath();
  ctx.arc(-10, -4, 12, 0, Math.PI * 2);
  ctx.arc(8, -6, 13, 0, Math.PI * 2);
  ctx.arc(0, -12, 12, 0, Math.PI * 2);
  ctx.fill();
  if (n.berries > 0) {
    ctx.fillStyle = '#ff5c7a';
    for (let i = 0; i < n.berries + 2; i += 1) {
      const bx = -12 + (i * 11) % 26;
      const by = -16 + ((i * 7) % 10);
      ctx.beginPath();
      ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawRock(ctx, n, sx, sy) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(n.size, n.size);
  // A mined-out boulder leaves only rubble.
  if (n.hits <= 0) {
    ctx.fillStyle = '#8b98a3';
    ctx.beginPath();
    ctx.ellipse(-6, 2, 8, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(7, 3, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.fillStyle = '#8b98a3';
  ctx.beginPath();
  ctx.moveTo(-18, 4); ctx.lineTo(-12, -14); ctx.lineTo(4, -18); ctx.lineTo(18, -6); ctx.lineTo(14, 6); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9b6c0';
  ctx.beginPath();
  ctx.moveTo(-12, -14); ctx.lineTo(4, -18); ctx.lineTo(10, -8); ctx.lineTo(-6, -6); ctx.closePath();
  ctx.fill();
  if (n.hits < n.maxHits) {
    ctx.strokeStyle = 'rgba(232,241,248,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -12); ctx.lineTo(2, -4);
    ctx.moveTo(4, -14); ctx.lineTo(-2, -6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFlower(ctx, n, sx, sy, t) {
  const colors = ['#ffd166', '#ff8fab', '#c8b6ff'];
  ctx.save();
  ctx.translate(sx, sy);
  ctx.strokeStyle = '#2e6b2f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(Math.sin(t + n.x) * 2, -8);
  ctx.stroke();
  ctx.fillStyle = colors[n.hue % 3];
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 4, -9 + Math.sin(a) * 4, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(0, -9, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTuft(ctx, n, sx, sy, t) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.strokeStyle = 'rgba(30,80,30,0.7)';
  ctx.lineWidth = 1.6;
  const sway = Math.sin(t * 1.2 + n.x * 0.3) * 2;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 4, 0);
    ctx.quadraticCurveTo(i * 4 + sway, -7, i * 5 + sway * 1.4, -11);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCampfire(ctx, s, sx, sy, t) {
  const flick = s.flicker || 1;
  // Warm light pool on the ground.
  const glow = ctx.createRadialGradient(sx, sy, 6, sx, sy, BUILD.campfireLight * flick);
  glow.addColorStop(0, 'rgba(255,170,60,0.35)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, BUILD.campfireLight * flick, 0, Math.PI * 2);
  ctx.fill();
  // Stone ring.
  ctx.fillStyle = '#7d8894';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 17, sy + Math.sin(a) * 9, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs and flame.
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx - 10, sy + 4); ctx.lineTo(sx + 10, sy - 2);
  ctx.moveTo(sx + 10, sy + 4); ctx.lineTo(sx - 10, sy - 2);
  ctx.stroke();
  const fh = 20 + Math.sin(t * 9 + s.x) * 4 * flick;
  ctx.fillStyle = '#ff7b24';
  ctx.beginPath();
  ctx.moveTo(sx - 8, sy - 2);
  ctx.quadraticCurveTo(sx - 6, sy - fh, sx, sy - fh - 8);
  ctx.quadraticCurveTo(sx + 6, sy - fh, sx + 8, sy - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(sx - 4, sy - 2);
  ctx.quadraticCurveTo(sx - 3, sy - fh * 0.6, sx, sy - fh * 0.6 - 4);
  ctx.quadraticCurveTo(sx + 3, sy - fh * 0.6, sx + 4, sy - 2);
  ctx.closePath();
  ctx.fill();
}

function drawTrap(ctx, s, sx, sy) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = '#5d4a2f';
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dfe9f2';
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 7 - 3, 4);
    ctx.lineTo(i * 7, -12 - (i % 2) * 3);
    ctx.lineTo(i * 7 + 3, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawShelter(ctx, s, sx, sy) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = '#8a6b3f';
  ctx.beginPath();
  ctx.moveTo(-34, 6); ctx.lineTo(0, -34); ctx.lineTo(34, 6); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6b4423';
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 12 - 2, 4 - Math.abs(i) * -2);
    ctx.lineTo(i * 12, -30 + Math.abs(i) * 4);
    ctx.lineTo(i * 12 + 2, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#4d7a3a';
  ctx.beginPath();
  ctx.ellipse(0, 8, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The wanderer: a hooded figure with a satchel, an axe, and a torch when lit. */
function drawPlayer(ctx, state, sx, sy, t) {
  const p = state.player;
  const bob = p.moving ? Math.sin(t * 11) * 2 : Math.sin(t * 2) * 0.8;
  ctx.save();
  ctx.translate(sx, sy + bob);
  if (p.hurtFlash > 0) ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 30);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12 - bob, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#b3541e';
  ctx.beginPath();
  ctx.moveTo(-11, 10); ctx.lineTo(-8, -8); ctx.lineTo(8, -8); ctx.lineTo(11, 10); ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#8f3d14';
  ctx.beginPath();
  ctx.arc(0, -12, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.facing * 2, -11, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath();
  ctx.arc(p.facing * 4, -12, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Satchel.
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(-p.facing * 12 - 3, -4, 6, 8);
  // Axe, held at the player's side and swinging in an arc after each click.
  const swing = p.swing > 0 ? Math.sin((1 - p.swing / 0.38) * Math.PI) : 0;
  const armA = -1.2 + swing * 2.2;
  const ax = p.facing * 8 + Math.cos(armA * p.facing) * 20;
  const ay = -2 + Math.sin(armA) * 20;
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.facing * 8, -2);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  // A wedge blade at the end of the haft, not a floating ball.
  const bladeA = armA + (p.facing > 0 ? 0.5 : -0.5);
  ctx.fillStyle = '#c9d4dc';
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax + Math.cos(bladeA * p.facing) * 10, ay + Math.sin(bladeA) * 10 - 4);
  ctx.lineTo(ax + Math.cos(bladeA * p.facing) * 10, ay + Math.sin(bladeA) * 10 + 5);
  ctx.closePath();
  ctx.fill();
  // Torch glow when the player carries one.
  if (state.inv.torch > 0) {
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(-p.facing * 10, -14, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A gloomhound: a low dark wolf with ember eyes and a bristled back. */
function drawWolf(ctx, w, sx, sy, t) {
  const run = Math.sin(t * 12 + w.phase) * 3;
  ctx.save();
  ctx.translate(sx, sy);
  if (w.flash > 0) ctx.globalAlpha = 0.7;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body, low and long.
  ctx.fillStyle = '#2e2a3d';
  ctx.beginPath();
  ctx.ellipse(0, 0, 19, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Bristled back.
  ctx.fillStyle = '#1d1930';
  ctx.beginPath();
  ctx.moveTo(-14, -4); ctx.lineTo(-8, -14); ctx.lineTo(-2, -6); ctx.lineTo(4, -14); ctx.lineTo(10, -6); ctx.lineTo(15, -4);
  ctx.closePath();
  ctx.fill();
  // Head, snout and ears, facing the player's side of the screen.
  const dir = w.x < 1200 ? 1 : -1;
  ctx.fillStyle = '#2e2a3d';
  ctx.beginPath();
  ctx.arc(dir * 16, -6, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(dir * 20, -8); ctx.lineTo(dir * 30, -5); ctx.lineTo(dir * 20, -2); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1d1930';
  ctx.beginPath();
  ctx.moveTo(dir * 12, -12); ctx.lineTo(dir * 14, -20); ctx.lineTo(dir * 18, -12); ctx.closePath();
  ctx.fill();
  // Legs, mid-stride.
  ctx.strokeStyle = '#241f33';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-10, 4); ctx.lineTo(-10 + run * 0.4, 12);
  ctx.moveTo(10, 4); ctx.lineTo(10 - run * 0.4, 12);
  ctx.stroke();
  // Ember eyes — the first thing you see at night.
  ctx.fillStyle = '#ff5c2a';
  ctx.beginPath();
  ctx.arc(dir * 18, -8, 2.2, 0, Math.PI * 2);
  ctx.arc(dir * 18, -4, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Health pips above a hurt wolf.
  if (w.health < WOLF.health) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-14, -30, 28, 4);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(-14, -30, 28 * (w.health / WOLF.health), 4);
  }
  ctx.restore();
}

function drawParticles(ctx, state, cam) {
  for (const pt of state.particles) {
    const a = 1 - pt.t / pt.life;
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.size * a + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPopups(ctx, state, cam) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px sans-serif';
  for (const pp of state.popups) {
    const a = 1 - pp.t / pp.life;
    ctx.globalAlpha = a;
    ctx.fillStyle = pp.color;
    ctx.fillText(pp.text, pp.x - cam.x, pp.y - cam.y - pp.t * 34);
  }
  ctx.globalAlpha = 1;
}

/** Rain streaks and night fireflies, both cheap and purely visual. */
function drawWeather(ctx, state, t) {
  if (state.rainAmount > 0.02) {
    ctx.strokeStyle = `rgba(180,210,240,${0.35 * state.rainAmount})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 70; i += 1) {
      const x = ((i * 173 + t * 340) % (VIEW.width + 40)) - 20;
      const y = ((i * 271 + t * 520) % (VIEW.height + 40)) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 16);
    }
    ctx.stroke();
  }
  if (state.phase === 'night' || state.phase === 'dusk') {
    for (let i = 0; i < 24; i += 1) {
      const fx = ((i * 337 + Math.sin(t * 0.5 + i) * 30) % VIEW.width + VIEW.width) % VIEW.width;
      const fy = ((i * 571 + Math.cos(t * 0.4 + i * 2) * 24) % VIEW.height + VIEW.height) % VIEW.height;
      const glow = 0.4 + 0.4 * Math.sin(t * 2 + i * 1.7);
      ctx.fillStyle = `rgba(190,255,140,${glow * 0.7})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The night itself: a dark blue wash that leaves light pools around fires.
 *  Painted on an offscreen layer first, so the light holes only cut the
 *  darkness, never the world underneath. */
let nightLayer = null;
function drawNight(ctx, state) {
  const light = daylight(state);
  if (light > 0.92 && state.phase === 'day') return;
  const dark = clamp(1 - light, 0, 1) * 0.82;
  if (dark <= 0.01) return;
  if (!nightLayer) {
    nightLayer = document.createElement('canvas');
    nightLayer.width = VIEW.width;
    nightLayer.height = VIEW.height;
  }
  const nctx = nightLayer.getContext('2d');
  nctx.clearRect(0, 0, VIEW.width, VIEW.height);
  nctx.fillStyle = `rgba(8,10,38,${dark})`;
  nctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Cut light holes out of the darkness only.
  nctx.globalCompositeOperation = 'destination-out';
  const cam = camera(state);
  for (const s of state.structures) {
    if (s.kind !== 'campfire') continue;
    const r = BUILD.campfireLight * (s.flicker || 1);
    const g = nctx.createRadialGradient(s.x - cam.x, s.y - cam.y, 8, s.x - cam.x, s.y - cam.y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = g;
    nctx.beginPath();
    nctx.arc(s.x - cam.x, s.y - cam.y, r, 0, Math.PI * 2);
    nctx.fill();
  }
  if (state.inv.torch > 0) {
    const px = state.player.x - cam.x;
    const py = state.player.y - cam.y;
    const g = nctx.createRadialGradient(px, py, 8, px, py, BUILD.torchLight);
    g.addColorStop(0, 'rgba(0,0,0,0.9)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = g;
    nctx.beginPath();
    nctx.arc(px, py, BUILD.torchLight, 0, Math.PI * 2);
    nctx.fill();
  }
  nctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(nightLayer, 0, 0);
  // Warm tint inside the firelight.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of state.structures) {
    if (s.kind !== 'campfire') continue;
    const r = BUILD.campfireLight * (s.flicker || 1) * 0.55;
    const g = ctx.createRadialGradient(s.x - cam.x, s.y - cam.y, 4, s.x - cam.x, s.y - cam.y, r);
    g.addColorStop(0, 'rgba(255,150,50,0.20)');
    g.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x - cam.x, s.y - cam.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  ctx.fillStyle = '#2b2b33';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * clamp(frac, 0, 1)), h, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
}

function drawHUD(ctx, state) {
  const p = state.player;
  // Top-left: health and hunger.
  ctx.textBaseline = 'alphabetic';
  bar(ctx, 16, 16, 220, 18, p.health / PLAYER.maxHealth, p.health < 30 ? '#e5484d' : '#5ec95e', `♥ ${Math.ceil(p.health)}`);
  bar(ctx, 16, 40, 220, 18, p.hunger / PLAYER.maxHunger, p.hunger < 25 ? '#e8a33d' : '#e8c33d', `🍖 ${Math.ceil(p.hunger)}`);
  // Top-center: day and time dial.
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(cx - 150, 12, 300, 46, 10);
  ctx.fill();
  const phaseIcon = state.phase === 'day' ? '☀' : state.phase === 'night' ? '☾' : state.phase === 'dusk' ? '🌇' : '🌅';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${phaseIcon}  Day ${state.day} / ${DAY.daysToWin}`, cx, 32);
  // The day's progress: a thin sun/moon track.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(cx - 130, 42, 260, 5);
  ctx.fillStyle = state.phase === 'night' ? '#8fa8ff' : '#ffd166';
  ctx.fillRect(cx - 130, 42, 260 * (state.dayTime / DAY.cycleSeconds), 5);
  // Objective line under the dial.
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '13px sans-serif';
  ctx.fillText(objectiveText(state), cx, 76);

  // Bottom: inventory slots.
  const slots = [
    ['🪵', 'Wood', state.inv.wood],
    ['🪨', 'Stone', state.inv.stone],
    ['🫐', 'Berries', state.inv.berry],
    ['🍲', 'Meals', state.inv.meal],
    ['🔥', 'Torch', state.inv.torch],
    ['🐺', 'Pelts', state.inv.pelt],
  ];
  const slotW = 86;
  const slotH = 64;
  const totalW = slots.length * slotW + (slots.length - 1) * 6;
  let sx = (VIEW.width - totalW) / 2;
  const sy = VIEW.height - 76;
  ctx.textAlign = 'center';
  for (const [icon, name, count] of slots) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(sx, sy, slotW, slotH, 8);
    ctx.fill();
    ctx.font = '20px sans-serif';
    ctx.fillText(icon, sx + slotW / 2, sy + 24);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`${count}`, sx + slotW / 2, sy + 42);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '10px sans-serif';
    ctx.fillText(name, sx + slotW / 2, sy + 57);
    sx += slotW + 6;
  }
  // Bottom-right: what the number keys build, with costs.
  const crafts = [
    ['1', RECIPES.campfire],
    ['2', RECIPES.trap],
    ['3', RECIPES.shelter],
    ['4', RECIPES.torch],
  ];
  ctx.textAlign = 'right';
  let cy = VIEW.height - 170;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(VIEW.width - 216, cy - 18, 200, 118, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('BUILD  (costs)', VIEW.width - 28, cy);
  ctx.font = '12px sans-serif';
  for (const [key, r] of crafts) {
    cy += 20;
    const afford = state.inv.wood >= r.wood && state.inv.stone >= r.stone;
    ctx.fillStyle = afford ? '#fff' : 'rgba(255,255,255,0.45)';
    ctx.fillText(`[${key}] ${r.label} — ${r.wood}🪵${r.stone ? ` ${r.stone}🪨` : ''}`, VIEW.width - 28, cy);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('Q eat / cook   •   P pause   •   M mute', VIEW.width - 28, VIEW.height - 78);

  // Toasts, newest last, fading at the top under the dial.
  ctx.textAlign = 'center';
  ctx.font = '14px sans-serif';
  state.toasts.forEach((t, i) => {
    const a = t.t > t.life - 0.6 ? (t.life - t.t) / 0.6 : 1;
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    const w = ctx.measureText(t.text).width + 20;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, 92 + i * 26, w, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(t.text, cx, 92 + i * 26 + 15);
  });
  ctx.globalAlpha = 1;
}

function panel(ctx, title, lines, accent) {
  const w = 560;
  const h = 120 + lines.length * 26;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillStyle = 'rgba(10,14,10,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW.width / 2, y + 52);
  ctx.fillStyle = '#f2ead8';
  ctx.font = '16px sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, y + 92 + i * 26));
  return { x, y, w, h };
}

function drawTitle(ctx, state) {
  ctx.fillStyle = '#1c2b1a';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // A painted backdrop: pines against a dusk sky.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#f2a65e');
  g.addColorStop(0.55, '#7a5a72');
  g.addColorStop(1, '#243b2e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(VIEW.width - 260, 130, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e3320';
  for (let i = 0; i < 14; i += 1) {
    const x = i * 96 + 20;
    const h = 190 + (i % 4) * 42;
    ctx.beginPath();
    ctx.moveTo(x - 42, VIEW.height);
    ctx.lineTo(x, VIEW.height - h);
    ctx.lineTo(x + 42, VIEW.height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#122015';
  ctx.fillRect(0, VIEW.height - 60, VIEW.width, 60);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERWOOD', VIEW.width / 2, 190);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('Survive five nights in the whispering wood', VIEW.width / 2, 232);
  panel(ctx, 'HOW TO SURVIVE', [
    'WASD / arrows — walk    •    Click or Space — swing your axe',
    'Chop pines, crack boulders, pick emberberries from the bushes',
    '1 Campfire   2 Spike trap   3 Lean-to   4 Torch    •    Q eat / cook',
    'At night the gloomhounds come. Firelight holds them back.',
    'Survive until the dawn of day 5 — and mind your hunger.',
  ], '#ffd166');
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Click or press Enter to begin', VIEW.width / 2, VIEW.height - 96);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('An original game — its own world, names and art. No network, no downloads.', VIEW.width / 2, VIEW.height - 66);
}

function drawPaused(ctx, state) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 'PAUSED', [
    'The wood waits for you.',
    'P / Esc — keep playing      R — start over',
  ], '#c8b6ff');
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(20,4,4,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cause = state.player.hunger <= 0 ? 'Hunger took you in the end.' : 'The gloomhounds took you in the dark.';
  panel(ctx, 'THE WOOD CLAIMS YOU', [
    cause,
    `You survived ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'}  •  gathered ${state.stats.gathered} times  •  built ${state.stats.built} things  •  drove off ${state.stats.kills} wolves`,
    'Press R to try the wood again',
  ], '#ff6b6b');
}

function drawWin(ctx, state) {
  ctx.fillStyle = 'rgba(10,26,10,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 'DAWN OF DAY 5 — YOU SURVIVED', [
    'Five nights in the Emberwood, and still standing.',
    `Gathered ${state.stats.gathered} times  •  built ${state.stats.built} things  •  drove off ${state.stats.kills} wolves  •  ${state.stats.pelt || state.inv.pelt} pelts kept`,
    'Press R to play the wood again',
  ], '#ffd166');
}

/** Draw one frame. `t` is wall-clock seconds, used only for sway and flicker. */
export function drawGame(ctx, state, t) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (state.screen === 'title') {
    drawTitle(ctx, state);
    return;
  }
  const cam = camera(state);
  drawGround(ctx, state, cam);
  // Nodes, sorted by y so nearer things overlap farther ones.
  const drawables = [];
  for (const n of state.nodes) drawables.push({ y: n.y, kind: 'node', n });
  for (const s of state.structures) drawables.push({ y: s.y, kind: 'struct', s });
  for (const w of state.wolves) drawables.push({ y: w.y, kind: 'wolf', w });
  drawables.push({ y: state.player.y, kind: 'player' });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) {
    if (d.kind === 'node') {
      const sx = d.n.x - cam.x;
      const sy = d.n.y - cam.y;
      if (sx < -80 || sx > VIEW.width + 80 || sy < -100 || sy > VIEW.height + 80) continue;
      if (d.n.kind === 'tree') drawTree(ctx, d.n, sx, sy, t);
      else if (d.n.kind === 'bush') drawBush(ctx, d.n, sx, sy, t);
      else if (d.n.kind === 'rock') drawRock(ctx, d.n, sx, sy);
      else if (d.n.kind === 'flower') drawFlower(ctx, d.n, sx, sy, t);
      else drawTuft(ctx, d.n, sx, sy, t);
    } else if (d.kind === 'struct') {
      const sx = d.s.x - cam.x;
      const sy = d.s.y - cam.y;
      if (sx < -260 || sx > VIEW.width + 260 || sy < -260 || sy > VIEW.height + 260) continue;
      if (d.s.kind === 'campfire') drawCampfire(ctx, d.s, sx, sy, t);
      else if (d.s.kind === 'trap') drawTrap(ctx, d.s, sx, sy);
      else drawShelter(ctx, d.s, sx, sy);
    } else if (d.kind === 'wolf') {
      drawWolf(ctx, d.w, d.w.x - cam.x, d.w.y - cam.y, t);
    } else {
      drawPlayer(ctx, state, state.player.x - cam.x, state.player.y - cam.y, t);
    }
  }
  drawParticles(ctx, state, cam);
  drawPopups(ctx, state, cam);
  drawNight(ctx, state);
  drawWeather(ctx, state, t);
  if (state.screen === 'play' || state.screen === 'paused' || state.screen === 'over' || state.screen === 'win') {
    drawHUD(ctx, state);
  }
  if (state.screen === 'paused') drawPaused(ctx, state);
  if (state.screen === 'over') drawOver(ctx, state);
  if (state.screen === 'win') drawWin(ctx, state);
  // Low-health heartbeat vignette.
  if (state.player.health < 30 && state.screen === 'play') {
    const pulse = 0.18 + 0.1 * Math.sin(t * 5);
    const g = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.3, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.75);
    g.addColorStop(0, 'rgba(200,0,0,0)');
    g.addColorStop(1, `rgba(200,0,0,${pulse})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}
