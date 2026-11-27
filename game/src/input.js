// SKYHAUL RIDGE — keyboard and mouse controls.
// Arrows (or WASD) work the stick, Shift/Ctrl and the mouse wheel
// work the throttle, and the mouse is a yoke: move it to pitch and
// bank. Enter starts and restarts; G toggles the gear (and its drag).

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    pitch: 0, roll: 0, throttleDelta: 0,
    mouseX: null, mouseY: null,
    pressed: new Set(), // keys that went down this frame (edge events)
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) state.pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = (e.clientX - rect.left) / rect.width;
    state.mouseY = (e.clientY - rect.top) / rect.height;
  });
  canvas.addEventListener('mouseleave', () => { state.mouseX = null; state.mouseY = null; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    state.wheelDelta = (state.wheelDelta || 0) + (e.deltaY < 0 ? 1 : -1);
  }, { passive: false });
  canvas.addEventListener('mousedown', () => state.pressed.add('MouseDown'));

  // Read the current control deflections, -1..1 per axis. The pitch
  // convention is the arcade one, the same on keys and mouse: pushing
  // for "up" (Up arrow, pointer toward the top) climbs, "down" dives.
  // Positive pitch here is nose-up in flight.js.
  function poll() {
    let pitch = 0, roll = 0, throttleDelta = 0;
    if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 1;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyE')) throttleDelta += 1;
    if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyQ')) throttleDelta -= 1;
    if (keys.has('KeyR')) throttleDelta += 0; // R is restart on the debrief, never a flight control

    // Mouse yoke overrides the stick while the pointer is over the game:
    // centre is neutral, edges are full deflection.
    if (state.mouseX !== null) {
      roll = clampUnit((state.mouseX - 0.5) * 2.1);
      pitch = clampUnit((0.42 - state.mouseY) * 2.1);
    }
    if (state.wheelDelta) {
      throttleDelta += state.wheelDelta * 2.4;
      state.wheelDelta = 0;
    }
    state.pitch = pitch;
    state.roll = roll;
    state.throttleDelta = throttleDelta;
    return state;
  }

  function consumePressed(code) {
    const had = state.pressed.has(code);
    state.pressed.delete(code);
    return had;
  }

  return { poll, consumePressed, keys };
}

function clampUnit(v) {
  return Math.min(1, Math.max(-1, v));
}
