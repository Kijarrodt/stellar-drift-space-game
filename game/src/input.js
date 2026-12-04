// Keyboard and pointer input. Held keys give a thrust vector; one-shot presses
// (launch, scan, dock, rescue, pause) are queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice.
// A mouse click sets a nav marker in world space; the renderer draws the line.
export const ACTION_CONFIRM = 1;
export const ACTION_SCAN = 2;
export const ACTION_DOCK = 4;
export const ACTION_RESCUE = 8;
export const ACTION_PAUSE = 16;
export const ACTION_CLICK = 32;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const BOOST = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Space', 'Enter']);
const SCAN = new Set(['KeyQ']);
const DOCK = new Set(['KeyE']);
const RESCUE = new Set(['KeyR']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let boost = false;
  let actions = 0;
  let nav = null; // { x, y } in world space, or null

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (BOOST.has(event.code)) boost = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (SCAN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SCAN;
    } else if (DOCK.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DOCK;
    } else if (RESCUE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESCUE;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (BOOST.has(event.code)) boost = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    up = down = left = right = boost = false;
  });

  // Clicking the canvas sets a nav marker; the game converts screen to world.
  canvas.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CLICK;
    if (typeof canvas.__toWorld === 'function') {
      nav = canvas.__toWorld(event.clientX, event.clientY);
    }
  });

  return {
    /** Thrust vector, each component -1, 0 or 1, from the held keys. */
    thrust() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    boosting() {
      return boost;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    navTarget() {
      return nav;
    },
    clearNav() {
      nav = null;
    },
  };
}
