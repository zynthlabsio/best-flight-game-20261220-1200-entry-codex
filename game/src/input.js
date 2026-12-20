// Keyboard + mouse input. One shared state object; the flight model reads
// it, the UI reads it, and the screenshot autopilot writes into it.
export function createInput() {
  return {
    keys: new Set(),
    pitch: 0,      // -1 (nose down) .. +1 (nose up), from ArrowUp/Down
    roll: 0,       // -1 (left) .. +1 (right), from ArrowLeft/Right
    rudder: 0,     // -1 .. +1, from A / D
    throttle: 0,   // 0 .. 1, from W / S
    throttleKeys: false,
    flaps: 0,      // 0, 1, 2 steps, F cycles
    gearDown: true,
    brake: false,
    mouseX: 0, mouseY: 0,
    // one-shot actions the game loop consumes
    pressed: new Set(),
    autopilot: false, // true while the shot bot is flying
  };
}

export function bindInput(input, target) {
  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.key.toLowerCase());
    input.keys.add(e.key.toLowerCase());
  };
  const up = (e) => { input.keys.delete(e.key.toLowerCase()); };
  target.addEventListener('keydown', down);
  target.addEventListener('keyup', up);
  target.addEventListener('blur', () => { input.keys.clear(); });
  target.addEventListener('mousemove', (e) => { input.mouseX = e.clientX; input.mouseY = e.clientY; });
  return () => {
    target.removeEventListener('keydown', down);
    target.removeEventListener('keyup', up);
  };
}

// Read the held keys into the analog axes. Call once per frame.
export function pollInput(input, dt) {
  const k = input.keys;
  const axis = (neg, pos) => (k.has(pos) ? 1 : 0) - (k.has(neg) ? 1 : 0);
  const smooth = (cur, want, rate) => {
    const d = want - cur;
    const step = rate * dt;
    return Math.abs(d) <= step ? want : cur + Math.sign(d) * step;
  };
  input.pitch = smooth(input.pitch, axis('arrowdown', 'arrowup'), 3.2);
  input.roll = smooth(input.roll, axis('arrowleft', 'arrowright'), 3.2);
  input.rudder = smooth(input.rudder, axis('a', 'd'), 2.4);
  if (k.has('w')) { input.throttle = Math.min(1, input.throttle + dt * 0.55); input.throttleKeys = true; }
  if (k.has('s')) { input.throttle = Math.max(0, input.throttle - dt * 0.55); input.throttleKeys = true; }
  input.brake = k.has(' ');
  if (input.pressed.has('f')) { input.flaps = (input.flaps + 1) % 3; input.pressed.delete('f'); }
  if (input.pressed.has('g')) { input.gearDown = !input.gearDown; input.pressed.delete('g'); }
}

export function consumePress(input, key) {
  if (input.pressed.has(key)) { input.pressed.delete(key); return true; }
  return false;
}
