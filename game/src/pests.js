// pests.js — aphids. From day 4, 0-2 aphids land at dawn on distinct mature
// plots. Clicking an occupied plot squashes the aphid before the tool is
// used. Survivors each eat one growth stage at dusk (applied by
// garden.advanceNight). Aphid wobble is cosmetic only and never touches
// simulation state, so it can be driven by the render clock.

import { CONFIG } from './config.js';

export function spawnAphids(day, plots, rng) {
  if (day < CONFIG.aphidStartDay) return [];
  const mature = [];
  plots.forEach((plot, index) => {
    if (plot.crop && plot.crop.progress >= plot.crop.required) mature.push(index);
  });
  if (mature.length === 0) return [];
  // Fisher-Yates shuffle of the mature plots with the day's pest stream.
  for (let i = mature.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = mature[i];
    mature[i] = mature[j];
    mature[j] = tmp;
  }
  const count = Math.min(
    CONFIG.aphidMaxPerDay,
    mature.length,
    Math.floor(rng() * (CONFIG.aphidMaxPerDay + 1)),
  );
  const aphids = [];
  for (let i = 0; i < count; i++) {
    aphids.push({ plot: mature[i], phase: rng() * Math.PI * 2 });
  }
  return aphids;
}

// Cosmetic wobble offset (pixels) for an aphid at a given visual tick.
// Purely visual: the same tick always gives the same offset.
export function aphidOffset(aphid, visualTick) {
  const t = visualTick / 18 + aphid.phase;
  return { x: Math.sin(t) * 4, y: Math.cos(t * 0.7) * 2 };
}

// Squash the aphid on a plot, if any. Returns true when one was squashed.
export function squash(aphids, plotIndex) {
  const at = aphids.findIndex((a) => a.plot === plotIndex);
  if (at === -1) return false;
  aphids.splice(at, 1);
  return true;
}

export function biteTargets(aphids) {
  return aphids.map((a) => a.plot);
}

export function aphidOnPlot(aphids, plotIndex) {
  return aphids.some((a) => a.plot === plotIndex);
}
