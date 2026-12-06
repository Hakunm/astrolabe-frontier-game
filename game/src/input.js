// Unified keyboard and mouse input controller for orbital flight, rover surface driving, Star Chart, Refit & Codex.
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';

export function createInputController(canvas, actions) {
  const state = {
    keys: new Set(),
    mouseX: -999,
    mouseY: -999,
    surfaceTarget: null,
  };

  function toCanvasCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_HEIGHT,
    };
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    state.keys.add(e.code);
    if (e.repeat) return;

    if (e.code === 'Space') actions.onScan();
    else if (e.code === 'KeyE') actions.onInteract();
    else if (e.code === 'KeyM') actions.onToggleChart();
    else if (e.code === 'KeyU') actions.onToggleRefit();
    else if (e.code === 'KeyC') actions.onToggleCodex();
    else if (e.code === 'Digit1') actions.onDigit(0);
    else if (e.code === 'Digit2') actions.onDigit(1);
    else if (e.code === 'Enter') actions.onConfirm();
    else if (e.code === 'Escape') actions.onEscape();
    else if (e.code === 'KeyR') actions.onRestartKey();
  });

  window.addEventListener('keyup', (e) => {
    state.keys.delete(e.code);
  });

  window.addEventListener('blur', () => {
    state.keys.clear();
  });

  canvas.addEventListener('mousemove', (e) => {
    const pt = toCanvasCoords(e);
    state.mouseX = pt.x;
    state.mouseY = pt.y;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      const pt = toCanvasCoords(e);
      actions.onCanvasClick(pt.x, pt.y);
    } else if (e.button === 2) {
      actions.onRightClick?.();
    }
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    actions.onWheel?.(e.deltaY);
  }, { passive: false });

  return state;
}
