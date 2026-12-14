// input.js — mouse + keyboard, translated into game intents.
// The canvas is a fixed 1280×800 logical surface scaled by CSS; this
// module converts pointer positions back to logical coordinates, resolves
// UI buttons first, then board tiles via render.js's isometric inverse,
// and maps keys (arrows/WASD cursor, Enter confirm, 1-4 actions, E wait,
// Tab inspect, Esc cancel, M mute) to the same callbacks clicks use.

import { screenToTile, VIEW } from './render.js';

export function attachInput(canvas, app, handlers) {
  const toLogical = (ev) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * VIEW.w / rect.width,
      y: (ev.clientY - rect.top) * VIEW.h / rect.height,
    };
  };
  const buttonAt = (x, y) => app.ui.buttons.find(
    (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);

  canvas.addEventListener('pointermove', (ev) => {
    const { x, y } = toLogical(ev);
    const btn = buttonAt(x, y);
    app.ui.hoverBtn = btn ? btn.id : null;
    canvas.style.cursor = btn ? 'pointer' : 'default';
    const tile = screenToTile(x, y);
    if (tile) handlers.hoverTile(tile.x, tile.y);
  });

  canvas.addEventListener('pointerdown', (ev) => {
    handlers.gesture();
    const { x, y } = toLogical(ev);
    if (ev.button === 2) { handlers.cancel(); return; }
    const btn = buttonAt(x, y);
    if (btn) { handlers.button(btn.id); return; }
    const tile = screenToTile(x, y);
    if (tile) handlers.clickTile(tile.x, tile.y);
    else handlers.clickOutside();
  });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  window.addEventListener('keydown', (ev) => {
    const key = ev.key.toLowerCase();
    const handled = handlers.key(key, ev);
    if (handled) ev.preventDefault();
  });
}
