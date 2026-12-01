// input.js — keyboard + mouse input, translated into game intents in the
// 1280x720 logical coordinate space. The canvas may be CSS-scaled, so pointer
// positions are mapped through the canvas bounding rect. Input never touches
// simulation state directly; it only emits intents to main.js.

import { CONFIG } from './config.js';

export function bindInput(canvas, emit) {
  const toLogical = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CONFIG.canvasWidth,
      y: ((clientY - rect.top) / rect.height) * CONFIG.canvasHeight,
    };
  };

  const onPointerMove = (event) => {
    emit({ type: 'hover', ...toLogical(event.clientX, event.clientY) });
  };

  const onPointerDown = (event) => {
    emit({ type: 'click', ...toLogical(event.clientX, event.clientY) });
  };

  const onKeyDown = (event) => {
    const key = event.key;
    // Digits 1-5 pick a seed (and switch to the spade tool).
    if (key >= '1' && key <= '5') {
      emit({ type: 'seed', index: Number(key) - 1 });
      event.preventDefault();
      return;
    }
    if (key === 'Tab') {
      emit({ type: 'tool-cycle' });
      event.preventDefault();
      return;
    }
    if (key === ' ' || key === 'Spacebar') {
      // Ignore held-space repeats: ending the day twice must not skip a day.
      if (!event.repeat) emit({ type: 'confirm' });
      event.preventDefault();
      return;
    }
    if (key === 'r' || key === 'R') {
      emit({ type: 'restart' });
      return;
    }
    if (key === 'm' || key === 'M') {
      emit({ type: 'mute' });
      return;
    }
    if (key === 'c' || key === 'C') {
      emit({ type: 'compost' });
      return;
    }
    if (key === 'Escape') {
      emit({ type: 'escape' });
    }
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', onKeyDown);

  return function unbind() {
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('keydown', onKeyDown);
  };
}
