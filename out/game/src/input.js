// Keyboard + mouse input for Astral Cartographer. Tracks held keys, edge-triggered
// presses, and the mouse position in screen and world coordinates.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, worldX: 0, worldY: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
  let hadFocus = true;

  const keyName = (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    return k;
  };

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => { keys.clear(); hadFocus = false; });
  window.addEventListener('focus', () => { hadFocus = true; });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickX = e.clientX - r.left;
    mouse.clickY = e.clientY - r.top;
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  return {
    keys, mouse,
    held(...names) {
      return names.some((n) => keys.has(n));
    },
    // True once, on the frame the key went down.
    wasPressed(...names) {
      return names.some((n) => pressed.has(n));
    },
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
    get focused() { return hadFocus; },
  };
}
