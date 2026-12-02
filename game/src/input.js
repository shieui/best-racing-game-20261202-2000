// Keyboard and mouse input: a held-key set for driving, plus an edge
// detector for menu keys, and click positions for the title-screen buttons.
export function createInput() {
  const keys = new Set();
  const pressed = new Set();
  const clicks = [];

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const k = keyName(event);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(keyName(event));
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });

  return {
    // Driving state, read every frame.
    drive() {
      const up = keys.has('ArrowUp') || keys.has('w');
      const down = keys.has('ArrowDown') || keys.has('s');
      const left = keys.has('ArrowLeft') || keys.has('a');
      const right = keys.has('ArrowRight') || keys.has('d');
      return {
        throttle: up ? 1 : 0,
        brake: down ? 1 : 0,
        steer: (left ? -1 : 0) + (right ? 1 : 0),
      };
    },
    held(key) {
      return keys.has(key);
    },
    // True once for the frame after the key goes down.
    wasPressed(key) {
      return pressed.has(key);
    },
    endFrame() {
      pressed.clear();
      clicks.length = 0;
    },
    clicks,
  };
}

// The canvas records clicks in canvas pixels for menu buttons.
export function attachClicks(canvas, input) {
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clicks.push({
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    });
  });
}
