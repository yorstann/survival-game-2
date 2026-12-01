// Keyboard and mouse input for Emberfall Isle II.
// One job: keep a live picture of the keys and the pointer, in world
// coordinates, for the update loop to read. No game rules here.

export function bindInput(state, canvas) {
  const keys = state.keys;
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    state.keyPressed = e.code;
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k of Object.keys(keys)) keys[k] = false; });

  const toWorld = (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    state.mouse.x = x; state.mouse.y = y;
    state.mouse.wx = x + state.cam.x;
    state.mouse.wy = y + state.cam.y;
  };
  canvas.addEventListener('mousemove', toWorld);
  canvas.addEventListener('mousedown', (e) => {
    toWorld(e);
    state.mouse.down = true;
    state.mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => { state.mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Convert a screen point to world coordinates (used by panels).
export function screenToWorld(state, x, y) {
  return { x: x + state.cam.x, y: y + state.cam.y };
}
