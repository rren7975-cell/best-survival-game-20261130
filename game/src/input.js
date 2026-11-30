// Emberfall input: keyboard movement and actions, mouse position and clicks, translated from
// screen pixels to world coordinates through the camera. One object, read by the game loop.
export function createInput() {
  return {
    left: false, right: false, up: false, down: false,
    mouseX: 640, mouseY: 360, // screen px
    clicked: false, // consumed by the loop each frame
    keys: new Set(),
  };
}

const KEYMAP = {
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
};

export function bindInput(input, canvas, handlers) {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const dir = KEYMAP[e.code];
    if (dir) { input[dir] = true; e.preventDefault(); }
    input.keys.add(e.code);
    if (handlers.key) handlers.key(e.code);
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
    input.keys.delete(e.code);
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    input.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    input.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
    input.clicked = true;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}
