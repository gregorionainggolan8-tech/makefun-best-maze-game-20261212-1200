// Keyboard and mouse, translated into game intentions. Arrow keys and WASD
// step the keeper, holding a direction keeps walking, and a mouse click
// either presses a panel button or asks the keeper to walk to that corridor.

import { pixelToCell } from "./render-board.js";
import { buttonAt } from "./render-panel.js";

const KEY_DIRECTIONS = {
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  w: { dx: 0, dy: -1 },
  s: { dx: 0, dy: 1 },
  a: { dx: -1, dy: 0 },
  d: { dx: 1, dy: 0 },
};

export function attachInput(canvas, handlers) {
  const held = new Map();
  let hoverId = null;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener("keydown", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (KEY_DIRECTIONS[key]) {
      event.preventDefault();
      if (!held.has(key)) {
        held.set(key, KEY_DIRECTIONS[key]);
        handlers.onStep(KEY_DIRECTIONS[key]);
      }
      return;
    }
    if (key === "h" || key === "?") handlers.onHint();
    else if (key === "r") handlers.onRestart();
    else if (key === "n") handlers.onNewMaze();
    else if (key === "m") handlers.onToggleSound();
    else if (key === "Enter" || key === " ") handlers.onConfirm();
  });

  window.addEventListener("keyup", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    held.delete(key);
  });
  window.addEventListener("blur", () => held.clear());

  canvas.addEventListener("pointermove", (event) => {
    const point = toLogical(event);
    const button = buttonAt(point.x, point.y);
    hoverId = button ? button.id : null;
    canvas.style.cursor = button ? "pointer" : "crosshair";
  });

  canvas.addEventListener("pointerdown", (event) => {
    const point = toLogical(event);
    const button = buttonAt(point.x, point.y);
    if (button) {
      handlers.onButton(button.id);
      return;
    }
    if (handlers.isFinished()) {
      handlers.onConfirm();
      return;
    }
    const cell = pixelToCell(handlers.currentRun(), point.x, point.y);
    if (cell) handlers.onWalkTo(cell);
  });

  return {
    heldDirection() {
      const directions = [...held.values()];
      return directions.length > 0 ? directions[directions.length - 1] : null;
    },
    hoverId: () => hoverId,
  };
}
