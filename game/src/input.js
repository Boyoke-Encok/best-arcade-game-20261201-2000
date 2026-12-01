// Keyboard + mouse, nothing else: WASD or arrows to fly, the mouse to aim, hold click or
// Space to fire. The mouse position is mapped into the 1280x720 logical field with the same
// letterbox the renderer uses, so aim matches the picture.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

export function createInput(canvas) {
  const keys = new Set();
  let mouseX = FIELD.width / 2;
  let mouseY = FIELD.height / 2 - 160;
  let mouseDown = false;
  let queued = 0;

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (clientX - rect.left - ox) / scale,
      y: (clientY - rect.top - oy) / scale,
    };
  }

  function keyOf(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(keyOf(event));
    if (event.code === 'Space' || event.code === 'Enter') {
      queued |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      queued |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      queued |= ACTION_MUTE;
    } else if (event.code === 'KeyR') {
      queued |= ACTION_RESTART;
    }
    if (event.code.startsWith('Arrow')) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => keys.delete(keyOf(event)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const p = toField(event.clientX, event.clientY);
    mouseX = p.x;
    mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toField(event.clientX, event.clientY);
    mouseX = p.x;
    mouseY = p.y;
    mouseDown = true;
    queued |= ACTION_CONFIRM;
    event.preventDefault();
  });
  window.addEventListener('mouseup', () => {
    mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function held(...codes) {
    for (const code of codes) if (keys.has(code)) return true;
    return false;
  }

  return {
    /** Movement vector, -1..1 on each axis, normalised. */
    move() {
      let x = 0;
      let y = 0;
      if (held('KeyA', 'ArrowLeft')) x -= 1;
      if (held('KeyD', 'ArrowRight')) x += 1;
      if (held('KeyW', 'ArrowUp')) y -= 1;
      if (held('KeyS', 'ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.hypot(x, y);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    /** Aim point in field coordinates (the mouse). */
    aim() {
      return { x: mouseX, y: mouseY };
    },
    firing() {
      return mouseDown || keys.has('Space');
    },
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
  };
}
