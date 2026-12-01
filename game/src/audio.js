// Emberwood — synthesized sound. No audio files: every effect is a small
// WebAudio recipe (oscillator + noise through a gain envelope), so the game
// loads nothing over the network and stays silent until the player interacts.

export function createAudio() {
  return { ctx: null, muted: false, crackleTimer: null };
}

function ensureCtx(audio) {
  if (audio.ctx) return audio.ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  audio.ctx = new AC();
  return audio.ctx;
}

/** Short tone: `freq` slides to `freqEnd` over `seconds`, triangle wave. */
function blip(audio, freq, freqEnd, seconds, volume, type) {
  if (audio.muted) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'triangle';
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + seconds);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

/** Short burst of filtered noise — chops, thuds, footsteps in leaves. */
function noiseBurst(audio, seconds, volume, cutoff) {
  if (audio.muted) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff || 1200;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  chop(audio) { noiseBurst(audio, 0.09, 0.25, 900); blip(audio, 180, 90, 0.08, 0.12, 'square'); },
  mine(audio) { noiseBurst(audio, 0.07, 0.2, 2400); blip(audio, 320, 180, 0.06, 0.1, 'square'); },
  pick(audio) { blip(audio, 620, 940, 0.12, 0.14); },
  hit(audio) { noiseBurst(audio, 0.12, 0.3, 700); blip(audio, 140, 60, 0.14, 0.18, 'sawtooth'); },
  hurt(audio) { blip(audio, 220, 70, 0.25, 0.22, 'sawtooth'); },
  build(audio) { noiseBurst(audio, 0.16, 0.3, 500); blip(audio, 120, 200, 0.14, 0.14); },
  eat(audio) { blip(audio, 300, 500, 0.09, 0.12); blip(audio, 420, 640, 0.1, 0.1); },
  cook(audio) { noiseBurst(audio, 0.3, 0.12, 3000); blip(audio, 500, 800, 0.2, 0.1); },
  wolf(audio) { blip(audio, 90, 55, 0.5, 0.16, 'sawtooth'); },
  dawn(audio) { blip(audio, 392, 392, 0.3, 0.1); blip(audio, 523, 523, 0.35, 0.1); blip(audio, 659, 659, 0.5, 0.1); },
  win(audio) { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(audio, f, f, 0.4, 0.12), i * 140)); },
  lose(audio) { [330, 262, 196].forEach((f, i) => setTimeout(() => blip(audio, f, f * 0.9, 0.4, 0.12), i * 180)); },
};

/** Resume the context on the first user gesture; browsers block sound before it. */
export function unlockAudio(audio) {
  const ctx = ensureCtx(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
