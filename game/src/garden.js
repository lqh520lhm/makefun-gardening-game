// garden.js — the garden itself: 12 plots (4 x 3), the watering can, and the
// one simulation step that advances a day. Only advanceNight() grants growth,
// counts dry nights, applies aphid bites and credits fallow time; the render
// loop never advances a crop. Season is derived from the day number, never
// stored as a second counter.

import { CONFIG } from './config.js';
import { cropDef, growDays } from './crops.js';

export const PLOT_COUNT = 12;

export function seasonFor(day) {
  const index = Math.min(
    Math.floor((day - 1) / CONFIG.daysPerSeason),
    CONFIG.seasons.length - 1,
  );
  return CONFIG.seasons[index];
}

export function dayInSeason(day) {
  return ((day - 1) % CONFIG.daysPerSeason) + 1;
}

export function newGarden() {
  const plots = [];
  for (let i = 0; i < PLOT_COUNT; i++) {
    plots.push({
      crop: null, // { id, progress, required } or null
      moisture: 0, // 0..CONFIG.moistureMax
      dryStreak: 0, // consecutive nights with too little water
      harvests: 0, // consecutive harvests without a rest
      exhausted: false,
    });
  }
  return { plots, can: CONFIG.canCapacity };
}

export function canPlant(garden, plotIndex) {
  const plot = garden.plots[plotIndex];
  return plot !== undefined && plot.crop === null;
}

export function plant(garden, plotIndex, cropId) {
  const plot = garden.plots[plotIndex];
  if (!plot || plot.crop !== null) return false;
  plot.crop = {
    id: cropId,
    progress: 0,
    required: growDays(cropId, plot.exhausted),
  };
  plot.dryStreak = 0;
  return true;
}

// Water one plot: +1 moisture, capped. Returns false when the can is empty
// or the plot is already soaked (never waste can water on a satisfied plot).
export function water(garden, plotIndex) {
  const plot = garden.plots[plotIndex];
  if (!plot || garden.can <= 0) return false;
  if (plot.moisture >= CONFIG.moistureMax) return false;
  plot.moisture += 1;
  garden.can -= 1;
  return true;
}

export function refill(garden) {
  garden.can = CONFIG.canCapacity;
}

// Harvest a mature crop. Returns the lot { id, unitPrice } or null.
export function harvest(garden, plotIndex, day) {
  const plot = garden.plots[plotIndex];
  if (!plot || !plot.crop) return null;
  if (plot.crop.progress < plot.crop.required) return null;
  const lot = { id: plot.crop.id, unitPrice: 0 };
  // Price is computed by the caller (economy) from the harvest season.
  lot.season = seasonFor(day);
  plot.crop = null;
  plot.harvests += 1;
  plot.dryStreak = 0;
  if (plot.harvests >= CONFIG.harvestsBeforeExhausted) plot.exhausted = true;
  return lot;
}

// Rest a plot with compost: clears exhaustion at once. Caller pays the price.
export function restorePlot(garden, plotIndex) {
  const plot = garden.plots[plotIndex];
  if (!plot || !plot.exhausted) return false;
  plot.exhausted = false;
  plot.harvests = 0;
  return true;
}

// Apply one dawn's weather to every plot. Rain soaks everything; heatwave
// dries one unit of moisture off every plot.
export function applyDawnWeather(garden, weather) {
  for (const plot of garden.plots) {
    if (weather === 'rain') plot.moisture = CONFIG.moistureMax;
    else if (weather === 'heat') plot.moisture = Math.max(0, plot.moisture - 1);
  }
}

// The single nightly simulation step. Returns a report of what happened so
// the night screen can tell the player. `bites` are plot indexes whose aphid
// survived the day and eats one growth stage.
export function advanceNight(garden, weather, bites) {
  const report = { grown: 0, withered: [], bitten: [], rested: 0 };
  const bittenSet = new Set(bites);
  garden.plots.forEach((plot, index) => {
    if (!plot.crop) {
      // An empty night rests the soil: one fallow night clears exhaustion.
      if (plot.exhausted) {
        plot.exhausted = false;
        plot.harvests = 0;
        report.rested += 1;
      }
      plot.dryStreak = 0;
      return;
    }
    const need = cropDef(plot.crop.id).waterNeed;
    if (plot.moisture >= need) {
      plot.crop.progress += 1;
      plot.dryStreak = 0;
      report.grown += 1;
    } else {
      plot.dryStreak += 1;
      if (plot.dryStreak >= CONFIG.dryNightsToWither) {
        plot.crop = null;
        plot.dryStreak = 0;
        report.withered.push(index);
        return;
      }
    }
    // A surviving aphid eats one growth stage at dusk.
    if (bittenSet.has(index) && plot.crop) {
      plot.crop.progress = Math.max(0, plot.crop.progress - 1);
      report.bitten.push(index);
    }
    // Night consumes the day's water.
    plot.moisture = 0;
  });
  return report;
}

export function countMature(garden) {
  let n = 0;
  for (const plot of garden.plots) {
    if (plot.crop && plot.crop.progress >= plot.crop.required) n += 1;
  }
  return n;
}

export function countPlanted(garden) {
  return garden.plots.filter((p) => p.crop !== null).length;
}
