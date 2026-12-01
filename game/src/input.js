// Emberwood — keyboard + mouse input. Keys move the wanderer, the mouse aims
// the axe, number keys build, Q eats or cooks. The world only ever sees the
// plain input object this module builds each frame.

export function createInput() {
  return {
    keys: new Set(),
    mx: 0, my: 0, // movement vector, -1..1
    swingQueued: false,
    buildQueued: null,
    eatQueued: false,
    mouseX: 0, mouseY: 0,
    mouseDown: false,
  };
}

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

/**
 * Read the held keys into a movement vector. Returns {mx, my} and clears the
 * one-shot queues (swing / build / eat), which the caller passes to stepWorld.
 */
export function pollInput(input) {
  let mx = 0;
  let my = 0;
  for (const key of input.keys) {
    const v = MOVE_KEYS[key];
    if (v) { mx += v[0]; my += v[1]; }
  }
  input.mx = mx;
  input.my = my;
  const out = {
    mx, my,
    swing: input.swingQueued || input.mouseDown,
    build: input.buildQueued,
    eat: input.eatQueued,
  };
  input.swingQueued = false;
  input.buildQueued = null;
  input.eatQueued = false;
  return out;
}

/** Attach listeners. `onAction` receives 'start' | 'pause' | 'mute' | 'restart'. */
export function attachInput(input, canvas, onAction) {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    input.keys.add(e.code);
    if (e.code === 'Space') input.swingQueued = true;
    if (e.code === 'Digit1') input.buildQueued = 'campfire';
    if (e.code === 'Digit2') input.buildQueued = 'trap';
    if (e.code === 'Digit3') input.buildQueued = 'shelter';
    if (e.code === 'Digit4') input.buildQueued = 'torch';
    if (e.code === 'KeyQ') input.eatQueued = true;
    if (e.code === 'Enter') onAction('start');
    if (e.code === 'KeyP' || e.code === 'Escape') onAction('pause');
    if (e.code === 'KeyM') onAction('mute');
    if (e.code === 'KeyR') onAction('restart');
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
    input.mouseDown = true;
    onAction('click');
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}
